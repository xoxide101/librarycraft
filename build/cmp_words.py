import json, re, sys
f = sys.argv[1]
ws = set(l.strip().lower() for l in open(f, encoding='utf8', errors='replace') if l.strip())
idx = open('data/index.js', encoding='utf8').read()
o = json.loads(idx[idx.index('(') + 1: idx.rindex(')')])
have = set(o['words'].split('\n'))
new = sorted(w for w in ws if w not in have)
print(len(ws), 'in file;', len(new), 'not in index')
print(new[:40])
clean = [w for w in new if re.fullmatch(r'[a-z]+', w)]
print(len(clean), 'plain alphabetic new')
