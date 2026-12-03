import sqlite3
w = sqlite3.connect('sources/webster1913.db')
cols = [c[1] for c in w.execute("pragma table_info(entries)")]
print(cols)
for r in w.execute("select * from entries where word like '%gregarin%'"):
    print([str(x)[:160] for x in r])
print(w.execute("select count(*) from entries where word like '%'||char(92)||'%'").fetchone())
for r in w.execute("select word from entries where word like '%'||char(92)||'%' limit 20"): print(r)
