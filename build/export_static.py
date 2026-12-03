"""Rebuild the offline (static) LibraryCraft files from the database, so edits made in the database reach the offline copy.

  python build/export_static.py                                   read data/librarycraft.db, write data/ and ref/
  python build/export_static.py --db other.db --out C:\\tmp\\lc     read another SQLite file, write to another folder
  python build/export_static.py --mysql HOST:PORT:DB:USER:PASS     read a MariaDB / MySQL server (needs: pip install pymysql)

Records in the user_records table are merged in as "My additions", so words you completed in the app (exported as SQL
and imported into the database) end up in the offline copy too.
"""
import argparse, json, sqlite3, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_data as bd
import build_ref
import dbdump


def sp(s):
    return s.split('\t') if s else []


class Source:
    def __init__(self, args):
        self.mysql = None
        if args.mysql:
            import pymysql
            host, port, db, user, pw = args.mysql.split(':', 4)
            self.conn = pymysql.connect(host=host, port=int(port), database=db, user=user, password=pw, charset='utf8mb4', cursorclass=pymysql.cursors.SSCursor)
            self.mysql = True
        else:
            self.conn = sqlite3.connect(args.db)

    def rows(self, sql):
        cur = self.conn.cursor()
        cur.execute(sql)
        while True:
            chunk = cur.fetchmany(20000)
            if not chunk:
                break
            yield from chunk
        cur.close()

    def order(self, table):
        return '' if self.mysql else ' ORDER BY rowid'


def load_entries(src):
    E = bd.entries
    E.clear()
    for k in bd.lists:
        bd.lists[k].clear()
    n = 0
    for w, head, flags in src.rows('SELECT word, head, flags FROM words' + src.order('words')):
        e = {}
        if head:
            e['h'] = head
        if flags == bd.FLAG['v']:
            e['v'] = 1
        E[w] = e
        n += 1
    for w, t, d in src.rows('SELECT word, wtype, def FROM webster' + src.order('webster')):
        E[w].setdefault('w', []).append([t, d])
    for w, d, et in src.rows('SELECT word, def, etym FROM oxford' + src.order('oxford')):
        E[w].setdefault('o', []).append([d, et])
    sq = 'SELECT word, sense, pos, synonyms, gloss, ant FROM senses ORDER BY word, sense' if src.mysql else 'SELECT word, sense, pos, synonyms, gloss, ant FROM senses ORDER BY rowid'
    for w, i, pos, syn, gloss, ant in src.rows(sq):
        s = [pos, sp(syn), sp(gloss)]
        if ant:
            s.append(sp(ant))
        E[w].setdefault('t', []).append(s)
    for w, d in src.rows('SELECT word, def FROM modern' + src.order('modern')):
        E[w].setdefault('g', []).append(d)
    for w, lst, lv in src.rows('SELECT word, list, level FROM wordlists' + src.order('wordlists')):
        if lst == 'lm':
            val = lv.split(',')
        elif lst in ('opw', 'ops'):
            val = int(lv)
        else:
            val = lv
        E[w].setdefault('l', {})[lst] = val
        bd.lists.setdefault(lst, {})[w] = val
    for w, kind, terms in src.rows('SELECT word, kind, terms FROM moby' + src.order('moby')):
        E[w]['m' if kind == 'root' else 'mr'] = sp(terms)
    for w, pos, syn, ant, gloss, con, slang, page in src.rows('SELECT word, pos, synonyms, ant, gloss, concepts, slang, page FROM roget' + src.order('roget')):
        E[w].setdefault('r', []).append([pos, sp(syn), sp(ant), gloss, [int(x) for x in con.split(',') if x], sp(slang), page])
    for w, pos, gl, syn, ant, ipa, et in src.rows('SELECT word, pos, glosses, syn, ant, ipa, etym FROM wiktionary' + src.order('wiktionary')):
        E[w].setdefault('x', []).append([pos, sp(gl), sp(syn), sp(ant), ipa, et])
    for w, ipa, resp, hy, uk in src.rows('SELECT word, ipa, respell, hyph, uk FROM pron' + src.order('pron')):
        E[w]['p'] = [ipa, resp, hy, uk]
    users = 0
    try:
        for w, pos, d, syn, ant, ex, note, upd in src.rows('SELECT word, pos, def, syn, ant, ex, note, updated FROM user_records'):
            E.setdefault(w, {})['u'] = [{'pos': pos, 'def': d, 'syn': sp(syn), 'ant': sp(ant), 'ex': ex, 'note': note, 't': upd}]
            users += 1
    except Exception:
        pass
    return n, users


def load_reference(src):
    chat, tech = {}, []
    for cat, term, meaning in src.rows('SELECT cat, term, meaning FROM ref_terms' + src.order('ref_terms')):
        if cat == 'tech':
            tech.append([term, meaning])
        else:
            chat.setdefault(cat, []).append([term, meaning])
    groups, items = [], []
    for emoji, name, grp, note, code in src.rows('SELECT emoji, name, grp, note, shortcode FROM ref_emoji' + src.order('ref_emoji')):
        if grp not in groups:
            groups.append(grp)
        it = [emoji, name, groups.index(grp), note]
        if code:
            it.append(code)
        items.append(it)
    urban = [[w, d1] + ([d2] if d2 else []) for w, d1, d2 in src.rows('SELECT word, def1, def2 FROM ref_urban' + src.order('ref_urban'))]
    return {'chat': chat, 'tech': tech, 'emoji': {'groups': groups, 'items': items}}, urban


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--db', default=str(dbdump.DB))
    ap.add_argument('--mysql')
    ap.add_argument('--out', default=str(HERE.parent))
    args = ap.parse_args()
    out = Path(args.out)
    bd.OUT = out / 'data'
    bd.OUT.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    src = Source(args)
    n, users = load_entries(src)
    print('read', n, 'headwords,', users, 'user records in %.0fs' % (time.time() - t0), flush=True)
    for w in list(bd.entries):
        if not w:
            del bd.entries[w]
    words = sorted(bd.entries)
    meta = dict(src.rows('SELECT k, v FROM meta'))
    E = bd.entries
    stats = {'webster': sum(len(e.get('w', [])) for e in E.values()), 'wordnet': sum(len(e.get('t', [])) for e in E.values()),
             'oxford': sum(len(e.get('o', [])) for e in E.values()), 'modern': sum(len(e.get('g', [])) for e in E.values()),
             'moby': sum(1 for e in E.values() if e.get('m')), 'roget': sum(1 for e in E.values() if e.get('r')),
             'wiktionary': sum(len(e.get('x', [])) for e in E.values()), 'pron': sum(1 for e in E.values() if e.get('p')), 'lists': {k: len(v) for k, v in bd.lists.items()},
             'wordlist': sum(1 for e in E.values() if bd.is_stub(e)), 'words': len(words), 'user': users,
             'built': meta.get('built', time.strftime('%Y-%m-%d'))}
    splits, nshards, shard_bytes, biggest = bd.write_shards([w for w in words if not bd.is_stub(bd.entries[w])])
    bd.write_index(words, splits, stats)
    bd.write_lists()
    print('wrote data: %d shards, %.1f MB' % (nshards, shard_bytes / 1e6), flush=True)
    ref, urban = load_reference(src)
    build_ref.write_ref_files(ref, urban, out / 'ref')
    print('wrote ref/ (%d Urban words) in %.0fs total' % (len(urban), time.time() - t0))


if __name__ == '__main__':
    main()
