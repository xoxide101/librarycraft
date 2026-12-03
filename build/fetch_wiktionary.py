"""Downloads the kaikki.org English Wiktionary JSONL in parallel byte ranges (never stored whole) and writes a compact
sources/wiktionary.jsonl. Wiktionary text is CC BY-SA. Usage: python build/fetch_wiktionary.py [parts]
"""
import json, sys, time, threading, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

URL = 'https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl'
SRC = Path(__file__).resolve().parent.parent / 'sources'
POS = {'noun': 'n', 'verb': 'v', 'adj': 'a', 'adv': 'r', 'name': 'n', 'prep': 'r', 'pron': 'n', 'conj': 'r', 'intj': 'r', 'num': 'n', 'phrase': 'p', 'proverb': 'p', 'prefix': 'x', 'suffix': 'x', 'article': 'r', 'det': 'r', 'particle': 'r', 'symbol': 'x', 'character': 'x', 'contraction': 'r', 'abbrev': 'x'}
lock = threading.Lock()
progress = {'bytes': 0, 'kept': 0}


def gloss_of(s):
    g = s.get('glosses') or []
    if not g:
        return ''
    text = g[-1].strip()
    tags = [t for t in (s.get('tags') or []) if t not in ('form-of', 'alt-of', 'plural', 'singular')][:3]
    if tags:
        text = '(' + ', '.join(tags) + ') ' + text
    return text


def record(j):
    if j.get('lang_code') != 'en':
        return None
    word = (j.get('word') or '').strip()
    if not word:
        return None
    gl = []
    for s in j.get('senses') or []:
        g = gloss_of(s)
        if g and g not in gl:
            gl.append(g)
        if len(gl) >= 6:
            break
    if not gl:
        return None
    rec = {'w': word, 'p': POS.get(j.get('pos'), 'x'), 'g': gl}
    syn = [x['word'] for x in (j.get('synonyms') or []) if x.get('word')][:12]
    ant = [x['word'] for x in (j.get('antonyms') or []) if x.get('word')][:8]
    for s in j.get('senses') or []:
        if len(syn) < 12:
            syn += [x['word'] for x in (s.get('synonyms') or []) if x.get('word')]
        if len(ant) < 8:
            ant += [x['word'] for x in (s.get('antonyms') or []) if x.get('word')]
    if syn:
        rec['s'] = list(dict.fromkeys(syn))[:12]
    if ant:
        rec['a'] = list(dict.fromkeys(ant))[:8]
    ipa = next((x['ipa'] for x in (j.get('sounds') or []) if x.get('ipa')), '')
    if ipa:
        rec['i'] = ipa
    et = (j.get('etymology_text') or '').strip()
    if et:
        rec['e'] = et[:400]
    return rec


def part(i, start, end, total, tries=6):
    out_path = SRC / ('wikt_part_%02d.jsonl' % i)
    for attempt in range(tries):
        try:
            req = urllib.request.Request(URL, headers={'User-Agent': 'LibraryCraft-build/1.0', 'Range': 'bytes=%d-%d' % (max(0, start - 1), total - 1)})
            kept = 0
            with urllib.request.urlopen(req, timeout=120) as r, open(out_path, 'w', encoding='utf8') as out:
                off = max(0, start - 1)
                first = start > 0
                for raw in r:
                    if first:
                        off += len(raw); first = False
                        continue
                    if off >= end:
                        break
                    off += len(raw)
                    with lock:
                        progress['bytes'] += len(raw)
                    try:
                        rec = record(json.loads(raw))
                    except ValueError:
                        continue
                    if rec:
                        out.write(json.dumps(rec, ensure_ascii=False, separators=(',', ':')) + '\n'); kept += 1
            with lock:
                progress['kept'] += kept
            return i
        except Exception as e:
            print('part', i, 'retry', attempt + 1, type(e).__name__, str(e)[:80], flush=True)
            time.sleep(3)
    raise RuntimeError('part %d failed' % i)


def main():
    parts = int(sys.argv[1]) if len(sys.argv) > 1 else 12
    req = urllib.request.Request(URL, method='HEAD', headers={'User-Agent': 'LibraryCraft-build/1.0'})
    total = int(urllib.request.urlopen(req, timeout=60).headers['Content-Length'])
    size = -(-total // parts)
    t0 = time.time()
    stop = threading.Event()

    def report():
        while not stop.wait(30):
            print('%.1f%%  %.0f MB  kept %d  %.0fs' % (progress['bytes'] / total * 100, progress['bytes'] / 1e6, progress['kept'], time.time() - t0), flush=True)
    threading.Thread(target=report, daemon=True).start()
    with ThreadPoolExecutor(parts) as ex:
        list(ex.map(lambda i: part(i, i * size, min(total, (i + 1) * size), total), range(parts)))
    stop.set()
    with open(SRC / 'wiktionary.jsonl', 'w', encoding='utf8') as out:
        for i in range(parts):
            p = SRC / ('wikt_part_%02d.jsonl' % i)
            out.write(p.read_text(encoding='utf8'))
            p.unlink()
    print('done', progress['kept'], 'entries kept in %.0fs' % (time.time() - t0), flush=True)


main()
