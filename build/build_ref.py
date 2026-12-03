"""Builds ref/ref.js: the isolated reference material (chat and text phrases, emoticons, emoji, computing and AI terms).

Inputs: build/chat_terms.tsv, build/tech_terms.tsv, build/emoji_notes.tsv (all original text) and
sources/emoji-test.txt (Unicode emoji names and groups, Unicode licence).
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
B = ROOT / 'build'


def tsv(p, n):
    out = []
    for ln in open(p, encoding='utf8'):
        ln = ln.rstrip('\r\n')
        if not ln.strip():
            continue
        parts = ln.split('\t')
        if len(parts) == n:
            out.append(parts)
        else:
            print('skipped line in', p.name, repr(ln[:60]))
    return out


def strip_vs(s):
    return s.replace('\ufe0f', '')


def emoji():
    groups, items = [], []
    notes = {strip_vs(e): t for e, t in tsv(B / 'emoji_notes.tsv', 2)}
    g = -1
    for ln in open(ROOT / 'sources' / 'emoji-test.txt', encoding='utf8'):
        if ln.startswith('# group:'):
            name = ln.split(':', 1)[1].strip()
            if name == 'Component':
                g = -2
                continue
            groups.append(name)
            g = len(groups) - 1
            continue
        if ln.startswith('#') or ';' not in ln or g < 0:
            continue
        m = re.match(r'^([0-9A-F ]+?)\s*;\s*(\S+)\s*#\s*(\S+)\s+E[\d.]+\s+(.*)$', ln.strip())
        if not m or m.group(2) != 'fully-qualified':
            continue
        ch, name = m.group(3), m.group(4)
        if 'skin tone' in name and ':' in name:
            continue
        items.append([ch, name, g, notes.get(strip_vs(ch), '')])
    return {'groups': groups, 'items': items}


def emoticon_extra():
    """255 emoticon-to-word pairs, read from the saved Kaggle dataset page (sources/emoticon.mhtml)."""
    p = ROOT / 'sources' / 'emoticon.mhtml'
    if not p.exists():
        return []
    import email, html
    from email import policy
    m = email.message_from_binary_file(open(p, 'rb'), policy=policy.default)
    for part in m.walk():
        if part.get_content_type() == 'text/html':
            t = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', part.get_content(), flags=re.S)
            lines = [l.strip() for l in html.unescape(re.sub(r'<[^>]+>', '\n', t)).split('\n') if l.strip()]
            break
    else:
        return []
    out, i = [], 0
    while i < len(lines) - 5:
        if lines[i] == '"' and lines[i + 2] == '"' and lines[i + 3] == ':' and lines[i + 4] == 'string' and lines[i + 5].startswith('"'):
            out.append((lines[i + 1], lines[i + 5].strip('"')))
            i += 6
        else:
            i += 1
    return out


def shortcodes():
    p = ROOT / 'sources' / 'Emoji_Dict.p'
    if not p.exists():
        return {}
    import pickle, pickletools
    raw = p.read_bytes()
    bad = {op.name for op, _a, _p in pickletools.genops(raw)} - {'EMPTY_DICT', 'FRAME', 'MARK', 'MEMOIZE', 'PROTO', 'SETITEMS', 'SHORT_BINUNICODE', 'BINUNICODE', 'STOP', 'BINPUT', 'BINGET', 'SETITEM', 'APPEND', 'APPENDS', 'EMPTY_LIST'}
    if bad:
        raise SystemExit('Emoji_Dict.p contains unexpected pickle opcodes %s; not loading it.' % sorted(bad))
    d = pickle.loads(raw)
    return {strip_vs(v): k for k, v in d.items() if isinstance(k, str) and isinstance(v, str)}


URBAN_MIN_UP = 60
URBAN_MIN_RATIO = 0.7


def bucket(w):
    import unicodedata
    c = unicodedata.normalize('NFD', w[:1]).upper()[:1]
    return c if 'A' <= c <= 'Z' else '0-9' if c.isdigit() else '#'


def urban_collect():
    """Best-voted definitions per word from the Urban Dictionary CSV (user-written; private use). Cached by file size and time."""
    import csv, zipfile, io, os
    p = ROOT / 'sources' / 'urbandict.zip'
    if not p.exists():
        return None
    cache = ROOT / 'sources' / '_urban_cache.json'
    st = p.stat()
    sig = [st.st_size, int(st.st_mtime), URBAN_MIN_UP, URBAN_MIN_RATIO]
    if cache.exists():
        c = json.loads(cache.read_text(encoding='utf8'))
        if c.get('sig') == sig:
            return c['rows']
    csv.field_size_limit(10 ** 7)
    best = {}
    n = 0
    with zipfile.ZipFile(p) as z, z.open(z.namelist()[0]) as f:
        for row in csv.DictReader(io.TextIOWrapper(f, encoding='utf8', errors='replace', newline='')):
            n += 1
            try:
                up, down = int(row['up_votes']), int(row['down_votes'])
            except (ValueError, KeyError, TypeError):
                continue
            word = (row.get('word') or '').strip()
            if not word or len(word) > 40 or up < URBAN_MIN_UP or up / (up + down + 1e-9) < URBAN_MIN_RATIO:
                continue
            dfn = re.sub(r'\s+', ' ', re.sub(r'[\[\]]', '', row.get('definition') or '')).strip()
            if len(dfn) < 6:
                continue
            key = word.lower()
            score = up - down
            lst = best.setdefault(key, [])
            if all(dfn[:60].lower() != x[2][:60].lower() for x in lst):
                lst.append((score, word, dfn[:320]))
                lst.sort(key=lambda x: -x[0])
                del lst[2:]
    print('urban: read', n, 'rows, kept', len(best), 'words')
    rows = sorted(([lst[0][1]] + [x[2] for x in lst] for lst in best.values()), key=lambda r: r[0].lower())
    cache.write_text(json.dumps({'sig': sig, 'rows': rows}, ensure_ascii=False), encoding='utf8')
    return rows


def urban_write(rows):
    shards = {}
    for r in rows:
        shards.setdefault(bucket(r[0]), []).append(r)
    d = ROOT / 'ref' / 'urban'
    d.mkdir(parents=True, exist_ok=True)
    for f in d.glob('*.js'):
        f.unlink()
    counts = {}
    for b, rr in shards.items():
        counts[b] = len(rr)
        (d / (b + '.js')).write_text('LC.refUrban(%s,%s);\n' % (json.dumps(b), json.dumps(rr, ensure_ascii=False, separators=(',', ':'))), encoding='utf8')
    return counts


def collect():
    """All reference material as plain Python data: (ref dict for ref.js, urban rows or None)."""
    chat = {}
    for cat, term, mean in tsv(B / 'chat_terms.tsv', 3):
        chat.setdefault(cat, []).append([term, mean])
    have = {t for t, _ in chat.get('emoticon', [])}
    for emo, word in emoticon_extra():
        if emo not in have:
            have.add(emo)
            chat.setdefault('emoticon', []).append([emo, word[:1].upper() + word[1:] + '.'])
    tech = sorted(([t, d] for t, d in tsv(B / 'tech_terms.tsv', 2)), key=lambda x: x[0].lower())
    for k in chat:
        seen, out = set(), []
        for t, m in sorted(chat[k], key=lambda x: x[0].lower()):
            if (t, m) not in seen:
                seen.add((t, m)); out.append([t, m])
        chat[k] = out
    try:
        import roget2
        rc = roget2.load()
        if rc:
            chat['roget'] = [[str(c['num']) + ' ' + c['name'], ', '.join(c['words'])] for c in rc['concepts']]
    except Exception as ex:
        print('roget concepts skipped:', ex)
    em = emoji()
    sc = shortcodes()
    for it in em['items']:
        code = sc.get(strip_vs(it[0]))
        if code:
            it.append(code)
    return {'chat': chat, 'tech': tech, 'emoji': em}, urban_collect()


def write_ref_files(data, urban_rows, out=None):
    out = out or (ROOT / 'ref')
    out.mkdir(parents=True, exist_ok=True)
    data = dict(data)
    if urban_rows:
        uc = {}
        for r in urban_rows:
            uc[bucket(r[0])] = uc.get(bucket(r[0]), 0) + 1
        data['urbanCounts'] = uc
        d = out / 'urban'
        d.mkdir(parents=True, exist_ok=True)
        for f in d.glob('*.js'):
            f.unlink()
        shards = {}
        for r in urban_rows:
            shards.setdefault(bucket(r[0]), []).append(r)
        for b, rr in shards.items():
            rr.sort(key=lambda r: r[0].lower())
            (d / (b + '.js')).write_text('LC.refUrban(%s,%s);\n' % (json.dumps(b), json.dumps(rr, ensure_ascii=False, separators=(',', ':'))), encoding='utf8')
    txt = 'LC.ref(%s);\n' % json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    (out / 'ref.js').write_text(txt, encoding='utf8')
    return txt


def main():
    data, urows = collect()
    txt = write_ref_files(data, urows)
    print('ref.js', len(txt) // 1024, 'KB;', {k: len(v) for k, v in data['chat'].items()}, 'tech', len(data['tech']), 'emoji', len(data['emoji']['items']))


if __name__ == '__main__':
    main()
