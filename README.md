# LibraryCraft

A self-hosted reference library in an Office-style web app. First module: a dictionary and thesaurus with ~206,000 headwords, search-as-you-type, spelling suggestions, word forms, wildcard/anagram finder, Oxford/Longman/OPAL word-list levels, saved lists and export.

Static files plus an optional PHP API. See `docs/DATABASES.md` for the data backends.

## Build the data

Put the sources listed in `sources/README.md` in `sources/`, then:

```
pip install pypdf
python build/build_data.py
node build/test_data.js
```

This writes `data/` (static shards, SQLite, MariaDB import files). `sources/` and `data/` are git-ignored because several sources are copyrighted (see `ATTRIBUTION.md`).

## Run

Serve the folder with any web server, or open `index.html` directly for the built-in files backend.
