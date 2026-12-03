"""Roget's 21st Century Thesaurus (purchased PDF, private use): entries with meaning hint, synonyms, antonyms, concept numbers,
slang marks and page, plus the concept index (837 numbered concepts with names and word lists).

Uses PyMuPDF so the book's fonts can separate the italic meaning hint from the synonyms. Results are cached in sources/_roget_cache.json.
"""
import json, re, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / 'sources' / 'roget.pdf'
CACHE = ROOT / 'sources' / '_roget_cache.json'
POSMAP = {'n': 'n', 'v': 'v', 'adj': 'a', 'adv': 'r', 'prep': 'r', 'pron': 'n', 'conj': 'r', 'interj': 'r', 'int': 'r'}
FIRST, LAST_ENTRY_PAGE_HINT = 20, None


def norm(t):
    return unicodedata.normalize('NFKC', t).replace('\u2019', "'")


def kind_of(font):
    if 'Frutiger' in font:
        return 'B'
    if 'BoldItalic' in font:
        return 'BI'
    if 'RomanSC' in font:
        return 'SC'
    if 'Italic' in font:
        return 'I'
    return 'R'


def find_index_start(d):
    "(last page of entries + 1, first page of the concept index list)"
    entries_end = concept = len(d)
    for i in range(800, len(d)):
        t = d[i].get_text()
        if entries_end == len(d) and 'Simply put, a thesaurus' in t:
            entries_end = i
        if re.search(r'(^|\n)1 action:', t):
            concept = i
            break
    return entries_end, concept


def spans(d, first, last):
    for pn in range(first, last):
        page = d[pn]
        for b in page.get_text('dict')['blocks']:
            for ln in b.get('lines', []):
                if ln['bbox'][1] < 36:
                    continue            # running head and page number
                parts = [(norm(s['text']), kind_of(s['font'])) for s in ln['spans'] if s['text']]
                if parts:
                    yield pn, parts


def parse_entries(d, last, known=None):
    toks = []
    prev_hyph = False
    for pn, parts in spans(d, FIRST, last):
        if toks and toks[-1][1] in ('R', 'I') and toks[-1][0].endswith('-') and parts[0][1] in ('R', 'I') and parts[0][0][:1].islower():
            toks[-1] = (toks[-1][0][:-1] + '\u0001', toks[-1][1], toks[-1][2])      # soft-hyphen marker, resolved later
        elif toks and not toks[-1][0].endswith(' ') and not parts[0][0].startswith(' '):
            toks.append((' ', 'R', pn))
        for t, k in parts:
            toks.append((t, k, pn))

    def fix(w):
        if '\u0001' not in w:
            return w
        a, b = w.split('\u0001', 1)
        if known is not None and a + b not in known and a + '-' + b in known:
            return a + '-' + b
        return a + b

    entries = []
    cur = None
    for t, k, pn in toks:
        if k == 'B' and t.strip() and t.strip() != '\u2014':
            if cur and cur['phase'] < 3 and not cur['head'].endswith(' '):
                pass
            if cur and cur['phase'] in (0, 1, 2) and cur['phase'] == 0:
                cur['head'] += t           # headword wrapped onto a second span
                continue
            cur = {'head': t, 'phase': 0, 'pos': '', 'gloss': '', 'syn': '', 'num': '', 'ant': '', 'page': pn}
            entries.append(cur)
            continue
        if not cur:
            continue
        ph = cur['phase']
        if k == 'SC' and 'concept' in t.lower():
            cur['phase'] = 4
            continue
        if ph == 0:
            if '[' in t:
                cur['phase'] = 1
            continue
        if ph == 1:
            if k == 'I':
                cur['pos'] += t
            if ']' in t:
                cur['phase'] = 2
            continue
        if ph == 2:
            if k == 'I':
                cur['gloss'] += t
            elif t.strip() not in ('', ']'):
                cur['phase'] = 3
                cur['syn'] += t.lstrip('] ')
            continue
        if ph == 3:
            cur['syn'] += t
            continue
        if ph == 4:
            if k == 'I' or (k == 'R' and re.fullmatch(r'[\d,\s]+', t)):
                cur['num'] += t
            elif k == 'B' and t.strip() == '\u2014':
                cur['phase'] = 5
            elif k == 'BI' and 'Ant' in t:
                cur['phase'] = 5
            continue
        if ph == 5:
            if k == 'BI' and 'Ant' in t:
                continue
            cur['ant'] += t
    out = {}
    for e in entries:
        head = fix(re.sub(r'\s+', ' ', e['head']).strip()).lower()
        pos = re.sub(r'[^a-z]', '', e['pos'].lower())
        if not head or pos not in POSMAP:
            continue

        def items(text):
            res = []
            for raw in re.split(r'[,;]', fix(re.sub(r'\s+', ' ', text))):
                t = raw.strip().rstrip('.').strip()
                if not t:
                    continue
                slang = '*' in t
                t = t.replace('*', '').strip()
                if t:
                    res.append((t, slang))
            return res
        syn = items(e['syn'])
        ant = items(e['ant'])
        nums = [int(x) for x in re.findall(r'\d+', e['num'])]
        rec = {'pos': POSMAP[pos], 'syn': [t for t, _ in syn], 'ant': [t for t, _ in ant], 'gloss': fix(re.sub(r'\s+', ' ', e['gloss']).strip()),
               'concepts': nums, 'slang': [t for t, s in syn if s], 'page': max(1, e['page'] - 14)}
        if rec['syn'] or rec['ant']:
            out.setdefault(head, []).append(rec)
    return out


def parse_concepts(d, start):
    lines = []
    for pn in range(start, len(d)):
        for ln in d[pn].get_text().split('\n'):
            s = norm(ln).strip()
            if not s or s.isupper() or re.fullmatch(r'\d{3}', s) or s in ('in', 'dex', 'index', 'dex.'):
                continue
            lines.append(s)
    text = ' '.join(lines)
    text = re.sub(r'(\w)- (?=[a-z])', r'\1', text)       # join words split at line ends (not exact for real hyphens)
    pat = re.compile(r"(?<![\d,/])(\d{1,3}) ([a-z][a-z ,'/\-]{1,48}?): ")
    cons, expect, last_end, spans_ = [], 1, None, []
    for m in pat.finditer(text):
        if int(m.group(1)) == expect:
            spans_.append((expect, m.group(2).strip(), m.end(), m.start()))
            expect += 1
    for i, (num, name, end, st) in enumerate(spans_):
        stop = spans_[i + 1][3] if i + 1 < len(spans_) else len(text)
        words = [w.strip() for w in re.split(r'[,;]', text[end:stop]) if w.strip()]
        cons.append({'num': num, 'name': name, 'words': words})
    return cons


def load(known=None, force=False):
    if not PDF.exists():
        return None
    st = PDF.stat()
    sig = [st.st_size, int(st.st_mtime), 3]
    if CACHE.exists() and not force:
        c = json.loads(CACHE.read_text(encoding='utf8'))
        if c.get('sig') == sig:
            return c
    import warnings
    warnings.filterwarnings('ignore')
    import fitz
    d = fitz.open(str(PDF))
    entries_end, concept_start = find_index_start(d)
    entries = parse_entries(d, entries_end, known)
    concepts = parse_concepts(d, concept_start)
    c = {'sig': sig, 'entries': entries, 'concepts': concepts}
    CACHE.write_text(json.dumps(c, ensure_ascii=False), encoding='utf8')
    return c


if __name__ == '__main__':
    c = load(force=True)
    print(len(c['entries']), 'headwords', sum(len(v) for v in c['entries'].values()), 'senses;', len(c['concepts']), 'concepts')
    for w in ('accepted', 'accommodate', 'elusive'):
        print(w, json.dumps(c['entries'].get(w), ensure_ascii=False)[:520])
    for x in c['concepts'][:3] + c['concepts'][-2:]:
        print(x['num'], x['name'], len(x['words']), x['words'][:6])
