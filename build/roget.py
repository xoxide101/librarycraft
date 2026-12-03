"""Parse Roget's 21st Century Thesaurus (PDF text) into {headword: [[pos, [synonyms], [antonyms]], ...]}.

Private use only: the book is copyrighted. The gloss and the first synonym run together in the print layout,
so the first comma-separated item of each entry is dropped unless it is a single word or a known phrase.
"""
import re, unicodedata
from pypdf import PdfReader

POS = {'n': 'n', 'v': 'v', 'adj': 'a', 'adv': 'r', 'prep': 'r', 'pron': 'n', 'conj': 'r', 'interj': 'r', 'int': 'r'}
ENTRY = re.compile(r"^([^\[\]\n]{1,60}?) \[(n|v|adj|adv|prep|pron|conj|interj|int)\d?\] ")
HEAD = re.compile(r"^(\d+ [A-Z0-9' .&/-]+ / [A-Z0-9' .&/-]+|[A-Z0-9' .&/-]+ / [A-Z0-9' .&/-]+ \d+)$")


def page_lines(r, first, last):
    for i in range(first, last):
        t = unicodedata.normalize('NFKC', r.pages[i].extract_text() or '').replace('\u2019', "'")
        for ln in t.split('\n'):
            ln = ln.strip()
            if not ln or HEAD.match(ln) or ln.startswith('Kipf_') or re.fullmatch(r'[a-z]{1,3}', ln):
                continue
            yield ln


def parse(path, known=None, first=20, last=None):
    r = PdfReader(path)
    last = last or len(r.pages)
    text = []
    for ln in page_lines(r, first, last):
        if text and text[-1].endswith('-') and not text[-1].endswith(' -'):
            text[-1] = text[-1][:-1] + '\u0001' + ln          # soft hyphen marker, resolved below
        elif text and not ENTRY.match(ln):
            text[-1] += ' ' + ln
        else:
            text.append(ln)
    out = {}
    for blk in text:
        m = ENTRY.match(blk.replace('\u0001', ''))
        if not m:
            continue
        blk = blk.replace('\u0001', '\u0001')
        head, pos = m.group(1).strip().lower(), POS[m.group(2)]
        body = blk[blk.index('] ') + 2:]
        syn_txt, _, ant_txt = body.partition('\u2014Ant.')
        syn_txt = re.sub(r';?\s*concepts?\s[\d,\s]+', '', syn_txt)

        def fix(w):
            if '\u0001' not in w:
                return w
            a, b = w.split('\u0001', 1)
            joined, dashed = a + b, a + '-' + b
            if known is not None and joined not in known and dashed in known:
                return dashed
            return joined

        def terms(s):
            res = []
            for t in s.split(','):
                t = fix(re.sub(r'\s+', ' ', t).strip().rstrip(';').strip()).replace('*', '').strip()
                if t:
                    res.append(t)
            return res
        syn, ant = terms(syn_txt), terms(ant_txt)
        if syn:
            first_t = syn[0]
            if ' ' in first_t and not (known and first_t in known):
                syn = syn[1:]
        syn = [s for s in dict.fromkeys(syn) if s != head]
        ant = list(dict.fromkeys(ant))
        if syn or ant:
            out.setdefault(head, []).append([pos, syn, ant])
    return out


if __name__ == '__main__':
    import sys, json
    d = parse(sys.argv[1])
    print(len(d), 'headwords', sum(len(v) for v in d.values()), 'senses')
    for w in ('accommodate', 'elusive', 'elf', 'e-mail', 'acceptance'):
        print(w, json.dumps(d.get(w), ensure_ascii=False)[:420])
