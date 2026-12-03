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


def main():
    chat = {}
    for cat, term, mean in tsv(B / 'chat_terms.tsv', 3):
        chat.setdefault(cat, []).append([term, mean])
    tech = sorted(([t, d] for t, d in tsv(B / 'tech_terms.tsv', 2)), key=lambda x: x[0].lower())
    for k in chat:
        seen, out = set(), []
        for t, m in sorted(chat[k], key=lambda x: x[0].lower()):
            if (t, m) not in seen:
                seen.add((t, m)); out.append([t, m])
        chat[k] = out
    data = {'chat': chat, 'tech': tech, 'emoji': emoji()}
    out = ROOT / 'ref'
    out.mkdir(exist_ok=True)
    txt = 'LC.ref(%s);\n' % json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    (out / 'ref.js').write_text(txt, encoding='utf8')
    print('ref.js', len(txt) // 1024, 'KB;', {k: len(v) for k, v in chat.items()}, 'tech', len(tech), 'emoji', len(data['emoji']['items']), 'groups', data['emoji']['groups'])


main()
