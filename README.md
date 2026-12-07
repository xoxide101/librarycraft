# LibraryCraft

A self-hosted reference library in an Office-style web app. First module: a dictionary and thesaurus with ~206,000 headwords, search-as-you-type, spelling suggestions, word forms, wildcard/anagram finder, Oxford/Longman/OPAL word-list levels, saved lists and export.

## Android App (Math & Algebra Calculator APK)

Download the standalone offline Android APK (**83.8 KB**, Android 7.0+):
- **Latest Release Download:** [LibraryCraft-Math-Calculator.apk](https://github.com/xoxide101/librarycraft/releases/download/v0.3.0/LibraryCraft-Math-Calculator.apk)
- **In-Repo Copy:** [`LibraryCraft-Math-Calculator.apk`](./LibraryCraft-Math-Calculator.apk) (source in [`android-calc/`](./android-calc/))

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

`node build/mine_stubs.js` scans the words that have no definition and writes `data/mined.js`: likely matches among words that do (another spelling, base form, same letters without the hyphen). Review them in Fill in > Mined matches. Words with no match go through the Fill-in queue with Search online.

## Extended Reference, Math, Science & Programming Modules

All extended modules are standalone, zero-dependency vanilla JS attached to `window.LC` (loaded before `js/ui.js` in both `index.html` and `index.orig.html`):

- `js/math.js` — Safe expression evaluator (`LC.math.evaluate`, 45+ built-in functions), step-by-step Algebra Solver, 38 Guided Standard Formulas (Algebra, Geometry, Trig, Physics, Finance, Statistics, Everyday, Lean/Ops), and offline + optional AI Math Help.
- `js/calc.js` — Fabric-style Android Standard/Scientific calculator (`INV`/`2ndF`, memory, history), Sharp Procedural programmable calculator (registers `A–Y`, multi-step procedures), and Programmer (`DEC`/`HEX`/`OCT`/`BIN`) calculator.
- `js/studio.js` — Formula Studio: multi-line formula editor (`over` / `/`), pure HTML/CSS stacked-fraction math renderer, auto-detected variable sliders, two-sided `LHS = RHS` balance check & numerical solver, What-If sweep table, and built-in Function Reference.
- `js/graph.js` — Interactive 2D Grapher (`y = f(x)` multi-curve plotting, drag pan, wheel/button zoom, live crosshair trace, root & intersection finder, PNG export).
- `js/notebook.js` — Multi-Page Formula Notebook & Document Inspector (`.txt`/`.md`/`.html`, cross-page evaluation, undefined/conflicting variable warnings).
- `js/lean.js` & `api/lean.php` — Lean 4 Proof Workbench (editor, Unicode symbol bar, starter proofs, Formula Studio → Lean 4 exporter, Tactic Cheat Sheet, optional server `lean --stdin` runner, offline checker + Lean 4 Web link).
- `js/science.js` & `data/pi100k.js` — Complete 118-element Interactive Periodic Table (click-for-details + exact Aufbau/exception electron configs), 100,000 Chudnovsky-validated digits of π with search & landmarks, and Prime Number Explorer (all 664,579 primes ≤ 10M, Twin/Sophie/Palindromic/all 52 Mersenne primes, BigInt Miller-Rabin tester).
- `js/world.js` — CODATA Scientific & Math Constants, Live World Clock & Time Zone Converter, and Countries/Capitals/Currencies/Dialing Codes Atlas.
- `js/handbook.js` — Practical Handbook (kitchen/baking, oven temps, paper sizes, workshop fractions, AWG wire gauges, shoe sizes), Logical Fallacies & Cognitive Biases, World History & Science Timeline, and Music & Sound Reference (Web Audio pitch player, chords, scales, tempos).
- `js/devref.js` — Developer Reference Desk (live Regex tester, Color/WCAG contrast checker, ASCII table, HTTP status codes, network ports) and Solar System & Earth Almanac (11 bodies + weight-on-planet calculator).
- `js/basic.js` — Multi-Dialect BASIC Studio supporting Classic Numbered Microsoft BASIC, Structured GFA-BASIC (with procedures & 2D graphics), and Event-Driven Visual Basic (live interactive Forms & `_Click` handlers), with local Save/Load and `.bas` import/export.
- `js/desk.js` — Reference Desk: Confusable Words & Grammar Guide, Idioms/Proverbs/Quotations, Quick Reference (Unit Converter, Roman Numerals, Symbols, Greek, NATO, SI), and Personal Notes Shelf (`[[word]]` links).
- `js/tools.js` & `api/api.php` (`action=searchdef`) — Side-by-Side Word Compare, Reverse Dictionary (full-DB + offline fallback), Rhyme & Syllable Finder, Readability & Vocabulary Analyzer, Flashcards & Quiz, Word Roots Explorer, and APA/MLA/Chicago citations.
- `js/learn.js` — Learning, Flashcard & Test Suite (`🎓 Learn` tab): multi-lesson Course Builder (linked decks/quizzes, `[[word]]` links, progress tracking, Save/Open `.json`), Universal Flashcard Studio (custom decks + auto-pull from Periodic Table, Solar System, Constants, Formulas, HTTP/Ports, Fallacies, Capitals, Words), and Test Builder/Runner/Publisher (MC, True/False, Short Answer, auto-generate from system data, live scoring, Publish Student Test HTML + separate Answer/Scoring Key HTML/JSON).
- `js/typing.js` — Typing Practice & Speed Test Studio (`🎓 Learn → ⌨ Typing`): Oxford 3000 words, quotes, code/symbol drills, home-row drills, custom text, live WPM & accuracy, problem-key diagnostics, visual next-key keyboard guide, and run history.
- `js/reader.js` — Interactive Reading Room (open `.txt`/`.md`/`.html`, click-any-word inline lookup, highlight-to-clip to Notes/Flashcards, bookmarks) and Research & Bibliography Builder (APA 7, MLA 9, Chicago, BibTeX).
- `js/protools.js` — Boolean Logic Truth Table & IPv4/CIDR Subnet Calculator (`💻 Computers → 🔌 Logic & Subnet`), Printable Study-Packet & Handout Builder (`🎓 Learn → 🖨 Study Packet`), and Student Answer Grader & Test Analytics with CSV export (`🎓 Learn → 📊 Grader`).
- `js/techdocs.js` — Tech & AI Documentation Handbook (`💻 Computers → Docs & Guides`): searchable, click-to-copy references for Python, Linux/Bash, PowerShell, SQL (MySQL/MariaDB/MSSQL), Web (JS/HTML/CSS), PHP/Apache/Nginx, C/C++/Rust, AI Agents/MCP/Local LLMs, and Git/Docker, plus custom user-documented snippets.
- `js/skills.js` — Skills & Drills Studio (`🎓 Learn → 🎯 Skills & Drills`): Interactive 12×12 Times Table + side-by-side US Standard, Russian Peasant & Box/Area multiplication, Print & Cursive handwriting practice canvas (mouse/touch/stylus), and Perception & Hand-Eye drills (5×5 Schulte Table, Reaction Targets, Visual Number Memory Flash).
