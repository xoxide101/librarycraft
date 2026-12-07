# LibraryCraft in the Craft apps

LibraryCraft is the user's own app (this repo, built with GitHub Copilot): a dictionary, thesaurus and language engine (about 1.57 million words), meant to work on its own and as a shared word service for the other Craft apps. One thing is added
round it, and nothing inside LibraryCraft is changed: the Craft bar along the top (Log in / Log out, Open from My files, Save to
My files, Save to this computer) and the apps bar at the left.

- Mode: **page**. A web page, not a canvas app: the Craft bar (login) and the apps bar sit above and beside it; nothing is caught or dropped. Open and save show once the page offers window.CraftPage { open(name, blob), save() }.
- This folder holds only what is ours: `index.html` (the server's page plus the Craft bar's script tags),
  `index.orig.html` (the server's page as it was), `js/` (copies of AccountCraft's files) and these notes. LibraryCraft's own files
  stay on the server; the deploy only adds and updates files.
- After a new LibraryCraft release is put on the server: `python C:\Users\raver\craft-deploy\artcraft-wrap.py librarycraft`, then the
  deploy. The script starts again from the server's new page.
- For scripts and helpers: `window.CraftHostBar` (files, open, save, close, state, api).

## Plan (2026-12-04, from the user)
- Reading is open to everyone, no login: look-ups, spell check, thesaurus, slang, translation, encodings (SAM, SSML, IPA). api/api.php reads already need no login.
- Changes need a role: adding words and layers, checking against sources, filling missing definitions (api/auth.php: admin, editor, viewer).
- Other apps use it in two ways: load its js from ../librarycraft/js/ (same server, like EmailCraft loading ContactsCraft), or call api/api.php over HTTP (agents, other servers).
- Later (user's decision): move its roles to Craft roles in AccountCraft (one login). Standalone with its own accounts for now.

## Updates (2026-12-06)
- Reorganized the top ribbon into 8 library sections: **Home, Language, Math, Science, Computers, Reference, View, Data** (with Fabric-style polish and icon alignment).
- Added standalone zero-dependency modules under `js/`: `math.js`, `calc.js`, `studio.js`, `graph.js`, `notebook.js`, `lean.js`, `science.js`, `world.js`, `handbook.js`, `devref.js`, `basic.js`, `desk.js`, `tools.js` (plus `api/lean.php`, `api/api.php?action=searchdef`, and `data/pi100k.js`).
- Mirrored all script and stylesheet tags into `index.orig.html` so `artcraft-wrap.py` preserves them on future deploys.
