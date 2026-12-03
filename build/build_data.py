#!/usr/bin/env python3
"""Builds the LibraryCraft data from the source files in ../sources.

Outputs (all in ../data):
  index.js          every headword (sorted) + source flags, and which prefixes are split into deeper shards
  lists.js          the word lists (Oxford 3000/5000 by CEFR level, Longman bands, OPAL sublists)
  s/<prefix>.js     entry shards, loaded on demand by the page (works from file:// too)
  librarycraft.db   the same data as SQLite (browser SQL or the PHP API can use it)
  sql/              MariaDB / MySQL schema + CSV files + import script

Run:  python build_data.py            (needs: pypdf for the word-list PDFs)
"""
import csv, json, os, re, sqlite3, sys, time, unicodedata, collections
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE.parent / 'sources'
OUT = HERE.parent / 'data'
MAX_SHARD = 700_000          # bytes; bigger prefixes are split one letter deeper

FLAG = {'w': 1, 'o': 2, 't': 4, 'g': 8, 'l': 16, 'm': 32, 'r': 64, 'v': 128, 'x': 256, 'u': 512}   # webster, oxford, wordnet, modern terms, lists, moby thesaurus


def fix_codes(w):
    # a few Webster headwords keep raw codes: \d8 is a prefix mark, \91 is the ae ligature
    return w.replace('\\d8', '').replace('\\91', '\u00e6')


def norm(w):
    return re.sub(r'\s+', ' ', fix_codes(w).strip().lower())


def clean(s):
    s = s.replace('\r', '')
    s = re.sub(r'[ \t]+', ' ', s)
    s = re.sub(r'\n\s*', ' ', s)
    return s.strip()


def ascii_key(ch):
    """First letters of a word for the shard name: a-z only, everything else is _."""
    d = unicodedata.normalize('NFD', ch)
    d = ''.join(c for c in d if not unicodedata.combining(c)).lower()
    return d if d.isascii() and d.isalpha() else '_'


def prefix_of(word, n):
    return ''.join(ascii_key(c) for c in word[:n]).ljust(n, '_')


entries = collections.defaultdict(dict)   # word -> {'h':display,'w':[],'o':[],'t':[],'g':[],'l':{}}


def E(word):
    return entries[word]


# ---------------------------------------------------------------- Webster 1913
def load_webster():
    db = sqlite3.connect(SRC / 'webster1913.db')
    seen = set()
    n = 0
    for word, wtype, dfn in db.execute('select word, wordtype, definition from entries'):
        key = norm(word)
        if not key:
            continue
        d = clean(dfn)
        if not d:
            continue
        sig = (key, wtype.strip(), d)
        if sig in seen:
            continue
        seen.add(sig)
        e = E(key)
        if word.strip() != key and 'h' not in e and word.strip()[:1].isupper():
            e['h'] = fix_codes(word).strip()
        e.setdefault('w', []).append([wtype.strip(), d])
        n += 1
    return n


# ---------------------------------------------------------------- WordNet (thesaurus)
POS = {'noun': 'n', 'verb': 'v', 'adj': 'a', 'adv': 'r'}


def load_wordnet31():
    """WordNet 3.1 straight from its dict files: synonyms, adjective clusters (similar-to) and antonyms."""
    d = SRC / 'oewn2025' if (SRC / 'oewn2025').is_dir() else SRC / 'wordnet31'
    pos_of = {'noun': 'n', 'verb': 'v', 'adj': 'a', 'adv': 'r'}
    syn = {}
    for fn, p in pos_of.items():
        with open(d / ('data.' + fn), encoding='utf8') as f:
            for line in f:
                if line.startswith('  ') or not line.strip():
                    continue
                head, _, gloss = line.partition(' | ')
                t = head.split()
                cnt = int(t[3], 16)
                words = [re.sub(r'\((?:a|p|ip)\)$', '', t[4 + 2 * i]).replace('_', ' ') for i in range(cnt)]
                i = 4 + 2 * cnt
                ptrs = []
                for _ in range(int(t[i])):
                    ptrs.append(t[i + 1:i + 5])
                    i += 4
                syn[(p, t[0])] = (words, ptrs, gloss.strip())

    def ants(words, ptrs):
        out = []
        for sym, off, pp, st in ptrs:
            if sym == '!' and st != '0000':
                tw = syn.get((pp, off))
                if tw:
                    out.append(tw[0][int(st[2:], 16) - 1])
        return out

    n = 0
    for fn, p in pos_of.items():
        with open(d / ('index.' + fn), encoding='utf8') as f:
            for line in f:
                if line.startswith('  ') or not line.strip():
                    continue
                t = line.split()
                lemma, pcnt = t[0].replace('_', ' '), int(t[3])
                offs = t[6 + pcnt:]
                key = norm(lemma)
                if not key:
                    continue
                for off in offs:
                    words, ptrs, gloss = syn[(p, off)]
                    sy = list(words)
                    an = ants(words, ptrs)
                    if p == 'a':
                        for sym, o2, pp, st in ptrs:
                            if sym == '&' and (pp, o2) in syn:
                                hw, hp, _g = syn[(pp, o2)]
                                sy += hw
                                an += ants(hw, hp)
                    sy = [w for w in dict.fromkeys(sy)]
                    an = [w for w in dict.fromkeys(an)]
                    desc = re.split(r';\s+(?=")', gloss)
                    s = [p, sy, [x.strip() for x in desc if x.strip()]]
                    if an:
                        s.append(an)
                    E(key).setdefault('t', []).append(s)
                    n += 1
    return n


def load_wordnet():
    n = 0
    with open(SRC / 'wordnet_thesaurus.jsonl', encoding='utf8') as f:
        for line in f:
            j = json.loads(line)
            key = norm(j['word'].replace('_', ' '))
            if not key:
                continue
            m = re.search(r'_(\d+)$', j.get('key', ''))
            num = int(m.group(1)) if m else 0
            syn = [s.replace('_', ' ') for s in j.get('synonyms', [])]
            desc = [d.strip() for d in j.get('desc', []) if d.strip()]
            E(key).setdefault('t', []).append([POS.get(j['pos'], 'n'), num, syn, desc])
            n += 1
    for e in entries.values():
        if 't' in e:
            e['t'].sort(key=lambda s: ('nvar'.index(s[0]), s[1]))
            e['t'] = [[s[0], s[2], s[3]] for s in e['t']]
    return n


# ---------------------------------------------------------------- Concise Oxford
def load_oxford():
    txt = (SRC / 'concise_oxford.txt').read_text(encoding='utf8', errors='replace')
    n = 0
    for block in re.split(r'\n\s*\n', txt):
        block = block.strip()
        m = re.match(r'^(\S.*?)\s{2,}(\S.*)$', block, re.S)
        if not m:
            continue
        head, rest = m.group(1).strip(), clean(m.group(2))
        key = norm(head)
        if not key:
            continue
        etym = ''
        em = re.search(r'\s*\[([^\]]*)\]?\s*$', rest)
        if em:
            etym = em.group(1).strip()
            rest = rest[:em.start()].strip()
        rest = rest.replace('*', '')
        E(key).setdefault('o', []).append([rest, etym])
        n += 1
    return n


# ---------------------------------------------------------------- modern & specialist terms
def load_modern():
    data = json.load(open(SRC / 'modern_terms.json', encoding='utf8'))
    n = 0
    for term, defs in data.items():
        key = norm(term)
        if not key:
            continue
        e = E(key)
        if term.strip() != key and 'h' not in e and (term.strip()[:1].isupper() or ' ' in term):
            e['h'] = term.strip()
        for d in defs:
            d = clean(d)
            if d:
                e.setdefault('g', []).append(d)
                n += 1
    return n



# ---------------------------------------------------------------- Moby Thesaurus II (public domain, Grady Ward)
def load_moby():
    """30k root words with ~2.5M related terms. Roots keep their list ('m'); other known headwords get the roots that mention them ('mr')."""
    roots = {}
    for line in open(SRC / 'moby_thesaurus.txt', encoding='utf-8', errors='replace'):
        parts = [norm(x) for x in line.rstrip('\n').split(',')]
        if len(parts) < 2 or not parts[0]:
            continue
        root, syn = parts[0], []
        seen = {root}
        for s in parts[1:]:
            if s and s not in seen:
                seen.add(s); syn.append(s)
        if syn:
            roots[root] = syn
    for r, syn in roots.items():
        E(r)['m'] = syn
    rev = collections.defaultdict(list)
    for r in sorted(roots, key=lambda k: len(roots[k])):
        for s in roots[r]:
            if s in entries and s not in roots and len(rev[s]) < 10:
                rev[s].append(r)
    for s, lst in rev.items():
        entries[s]['mr'] = lst
    return len(roots)
# ---------------------------------------------------------------- word lists (PDF)
LEVELS = ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')
POSRE = (r'(?:modal v|auxiliary v|linking v|indefinite article|definite article|infinitive marker|number|'
         r'n|v|adj|adv|prep|pron|conj|det|exclam)')
OX_LINE = re.compile(r'^(?P<w>[^\s].*?)\s+(?P<pos>' + POSRE + r'\b\.?)(?:.*?)\s*(?P<lvl>[ABC][12])$')
LM_LINE = re.compile(r'^(?P<w>[^\s].*?)\s+(?P<pos>' + POSRE + r'\b\.?)(?:.*?)\s+(?P<tags>[SW][123](?:\s*,\s*[SW][123])*)$')
OPAL_LINE = re.compile(r'^(?P<w>[A-Za-z\'’ -]+?)\s+(?:n|v|adj|adv|prep|pron|conj|det|exclam|modal v)\b')


def pdf_lines(name):
    import pypdf
    r = pypdf.PdfReader(str(SRC / name))
    for page in r.pages:
        for ln in (page.extract_text() or '').splitlines():
            yield ln.strip()


lists = {'ox3': {}, 'ox5': {}, 'lm': {}, 'opw': {}, 'ops': {}}


def load_lists():
    miss = collections.Counter()
    for fname, lst in (('Oxford_3000.pdf', 'ox3'), ('Oxford_5000.pdf', 'ox5')):
        for ln in pdf_lines(fname):
            m = OX_LINE.match(ln)
            if not m:
                if re.search(r'\b[ABC][12]$', ln):
                    miss[fname] += 1
                continue
            for w in re.split(r',\s*', m.group('w')):
                w = norm(re.sub(r'\d+$', '', w))
                if w:
                    lists[lst].setdefault(w, m.group('lvl'))
    last = None
    for ln in pdf_lines('Longman_Communication_3000.pdf'):
        m = LM_LINE.match(ln)
        if not m:
            # a wrapped entry: the word was on the previous line and only the tags (and maybe a part of speech) are left
            tm = re.search(r'((?:[SW][123])(?:\s*,\s*[SW][123])*)$', ln)
            if tm and last and (len(ln) == len(tm.group(1)) or re.match(r'^[a-z ]+\s+' + re.escape(tm.group(1)) + '$', ln)):
                lists['lm'][last] = sorted(set(lists['lm'].get(last, [])) | set(re.findall(r'[SW][123]', tm.group(1))))
            elif tm:
                miss['longman'] += 1
            continue
        w = norm(m.group('w'))
        last = w
        tags = sorted(set(re.findall(r'[SW][123]', m.group('tags'))))
        old = lists['lm'].get(w, [])
        lists['lm'][w] = sorted(set(old) | set(tags))
    for fname, lst in (('OPAL_written_single_words.pdf', 'opw'), ('OPAL_spoken_single_words.pdf', 'ops')):
        sub = None
        for ln in pdf_lines(fname):
            m = re.match(r'^Sublist\s+(\d+)', ln)
            if m:
                sub = int(m.group(1))
                continue
            m = OPAL_LINE.match(ln)
            if m and sub:
                lists[lst].setdefault(norm(m.group('w')), sub)
    for lst, d in lists.items():
        for w, v in d.items():
            e = E(w)
            e.setdefault('l', {})[lst] = v
    return {k: len(v) for k, v in lists.items()}, miss


# ---------------------------------------------------------------- writing
def flag_of(e):
    return sum(FLAG[k] for k in FLAG if e.get(k) or (k == 'm' and e.get('mr')))


def is_stub(e):
    return set(e) == {'v'}


DROPPED = set()
ROGET_CONCEPTS = []


def load_pron():
    """US pronunciation from CMUdict, ipa-dict and Wiktionary IPA: [dotted IPA, respelling, hyphenation, UK IPA]."""
    import pron
    try:
        import pyphen
        dic = pyphen.Pyphen(lang='en_US')
    except ImportError:
        dic = None
    cmu = pron.load_cmu(SRC / 'cmudict.dict') if (SRC / 'cmudict.dict').exists() else {}

    def ipadict(name):
        out = {}
        p = SRC / name
        if p.exists():
            for line in open(p, encoding='utf8'):
                if '\t' in line:
                    a, b = line.rstrip('\n').split('\t', 1)
                    out.setdefault(a.strip().lower(), b)
        return out
    us, uk = ipadict('ipadict_en_US.txt'), ipadict('ipadict_en_UK.txt')
    n = {'cmu': 0, 'ipa-dict': 0, 'wiktionary': 0}
    for w, e in entries.items():
        if is_stub(e) or ' ' in w:
            continue
        phs, src = None, None
        if w in cmu:
            phs, src = cmu[w], 'cmu'
        elif w in us:
            phs, src = pron.ipa_to_phones(us[w]), 'ipa-dict'
        elif e.get('x') and e['x'][0][4]:
            phs, src = pron.ipa_to_phones(e['x'][0][4]), 'wiktionary'
        r = pron.render(phs) if phs else None
        if not r:
            continue
        hy = pron.hyphenate(w, dic) if dic else ''
        ukv = uk.get(w, '').split(',')[0].strip()
        e['p'] = [r[0], r[1], hy, ukv]
        n[src] += 1
    return n


def load_wiktionary():
    """English Wiktionary (via build/fetch_wiktionary.py): definitions, forms, synonyms, antonyms, IPA, origin. CC BY-SA."""
    p = SRC / 'wiktionary.jsonl'
    if not p.exists():
        return 0
    n = 0
    lower_seen, first_form = set(), {}
    for line in open(p, encoding='utf8'):
        try:
            j = json.loads(line)
        except ValueError:
            continue
        word = j['w']
        k = norm(fix_codes(word))
        if not k:
            continue
        if word.strip() == k:
            lower_seen.add(k)
        else:
            first_form.setdefault(k, word.strip())
        e = E(k)
        xs = e.setdefault('x', [])
        grp = next((g for g in xs if g[0] == j['p']), None)
        if grp is None:
            grp = [j['p'], [], [], [], '', '']
            xs.append(grp)
        for g in j['g']:
            if g not in grp[1] and len(grp[1]) < 8:
                grp[1].append(g)
        for s in j.get('s', []):
            if s not in grp[2] and len(grp[2]) < 15:
                grp[2].append(s)
        for a in j.get('a', []):
            if a not in grp[3] and len(grp[3]) < 10:
                grp[3].append(a)
        if not grp[4] and j.get('i'):
            grp[4] = j['i']
        if not grp[5] and j.get('e'):
            grp[5] = j['e']
        n += 1
    for k, form in first_form.items():
        e = entries[k]
        if k not in lower_seen and 'h' not in e and (form[:1].isupper() or ' ' in form):
            e['h'] = form
    # drop entries that Wiktionary only records as misspellings, so a spelling check treats them as wrong
    bad = re.compile(r'^(\([^)]*\)\s*)*(an? )?(common |frequent |incorrect |nonstandard |dated |obsolete |archaic |proscribed )*(misspelling|misspelled|mispelling|typographical error|typo)\b', re.I)
    dropped = 0
    for k in [k for k, e in entries.items() if 'x' in e]:
        e = entries[k]
        if set(e) <= {'x', 'h'} and all(bad.match(g) for grp in e['x'] for g in grp[1]):
            del entries[k]
            DROPPED.add(k)
            dropped += 1
    print('wiktionary: dropped misspelling-only entries', dropped)
    return n


def load_wordlist():
    """Plain word list: headwords with no definition, so every valid spelling is in the library exactly once."""
    n = 0
    p = SRC / 'words_list.txt'
    if not p.exists():
        return 0
    for line in open(p, encoding='utf8', errors='replace'):
        k = norm(line)
        if k and k not in entries and k not in DROPPED:
            entries[k] = {'v': 1}
            n += 1
    return n


def js_json(o):
    return json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')


def write_shards(words):
    shard_dir = OUT / 's'
    shard_dir.mkdir(parents=True, exist_ok=True)
    for f in shard_dir.glob('*.js'):
        f.unlink()
    splits = set()
    groups = {}

    def place(ws, depth):
        by = collections.defaultdict(list)
        for w in ws:
            by[prefix_of(w, depth) if len(w) >= depth else prefix_of(w, depth)].append(w)
        for p, lst in by.items():
            size = sum(len(js_json(entries[w])) + len(w) + 4 for w in lst)
            if size > MAX_SHARD and depth < 6 and p not in splits:
                splits.add(p)
                inner = [w for w in lst if len(w) > depth]
                rest = [w for w in lst if len(w) <= depth]
                groups[p + '_'] = groups.get(p + '_', []) + rest
                place(inner, depth + 1)
            else:
                groups[p] = groups.get(p, []) + lst

    place(words, 2)
    total = 0
    biggest = (0, '')
    for p, lst in groups.items():
        body = {w: {k: v for k, v in entries[w].items()} for w in lst}
        txt = 'LC.s(%s,%s);\n' % (js_json(p), js_json(body))
        (shard_dir / (p + '.js')).write_text(txt, encoding='utf8')
        total += len(txt.encode('utf8'))
        biggest = max(biggest, (len(txt.encode('utf8')), p))
    return sorted(splits), len(groups), total, biggest


def write_index(words, splits, stats):
    flags = ''.join(chr(48 + flag_of(entries[w])) for w in words)
    txt = 'LC.index(%s);\n' % js_json({'words': '\n'.join(words), 'flags': flags, 'splits': splits, 'stats': stats})
    (OUT / 'index.js').write_text(txt, encoding='utf8')
    return len(txt.encode('utf8'))


def write_lists():
    out = {}
    for name in ('ox3', 'ox5'):
        by = collections.defaultdict(list)
        for w, lv in lists[name].items():
            by[lv].append(w)
        out[name] = {lv: sorted(by[lv]) for lv in LEVELS if lv in by}
    by = collections.defaultdict(list)
    for w, tags in lists['lm'].items():
        for t in tags:
            by[t].append(w)
    out['lm'] = {t: sorted(v) for t, v in sorted(by.items())}
    for name in ('opw', 'ops'):
        by = collections.defaultdict(list)
        for w, sub in lists[name].items():
            by[str(sub)].append(w)
        out[name] = {k: sorted(v) for k, v in sorted(by.items(), key=lambda kv: int(kv[0]))}
    (OUT / 'lists.js').write_text('LC.lists(%s);\n' % js_json(out), encoding='utf8')


def write_sqlite(words):
    p = OUT / 'librarycraft.db'
    if p.exists():
        p.unlink()
    db = sqlite3.connect(p)
    db.executescript('''
    CREATE TABLE words(word TEXT PRIMARY KEY, head TEXT, flags INTEGER);
    CREATE TABLE webster(word TEXT, wtype TEXT, def TEXT);
    CREATE TABLE oxford(word TEXT, def TEXT, etym TEXT);
    CREATE TABLE senses(word TEXT, sense INTEGER, pos TEXT, synonyms TEXT, gloss TEXT, ant TEXT);
    CREATE TABLE modern(word TEXT, def TEXT);
    CREATE TABLE wordlists(word TEXT, list TEXT, level TEXT);
    CREATE TABLE moby(word TEXT, kind TEXT, terms TEXT);
    CREATE TABLE roget(word TEXT, pos TEXT, synonyms TEXT, ant TEXT, gloss TEXT, concepts TEXT, slang TEXT, page INTEGER);
    CREATE TABLE roget_concepts(num INTEGER, name TEXT, words TEXT);
    CREATE TABLE wiktionary(word TEXT, pos TEXT, glosses TEXT, syn TEXT, ant TEXT, ipa TEXT, etym TEXT);
    CREATE TABLE pron(word TEXT, ipa TEXT, respell TEXT, hyph TEXT, uk TEXT);
    ''')
    for w in words:
        e = entries[w]
        db.execute('insert into words values(?,?,?)', (w, e.get('h', ''), flag_of(e)))
        for t, d in e.get('w', []):
            db.execute('insert into webster values(?,?,?)', (w, t, d))
        for d, et in e.get('o', []):
            db.execute('insert into oxford values(?,?,?)', (w, d, et))
        for i, s in enumerate(e.get('t', [])):
            db.execute('insert into senses values(?,?,?,?,?,?)', (w, i, s[0], '\t'.join(s[1]), '\t'.join(s[2]), '\t'.join(s[3]) if len(s) > 3 else ''))
        for rs in e.get('r', []):
            db.execute('insert into roget values(?,?,?,?,?,?,?,?)', (w, rs[0], '\t'.join(rs[1]), '\t'.join(rs[2]), rs[3], ','.join(map(str, rs[4])), '\t'.join(rs[5]), rs[6]))
        for x in e.get('x', []):
            db.execute('insert into wiktionary values(?,?,?,?,?,?,?)', (w, x[0], '\t'.join(x[1]), '\t'.join(x[2]), '\t'.join(x[3]), x[4], x[5]))
        if e.get('p'):
            db.execute('insert into pron values(?,?,?,?,?)', (w, *e['p']))
        for d in e.get('g', []):
            db.execute('insert into modern values(?,?)', (w, d))
        if e.get('m'):
            db.execute('insert into moby values(?,?,?)', (w, 'root', '\t'.join(e['m'])))
        if e.get('mr'):
            db.execute('insert into moby values(?,?,?)', (w, 'rev', '\t'.join(e['mr'])))
        for lst, lv in e.get('l', {}).items():
            db.execute('insert into wordlists values(?,?,?)', (w, lst, ','.join(lv) if isinstance(lv, list) else str(lv)))
    db.executescript('''
    CREATE INDEX i_webster ON webster(word); CREATE INDEX i_oxford ON oxford(word);
    CREATE INDEX i_senses ON senses(word); CREATE INDEX i_modern ON modern(word); CREATE INDEX i_lists ON wordlists(word); CREATE INDEX i_moby ON moby(word); CREATE INDEX i_roget ON roget(word); CREATE INDEX i_wikt ON wiktionary(word); CREATE INDEX i_pron ON pron(word);
    ''')
    for c in ROGET_CONCEPTS:
        db.execute('insert into roget_concepts values(?,?,?)', (c['num'], c['name'], '\t'.join(c['words'])))
    db.commit()
    db.execute('VACUUM')
    db.close()
    return p.stat().st_size


def write_mariadb(words):
    d = OUT / 'sql'
    d.mkdir(exist_ok=True)

    def wr(name, rows):
        with open(d / name, 'w', encoding='utf8', newline='') as f:
            w = csv.writer(f, quoting=csv.QUOTE_ALL, lineterminator='\n', escapechar='\\')
            for r in rows:
                w.writerow(r)
    wr('words.csv', ((w, entries[w].get('h', ''), flag_of(entries[w])) for w in words))
    wr('webster.csv', ((w, t, x) for w in words for t, x in entries[w].get('w', [])))
    wr('oxford.csv', ((w, x, et) for w in words for x, et in entries[w].get('o', [])))
    wr('senses.csv', ((w, i, p, '\t'.join(s), '\t'.join(g), '\t'.join(a[0]) if a else '') for w in words for i, (p, s, g, *a) in enumerate(entries[w].get('t', []))))
    wr('modern.csv', ((w, x) for w in words for x in entries[w].get('g', [])))
    wr('roget.csv', ((w, r[0], '\t'.join(r[1]), '\t'.join(r[2]), r[3], ','.join(map(str, r[4])), '\t'.join(r[5]), r[6]) for w in words for r in entries[w].get('r', [])))
    wr('roget_concepts.csv', ((c['num'], c['name'], '\t'.join(c['words'])) for c in ROGET_CONCEPTS))
    wr('wiktionary.csv', ((w, x[0], '\t'.join(x[1]), '\t'.join(x[2]), '\t'.join(x[3]), x[4], x[5]) for w in words for x in entries[w].get('x', [])))
    wr('pron.csv', ((w, *entries[w]['p']) for w in words if entries[w].get('p')))
    wr('moby.csv', [(w, k, '\t'.join(entries[w][f])) for w in words for k, f in (('root', 'm'), ('rev', 'mr')) if entries[w].get(f)])
    wr('wordlists.csv', ((w, k, ','.join(v) if isinstance(v, list) else v) for w in words for k, v in entries[w].get('l', {}).items()))
    (d / 'schema.sql').write_text('''-- LibraryCraft schema for MariaDB / MySQL (utf8mb4). Import with import.sh or import.ps1.
CREATE DATABASE IF NOT EXISTS librarycraft CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
USE librarycraft;
DROP TABLE IF EXISTS words, webster, oxford, senses, modern, wordlists, moby, roget, wiktionary;
CREATE TABLE words(word VARCHAR(191) NOT NULL PRIMARY KEY, head VARCHAR(191) NOT NULL DEFAULT '', flags SMALLINT UNSIGNED NOT NULL DEFAULT 0) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE webster(word VARCHAR(191) NOT NULL, wtype VARCHAR(64) NOT NULL, def MEDIUMTEXT NOT NULL, KEY(word)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE oxford(word VARCHAR(191) NOT NULL, def TEXT NOT NULL, etym TEXT NOT NULL, KEY(word)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE senses(word VARCHAR(191) NOT NULL, sense INT NOT NULL, pos CHAR(1) NOT NULL, synonyms MEDIUMTEXT NOT NULL, gloss MEDIUMTEXT NOT NULL, ant MEDIUMTEXT NOT NULL, KEY(word)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE modern(word VARCHAR(191) NOT NULL, def TEXT NOT NULL, KEY(word)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE wordlists(word VARCHAR(191) NOT NULL, list VARCHAR(8) NOT NULL, level VARCHAR(32) NOT NULL, KEY(word), KEY(list)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE moby(word VARCHAR(191) NOT NULL, kind VARCHAR(4) NOT NULL, terms MEDIUMTEXT NOT NULL, KEY(word)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE roget(word VARCHAR(191) NOT NULL, pos CHAR(1) NOT NULL, synonyms MEDIUMTEXT NOT NULL, ant MEDIUMTEXT NOT NULL, KEY(word)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE wiktionary(word VARCHAR(191) NOT NULL, pos CHAR(1) NOT NULL, glosses MEDIUMTEXT NOT NULL, syn MEDIUMTEXT NOT NULL, ant MEDIUMTEXT NOT NULL, ipa VARCHAR(255) NOT NULL, etym TEXT NOT NULL, KEY(word)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
''', encoding='utf8')
    load = ''.join(
        "LOAD DATA LOCAL INFILE '%s.csv' INTO TABLE %s CHARACTER SET utf8mb4 FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '\"' ESCAPED BY '\\\\' LINES TERMINATED BY '\\n';\n" % (t, t)
        for t in ('words', 'webster', 'oxford', 'senses', 'modern', 'wordlists', 'moby', 'roget', 'wiktionary'))
    (d / 'load.sql').write_text('USE librarycraft;\n' + load, encoding='utf8')
    (d / 'import.sh').write_text('#!/bin/sh\n# Usage: ./import.sh [mysql options, e.g. -h HOST -u USER -p]\ncd "$(dirname "$0")"\nmysql --local-infile=1 "$@" < schema.sql && mysql --local-infile=1 "$@" < load.sql\n', encoding='utf8')
    (d / 'import.ps1').write_text('# Usage: .\\import.ps1 -h HOST -u USER -p   (needs the mysql / mariadb client on PATH)\nSet-Location $PSScriptRoot\nGet-Content schema.sql -Raw | mysql --local-infile=1 @args\nGet-Content load.sql -Raw | mysql --local-infile=1 @args\n', encoding='utf8')


def main():
    t0 = time.time()
    OUT.mkdir(exist_ok=True)
    stats = {}
    stats['webster'] = load_webster(); print('webster definitions', stats['webster'])
    stats['wordnet'] = load_wordnet31(); print('wordnet senses', stats['wordnet'])
    stats['oxford'] = load_oxford(); print('oxford entries', stats['oxford'])
    stats['modern'] = load_modern(); print('modern terms', stats['modern'])
    stats['moby'] = load_moby(); print('moby roots', stats['moby'])
    if (SRC / 'roget.pdf').exists():
        import roget2
        rg = roget2.load(set(entries))
        for w, senses in rg['entries'].items():
            k = norm(w)
            if k:
                E(k).setdefault('r', []).extend([[x['pos'], x['syn'], x['ant'], x['gloss'], x['concepts'], x['slang'], x['page']] for x in senses])
        ROGET_CONCEPTS.extend(rg['concepts'])
        stats['roget'] = len(rg['entries']); print('roget headwords', len(rg['entries']), 'concepts', len(rg['concepts']))
    stats['wiktionary'] = load_wiktionary(); print('wiktionary entries', stats['wiktionary'])
    stats['pron'] = load_pron(); print('pronunciations', stats['pron'])
    try:
        stats['lists'], miss = load_lists(); print('word lists', stats['lists'], 'unmatched level lines', dict(miss))
    except ImportError:
        print('pypdf missing: word lists skipped (pip install pypdf)'); stats['lists'] = {}
    stats['wordlist'] = load_wordlist(); print('word list: new headwords with no definition', stats['wordlist'])
    words = sorted(w for w in entries if w)
    stats['words'] = len(words)
    splits, nshards, shard_bytes, biggest = write_shards([w for w in words if not is_stub(entries[w])])
    stats['shards'] = nshards
    stats['built'] = time.strftime('%Y-%m-%d')
    ib = write_index(words, splits, stats)
    write_lists()
    sq = write_sqlite(words)
    write_mariadb(words)
    import dbdump
    dbdump.add_extras(OUT / 'librarycraft.db')
    dbdump.write_schema()
    print('headwords', len(words), '| shards', nshards, '%.1f MB' % (shard_bytes / 1e6), '| biggest', biggest, '| splits', len(splits))
    print('index.js %.1f MB | sqlite %.1f MB | %.0fs' % (ib / 1e6, sq / 1e6, time.time() - t0))


if __name__ == '__main__':
    main()
