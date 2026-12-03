"""LibraryCraft database tools.

  python build/dbdump.py            write data/sql/librarycraft_full.sql (+ .gz): a stand-alone MariaDB/MySQL dump of everything
  (imported by build_data.py)       add_extras(): reference tables, meta and user_records; write_schema(): schema.sql and load.sql

The dump uses DROP/CREATE for the data tables and CREATE IF NOT EXISTS for user_records, so re-importing a newer dump
updates the dictionary without touching records you have saved.
"""
import gzip, json, sqlite3, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data'
SQL = OUT / 'sql'
DB = OUT / 'librarycraft.db'
CS = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin'

# Tables rebuilt on every import, in load order. Each: (name, MariaDB column definition)
DATA_TABLES = [
    ('words', "word VARCHAR(191) NOT NULL PRIMARY KEY, head VARCHAR(191) NOT NULL DEFAULT '', flags SMALLINT UNSIGNED NOT NULL DEFAULT 0"),
    ('webster', 'word VARCHAR(191) NOT NULL, wtype VARCHAR(64) NOT NULL, def MEDIUMTEXT NOT NULL, KEY(word)'),
    ('oxford', 'word VARCHAR(191) NOT NULL, def TEXT NOT NULL, etym TEXT NOT NULL, KEY(word)'),
    ('senses', 'word VARCHAR(191) NOT NULL, sense INT NOT NULL, pos CHAR(1) NOT NULL, synonyms MEDIUMTEXT NOT NULL, gloss MEDIUMTEXT NOT NULL, ant MEDIUMTEXT NOT NULL, KEY(word)'),
    ('modern', 'word VARCHAR(191) NOT NULL, def TEXT NOT NULL, KEY(word)'),
    ('wordlists', 'word VARCHAR(191) NOT NULL, list VARCHAR(8) NOT NULL, level VARCHAR(32) NOT NULL, KEY(word), KEY(list)'),
    ('moby', 'word VARCHAR(191) NOT NULL, kind VARCHAR(4) NOT NULL, terms MEDIUMTEXT NOT NULL, KEY(word)'),
    ('roget', 'word VARCHAR(191) NOT NULL, pos CHAR(1) NOT NULL, synonyms MEDIUMTEXT NOT NULL, ant MEDIUMTEXT NOT NULL, gloss TEXT NOT NULL, concepts VARCHAR(255) NOT NULL, slang MEDIUMTEXT NOT NULL, page INT NOT NULL DEFAULT 0, KEY(word)'),
    ('roget_concepts', 'num INT NOT NULL PRIMARY KEY, name VARCHAR(191) NOT NULL, words MEDIUMTEXT NOT NULL'),
    ('wiktionary', 'word VARCHAR(191) NOT NULL, pos CHAR(1) NOT NULL, glosses MEDIUMTEXT NOT NULL, syn MEDIUMTEXT NOT NULL, ant MEDIUMTEXT NOT NULL, ipa VARCHAR(255) NOT NULL, etym TEXT NOT NULL, KEY(word)'),
    ('pron', 'word VARCHAR(191) NOT NULL, ipa VARCHAR(255) NOT NULL, respell VARCHAR(255) NOT NULL, hyph VARCHAR(255) NOT NULL, uk VARCHAR(255) NOT NULL, KEY(word)'),
    ('ref_terms', 'cat VARCHAR(16) NOT NULL, term VARCHAR(191) NOT NULL, meaning TEXT NOT NULL, KEY(cat), KEY(term)'),
    ('ref_emoji', 'emoji VARCHAR(64) NOT NULL, name VARCHAR(191) NOT NULL, grp VARCHAR(64) NOT NULL, note TEXT NOT NULL, shortcode VARCHAR(191) NOT NULL, KEY(emoji)'),
    ('ref_urban', 'word VARCHAR(191) NOT NULL, def1 TEXT NOT NULL, def2 TEXT NOT NULL, KEY(word)'),
    ('meta', 'k VARCHAR(64) NOT NULL PRIMARY KEY, v TEXT NOT NULL'),
]
USER_DDL = ("CREATE TABLE IF NOT EXISTS user_records(word VARCHAR(191) NOT NULL PRIMARY KEY, pos VARCHAR(16) NOT NULL DEFAULT '', def MEDIUMTEXT NOT NULL, "
            "syn MEDIUMTEXT NOT NULL, ant MEDIUMTEXT NOT NULL, ex TEXT NOT NULL, note TEXT NOT NULL, updated BIGINT NOT NULL DEFAULT 0, updated_by VARCHAR(64) NOT NULL DEFAULT '') " + CS + ';\n'
            "CREATE TABLE IF NOT EXISTS users(id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, username VARCHAR(64) NOT NULL UNIQUE, email VARCHAR(191) NOT NULL UNIQUE, "
            "pw_hash VARCHAR(255) NOT NULL, role VARCHAR(16) NOT NULL DEFAULT 'viewer', created INT NOT NULL DEFAULT 0, last_login INT NOT NULL DEFAULT 0, fails INT NOT NULL DEFAULT 0, "
            "locked_until INT NOT NULL DEFAULT 0, pw_version INT NOT NULL DEFAULT 1, active INT NOT NULL DEFAULT 1) " + CS + ';')
HEADER = ('-- LibraryCraft database for MariaDB / MySQL (utf8mb4).\n'
          '-- Import:  mariadb -u USER -p < librarycraft_full.sql      (edit the database name below if you want another)\n'
          '-- Data tables are dropped and recreated; user_records (your own entries) is only created if missing.\n')
DBNAME = 'librarycraft'


def ddl(table, cols):
    return 'CREATE TABLE %s(%s) %s;' % (table, cols, CS)


def schema_sql():
    names = ', '.join(t for t, _ in DATA_TABLES)
    lines = [HEADER.rstrip('\n'),
             'CREATE DATABASE IF NOT EXISTS %s CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;' % DBNAME,
             'USE %s;' % DBNAME,
             'DROP TABLE IF EXISTS %s;' % names]
    lines += [ddl(t, c) for t, c in DATA_TABLES]
    lines.append(USER_DDL)
    return '\n'.join(lines) + '\n'


def add_extras(db_path=DB):
    """Reference tables (from build_ref), meta and an empty user_records table, added to the SQLite database."""
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import build_ref
    data, urows = build_ref.collect()
    db = sqlite3.connect(db_path)
    db.executescript('''
    DROP TABLE IF EXISTS ref_terms; DROP TABLE IF EXISTS ref_emoji; DROP TABLE IF EXISTS ref_urban; DROP TABLE IF EXISTS meta;
    CREATE TABLE ref_terms(cat TEXT, term TEXT, meaning TEXT);
    CREATE TABLE ref_emoji(emoji TEXT, name TEXT, grp TEXT, note TEXT, shortcode TEXT);
    CREATE TABLE ref_urban(word TEXT, def1 TEXT, def2 TEXT);
    CREATE TABLE meta(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE IF NOT EXISTS user_records(word TEXT PRIMARY KEY, pos TEXT DEFAULT '', def TEXT DEFAULT '', syn TEXT DEFAULT '', ant TEXT DEFAULT '', ex TEXT DEFAULT '', note TEXT DEFAULT '', updated INTEGER DEFAULT 0);
    ''')
    for cat, rows in data['chat'].items():
        db.executemany('INSERT INTO ref_terms VALUES(?,?,?)', [(cat, t, m) for t, m in rows])
    db.executemany('INSERT INTO ref_terms VALUES(?,?,?)', [('tech', t, m) for t, m in data['tech']])
    groups = data['emoji']['groups']
    db.executemany('INSERT INTO ref_emoji VALUES(?,?,?,?,?)', [(it[0], it[1], groups[it[2]], it[3], it[4] if len(it) > 4 else '') for it in data['emoji']['items']])
    if urows:
        db.executemany('INSERT INTO ref_urban VALUES(?,?,?)', [(r[0], r[1], r[2] if len(r) > 2 else '') for r in urows])
    counts = {t: db.execute('SELECT COUNT(*) FROM ' + t).fetchone()[0] for t, _ in DATA_TABLES if t != 'meta'}
    meta = {'schema_version': '2', 'built': time.strftime('%Y-%m-%d'), 'counts': json.dumps(counts)}
    db.executemany('INSERT INTO meta VALUES(?,?)', list(meta.items()))
    db.commit()
    SQL.mkdir(parents=True, exist_ok=True)
    import csv
    for t in ('ref_terms', 'ref_emoji', 'ref_urban'):
        with open(SQL / (t + '.csv'), 'w', encoding='utf8', newline='') as f:
            w = csv.writer(f, quoting=csv.QUOTE_ALL, lineterminator='\n', escapechar='\\')
            for r in db.execute('SELECT * FROM ' + t):
                w.writerow(r)
    db.close()
    return counts


def write_schema():
    SQL.mkdir(parents=True, exist_ok=True)
    (SQL / 'schema.sql').write_text(schema_sql(), encoding='utf8')
    load = ''.join("LOAD DATA LOCAL INFILE '%s.csv' INTO TABLE %s CHARACTER SET utf8mb4 FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '\"' ESCAPED BY '\\\\' LINES TERMINATED BY '\\n';\n" % (t, t)
                   for t, _ in DATA_TABLES if t != 'meta')
    (SQL / 'load.sql').write_text('USE %s;\n' % DBNAME + load, encoding='utf8')


def q(v):
    if v is None:
        return 'NULL'
    if isinstance(v, int):
        return str(v)
    s = str(v).replace('\\', '\\\\').replace("'", "''").replace('\0', '\\0').replace('\r', '\\r').replace('\n', '\\n').replace('\x1a', '\\Z')
    return "'" + s + "'"


def write_full_sql(db_path=DB, out=SQL / 'librarycraft_full.sql', batch=400):
    SQL.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(db_path)
    t0 = time.time()
    total = 0
    with open(out, 'w', encoding='utf8', newline='\n') as f:
        f.write(schema_sql())
        f.write('SET NAMES utf8mb4;\nSET autocommit=0;\nSET unique_checks=0;\nSET foreign_key_checks=0;\n')
        for table, _cols in DATA_TABLES:
            cur = db.execute('SELECT * FROM ' + table)
            names = [d[0] for d in cur.description]
            head = 'INSERT INTO %s (%s) VALUES\n' % (table, ','.join(names))
            n = 0
            while True:
                rows = cur.fetchmany(batch)
                if not rows:
                    break
                f.write(head + ',\n'.join('(' + ','.join(q(v) for v in r) + ')' for r in rows) + ';\n')
                n += len(rows)
            f.write('COMMIT;\n')
            total += n
            print('  %-11s %9d rows' % (table, n), flush=True)
        f.write('SET unique_checks=1;\nSET foreign_key_checks=1;\n')
        # keep any records saved in the SQLite copy
        rows = db.execute('SELECT * FROM user_records').fetchall()
        if rows:
            f.write('REPLACE INTO user_records (word,pos,def,syn,ant,ex,note,updated) VALUES\n' + ',\n'.join('(' + ','.join(q(v) for v in r) + ')' for r in rows) + ';\nCOMMIT;\n')
    size = Path(out).stat().st_size
    with open(out, 'rb') as src, gzip.open(str(out) + '.gz', 'wb', compresslevel=6) as dst:
        while True:
            b = src.read(1 << 20)
            if not b:
                break
            dst.write(b)
    print('%s: %.0f MB (%d rows), %.0f MB gzipped, %.0fs' % (Path(out).name, size / 1e6, total, Path(str(out) + '.gz').stat().st_size / 1e6, time.time() - t0))


if __name__ == '__main__':
    write_full_sql()
