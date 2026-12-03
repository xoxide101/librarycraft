#!/usr/bin/env python3
"""Reads the OED 2nd edition OCR text (sources/oed/*.txt) and writes data/oed/: entry text shards plus a word index.

Entries are found by their layout (a blank line, then the headword with a pronunciation, bracketed etymology or an 'obs. form' note) and kept only
when the headword is a word the library already knows, which filters out OCR noise. The text stays as scanned, only tidied.
Run:  python build/build_oed.py
"""
import glob, json, re, sqlite3, sys, collections, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'sources' / 'oed'
OUT = ROOT / 'data' / 'oed'
MAX_SHARD = 900_000

known = set(r[0] for r in sqlite3.connect(ROOT / 'data' / 'librarycraft.db').execute('select word from words'))

HEAD = re.compile(r"^(?:[t\u2020][\u2019']|[\u2020+*])?\s*([A-Za-z\u00c0-\u024f][A-Za-z\u00c0-\u024f'\-]*(?: [a-z][a-z\-]*)?)(.{0,260})", re.S)
GUARD = re.compile(r"\(\S[^)]{1,60}\)|\[(?:f|a|ad|ME|OE|app|prob|var|cf|See|[A-Z])|\bobs(?:olete)?\.? (?:form|var|spelling)|\bvar\. of\b|\bsb\.|\bv\.\s|\ba\.\s*[\[(]|\badv\.|\bprep\.|\bint\.|\bconj\.", re.I)
RUNNING = re.compile(r"^[A-Z\u00c0-\u00de][A-Z\u00c0-\u00de'\-\. ]{0,30}$")


def tidy(t):
    t = t.replace('\ufffd', "'")
    t = re.sub(r'-[ \t]*\n[ \t]*(?=[a-z])', '', t)
    t = re.sub(r'[ \t]+', ' ', t)
    t = re.sub(r'\n(?!\n)', ' ', t)
    return re.sub(r' *\n{2,}', '\n', t).strip()


def head_of(par):
    m = HEAD.match(par)
    if not m:
        return None
    word, rest = m.group(1), m.group(2)
    if not GUARD.search(par[:300]):
        return None
    for cand in (word, word.split(' ')[0]):
        w = unicodedata.normalize('NFC', cand.lower().strip("'-"))
        if w in known and len(w) > 1:
            return w
    return None


def main():
    entries = collections.defaultdict(list)
    seen = skipped = 0
    for f in sorted(glob.glob(str(SRC / '*.txt'))):
        text = open(f, encoding='utf8', errors='replace').read()
        cur = None
        buf = []
        pend = []

        def flush():
            if cur and buf:
                entries[cur].append(tidy('\n\n'.join(buf)))
        for par in re.split(r'\n[ \t]*\n+', text):
            p = par.strip()
            if not p or RUNNING.match(p) or re.fullmatch(r'[\d\s,.\-]+', p):
                continue
            h = head_of(p)
            if h:
                flush(); cur = h; buf = [p]; seen += 1
            elif cur:
                buf.append(p)
        flush()
        print(Path(f).name[:3], len(entries), 'words so far', flush=True)
    # drop duplicated headings (running heads) and tiny fragments
    words = sorted(entries)
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.js'):
        old.unlink()

    def key(w, n):
        return ''.join(c if c.isascii() and c.isalpha() else '_' for c in unicodedata.normalize('NFD', w.lower()) if not unicodedata.combining(c))[:n].ljust(n, '_')
    by3 = collections.defaultdict(dict)
    for w in words:
        by3[key(w, 3)][w] = '\n'.join(entries[w])
    shards = {}
    splits = []
    for k, d in by3.items():
        size = sum(len(v) + len(w) for w, v in d.items())
        if size > MAX_SHARD:
            splits.append(k)
            for w, v in d.items():
                shards.setdefault(key(w, 4), {})[w] = v
        else:
            shards[k] = d
    tot = 0
    for k, d in shards.items():
        s = 'LC.oedShard(' + json.dumps(k) + ',' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ');'
        (OUT / (k + '.js')).write_text(s, encoding='utf8')
        tot += len(s)
    (OUT / 'index.js').write_text('LC.oedIndex(' + json.dumps({'splits': sorted(splits), 'words': words}, ensure_ascii=False, separators=(',', ':')) + ');', encoding='utf8')
    print('headword blocks', seen, 'distinct words', len(words), 'shards', len(shards), 'MB', round(tot / 1e6, 1), 'splits', len(splits))
    for w in ('serendipity', 'serendipitous', 'shank', 'zebra', 'a'):
        print(w, '->', (entries.get(w) or ['(none)'])[0][:160].replace('\n', ' | '))


if __name__ == '__main__':
    main()
