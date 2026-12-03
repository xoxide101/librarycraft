import sqlite3, sys
d = sqlite3.connect('data/librarycraft.db')
print(d.execute("select word from words where word like '%gregarin%'").fetchall())
print('backslash', d.execute("select count(*) from words where instr(word, char(92))>0").fetchone())
print(d.execute("select word from words where instr(word, char(92))>0 limit 30").fetchall())
print('nonprintable', d.execute("select count(*) from words where word glob '*[^ -~]*'").fetchone())
import sqlite3 as s
w = s.connect('sources/webster1913.db')
print(w.execute("select name from sqlite_master").fetchall())
