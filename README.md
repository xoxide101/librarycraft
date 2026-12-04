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

## Translate, tone, style and export

The Speech and tone view turns a document into another language, tone or style, then an encoding (SAM, SSML, IPA, plain text), and saves it as .txt, .md, .html, .json, .ssml or PDF (print dialog).

- Offline: word-by-word gloss from small word lists (starter set for es, fr, de, it, pt built in; larger lists can be added as `data/lang/<code>.js` calling `LC.translate.register(code, {english: translation})`). Tone (urgency, formality, confidence, warmth) and style (slang, technical, formal, plain) are word and phrase rules, English only.
- Optional AI: in the page's AI section enter an OpenAI-style chat completions address, model and key. They are kept in this browser only and the text is sent only when the option is on.

Test with `node build/test_lang.js`.

## Words without definitions


ode build/mine_stubs.js scans the words that have no definition and writes data/mined.js: likely matches among words that do (another spelling, base form, same letters without the hyphen). Review them in Fill in > Mined matches. Words with no match go through the Fill-in queue with Search online.
