/* LibraryCraft UI: Dictionary & Thesaurus. Ribbon, panes, pages. No build step; works from a server or from file://. */
(function () {
  'use strict';
  const LC = window.LC;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  let onStore = null;   // set below: your things also go to your Craft account when you are logged in
  const store = {
    get(k, d) { try { const v = localStorage.getItem('lc.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('lc.' + k, JSON.stringify(v)); } catch (e) { /* private mode: keep going */ } if (onStore) onStore(k); }
  };
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v === false || v == null) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }
  const fmtN = n => n >= 1000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + 'K' : String(n);
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 1800);
    $('#live').textContent = msg;
  }
  async function copyText(text, msg) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const ta = h('textarea', { style: 'position:fixed;left:-999px' }); ta.value = text; document.body.append(ta); ta.select(); try { document.execCommand('copy'); } catch (er) { /* nothing more to try */ } ta.remove(); }
    toast(msg || 'Copied');
  }
  function download(name, text, type) {
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: type || 'text/plain' })), download: name });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ---------------------------------------------------------------- state
  const DEFAULTS = { theme: 'auto', zoom: 100, width: 'normal', src: { u: 1, s: 1, o: 1, e: 1, t: 1, w: 1, g: 1, x: 1, r: 1, m: 1 }, ety: true, ex: true, gl: true, flat: false, posf: 'all', autosync: false, tsrc: { t: 1, m: 1, r: 1, x: 1 }, left: true, right: true, tab: 'home', seg: 'near', font: 'serif' };
  const S = {
    set: Object.assign({}, DEFAULTS, store.get('settings', {})),
    word: null, entry: null, view: 'start',
    recent: store.get('recent', []),
    lists: store.get('lists', { Saved: [] }),
    user: store.get('user', {}),
    editing: null,
    browse: { l: 'A', t: 'all', s: 'all', p: 0 },
    fill: { mode: 'queue', need: 'def', l: 'A', i: 0, word: '', bulk: '', mk: 'all', mp: 0 },
    ref: { cat: 'chat', letter: '', group: -1, q: '', text: '', sel: null },
    find: { mode: 'pattern', q: '', min: '', max: '', common: true, list: '' },
    depth: 0, maxDepth: 0, closed: {}
  };
  S.set.src = Object.assign({}, DEFAULTS.src, S.set.src);
  S.set.tsrc = Object.assign({}, DEFAULTS.tsrc, S.set.tsrc);
  if (!S.lists.Saved) S.lists.Saved = [];
  const saveSet = () => store.set('settings', S.set);
  const saveLists = () => store.set('lists', S.lists);
  const saveUser = () => store.set('user', S.user);

  const SRC = {
    o: { name: 'Concise Oxford', cls: 'o', blurb: 'compact, modern wording' },
    t: { name: 'WordNet', cls: 't', blurb: 'meanings and synonym sets' },
    w: { name: "Webster's 1913", cls: 'w', blurb: 'full, classic definitions' },
    g: { name: 'Specialist terms', cls: 'g', blurb: 'technical and environmental terms' },
    x: { name: 'Wiktionary', cls: 'x', blurb: 'broad coverage: word forms, slang, technical senses (CC BY-SA)' },
    u: { name: 'My additions', cls: 'u', blurb: 'details you added yourself' },
    s: { name: 'Slang & modern usage', cls: 's', blurb: 'from the Reference lists and Urban Dictionary' },
    e: { name: 'Oxford English Dictionary 1989', cls: 'e', blurb: 'the full 2nd edition as scanned, with quotations (private copy)' },
    r: { name: 'Roget\u2019s thesaurus', cls: 'r', blurb: 'groups of synonyms and opposites (private copy)' },
    m: { name: 'Moby thesaurus', cls: 'm', blurb: 'related words (public domain)' }
  };
  const SRC_ORDER = ['u', 's', 'o', 'e', 't', 'w', 'x', 'g', 'r', 'm'];
  const XPOS = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb', p: 'phrase', x: 'other' };
  const POS = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb' };
  const WTYPE = {
    'n.': 'noun', 'a.': 'adjective', 'v. t.': 'transitive verb', 'v. i.': 'intransitive verb', 'p. pr. & vb. n.': 'present participle & verbal noun',
    'imp. & p. p.': 'past tense & past participle', 'adv.': 'adverb', 'pl.': 'plural', 'n. pl.': 'plural noun', 'superl.': 'superlative', 'v.': 'verb',
    'v. t. & i.': 'verb (transitive & intransitive)', 'v. i. & t.': 'verb (intransitive & transitive)', 'prep.': 'preposition', 'p. p.': 'past participle',
    'imp.': 'past tense', 'a. & n.': 'adjective & noun', 'interj.': 'interjection', 'n. & v.': 'noun & verb', 'a. & adv.': 'adjective & adverb',
    'p. p. & a.': 'past participle & adjective', 'pron.': 'pronoun', 'n. sing. & pl.': 'noun (singular & plural)', 'p. a.': 'participial adjective',
    'conj.': 'conjunction', 'comp.': 'comparative', 'a. pron.': 'adjective pronoun', 'adv. & conj.': 'adverb & conjunction', 'prep. & adv.': 'preposition & adverb'
  };
  const LIST_LABEL = {
    ox3: v => 'Oxford 3000 · ' + v, ox5: v => 'Oxford 5000 · ' + v, lm: v => 'Longman · ' + v.join(' '),
    opw: v => 'OPAL written · list ' + v, ops: v => 'OPAL spoken · list ' + v
  };
  const LIST_TIP = {
    ox3: 'In the Oxford 3000: the most important words to learn, with a CEFR level (A1 easiest, C2 hardest).',
    ox5: 'In the Oxford 5000: the next 2,000 words, B2 to C1.',
    lm: 'Longman Communication 3000: S = very common in speech, W = very common in writing; 1 = top 1,000, 2 = next 1,000, 3 = next 1,000.',
    opw: 'Oxford Phrasal Academic Lexicon: written academic vocabulary.',
    ops: 'Oxford Phrasal Academic Lexicon: spoken academic vocabulary.'
  };

  // ---------------------------------------------------------------- word links
  const STOP = new Set('the and for with that this from are was were has have had not but you all any can her his she him its our out who how why too use used into onto upon than then them they their there these those been being also such some more most very over under each other which while when where what will would could should may might shall must one two'.split(' '));
  const linkCache = new Map();
  function linkable(w) {
    if (STOP.has(w) || w.length < 3) return null;
    if (linkCache.has(w)) return linkCache.get(w);
    let r = null;
    if (LC.has(w)) r = w; else if (w.length > 4 && LC.stemOf(w)) r = w;
    linkCache.set(w, r);
    return r;
  }
  function linkify(text) {
    const frag = document.createDocumentFragment();
    const re = /[A-Za-z][A-Za-z'\u2019-]*[A-Za-z]|[A-Za-z]/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      const w = LC.norm(m[0]);
      const t = linkable(w);
      if (!t) continue;
      if (m.index > last) frag.append(text.slice(last, m.index));
      frag.append(h('a', { class: 'w', 'data-w': t, role: 'link', tabindex: '0', text: m[0] }));
      last = m.index + m[0].length;
    }
    if (last < text.length) frag.append(text.slice(last));
    return frag;
  }

  // ---------------------------------------------------------------- popover menu
  function openMenu(anchor, items) {
    const m = $('#menu');
    m.innerHTML = '';
    items.forEach(it => {
      if (it === '-') return m.append(h('hr'));
      m.append(h('button', { type: 'button', role: 'menuitem', text: it.label, onclick: () => { closeMenu(); it.run(); } }));
    });
    const r = anchor.getBoundingClientRect();
    m.hidden = false;
    m.style.left = Math.min(r.left, window.innerWidth - m.offsetWidth - 8) + 'px';
    m.style.top = Math.min(r.bottom + 2, window.innerHeight - m.offsetHeight - 8) + 'px';
    const first = $('button', m); if (first) first.focus();
  }
  function closeMenu() { $('#menu').hidden = true; }
  document.addEventListener('mousedown', e => { if (!e.target.closest('#menu') && !e.target.closest('[data-menu]')) closeMenu(); });

  // ---------------------------------------------------------------- history (browser history is the back/forward stack)
  function navTo(state, replace) {
    const hash = state.w ? '#/w/' + encodeURIComponent(state.w) : '#/';
    if (replace) history.replaceState(Object.assign({ i: S.depth }, state), '', hash);
    else { S.depth = (history.state && history.state.i != null ? history.state.i : 0) + 1; history.pushState(Object.assign({ i: S.depth }, state), '', hash); }
    S.maxDepth = Math.max(S.maxDepth, S.depth);
    syncRibbon();
  }
  window.addEventListener('popstate', e => {
    const st = e.state || {};
    S.depth = st.i || 0;
    if (st.w) lookup(st.w, { nav: false }); else showStart(false);
    syncRibbon();
  });

  // ---------------------------------------------------------------- lookup
  let lookupSeq = 0, busyN = 0;
  async function lookup(raw, opt) {
    busyN++; document.body.classList.add('busy');
    try { return await lookup0(raw, opt); } finally { if (--busyN === 0) document.body.classList.remove('busy'); }
  }
  // Spellings of the same term (a-blast / a blast, a-and-r / a&r). Only forms that exist in the library are returned (a closed form such as ablast can be a different word, so it is not treated as a variant).
  function variantsOf(w) {
    const toks = w.replace(/&/g, ' and ').split(/[\s-]+/).filter(Boolean);
    if (toks.length < 2) return [];
    const forms = [toks.join(' '), toks.join('-')];
    if (toks.includes('and')) {
      const amp = toks.map(t => t === 'and' ? '&' : t);
      forms.push(amp.join(' '), amp.join(' ').replace(/ & /g, '&'));
    }
    return forms.filter((v, i) => v !== w && forms.indexOf(v) === i && (LC.has(v) || S.user[v]));
  }  const isDefined = w => !!(LC.flagsOf(w) & DEF_MASK) || hasUser(w);
  async function lookup0(raw, opt) {
    opt = opt || {};
    const q0 = LC.norm(raw);
    if (!q0) return;
    if (/[*?]/.test(q0)) { S.find = Object.assign(S.find, { mode: 'pattern', q: q0 }); showFind(true); return; }
    const seq = ++lookupSeq;
    const cands = [q0];
    const sp = LC.stripPunct(q0);
    if (sp && sp !== q0) cands.push(sp);
    let word = cands.find(c => LC.has(c) || S.user[c]), note = null;
    if (!word) {
      for (const c of cands) { const st = LC.stemOf(c); if (st) { word = st; note = { kind: 'stem', from: c, to: st }; break; } }
    }
    if (!word) {
      for (const c of cands) { const v = variantsOf(c).find(isDefined) || variantsOf(c)[0]; if (v) { word = v; note = { kind: 'variant', from: c, to: v }; break; } }
    }
    if (!word) { showMissing(sp || q0, opt); return; }
    if (LC.flagsOf(word) === LC.F.V && !note) {
      const st = LC.stemOf(word);
      if (st && st !== word) { note = { kind: 'stem', from: word, to: st }; word = st; }
      else { const v = variantsOf(word).find(isDefined); if (v) { note = { kind: 'variant', from: word, to: v }; word = v; } }
    }
    let e;
    try { e = await LC.entry(word); } catch (err) { showError(err); return; }
    if (seq !== lookupSeq) return;
    if (!e && S.user[word]) e = { word };
    if (!e) { showMissing(word, opt); return; }
    if (S.user[word]) e = Object.assign({}, e, { u: [S.user[word]] });
    S.word = word; S.entry = e; S.view = 'entry';
    S.recent = [word].concat(S.recent.filter(x => x !== word)).slice(0, 100); store.set('recent', S.recent);
    if (opt.nav !== false) navTo({ w: word }, opt.replace);
    document.title = (e.h || word) + ' – LibraryCraft';
    renderEntry(e, note);
    renderThesaurus(e);
    renderLeft();
    $('#q').value = e.h || word;
    $('#desk').scrollTop = 0;
    $('#live').textContent = 'Showing ' + word;
    syncRibbon();
    updateStatus();
  }
  function showMissing(q, opt) {
    S.word = null; S.entry = null; S.view = 'missing';
    const sug = LC.suggest(q, 14);
    const near = LC.nearby(q, 4, 6).words;
    setView(h('article', { class: 'page paper' },
      h('h1', { text: q }),
      h('p', { class: 'note' }, h('b', { text: 'No entry found. ' }), 'Check the spelling, or try a different form of the word.'),
      sug.length ? h('div', null, h('h2', { text: 'Did you mean' }), chips(sug)) : null,
      h('div', null, h('h2', { text: 'Nearby in the alphabet' }), chips(near)),
      h('p', { class: 'empty', text: 'Tip: use ? for one unknown letter and * for any letters, for example c?t or sere*.' })));
    document.title = 'LibraryCraft';
    $('#rightBody').replaceChildren(h('p', { class: 'empty', text: 'Nothing to show.' }));
    renderLeft(); syncRibbon(); updateStatus();
  }
  function showError(err) {
    setView(h('article', { class: 'page paper' }, h('h1', { text: 'Could not load that entry' }), h('p', { class: 'note', text: String(err && err.message || err) }),
      h('p', { text: 'The dictionary data files may be missing or still copying. Run build/build_data.py, or check the Data tab.' })));
  }
  function chips(words, cur) {
    return h('div', { class: 'chips' }, words.map(w => {
      const live = LC.has(w) || (w.indexOf(' ') < 0 && LC.stemOf(w));
      return live ? h('button', { class: 'chip' + (w === cur ? ' cur' : ''), type: 'button', 'data-w': w, text: w })
        : h('span', { class: 'chip off', title: 'No dictionary entry', text: w });
    }));
  }  function setView(node) { setSub(null); $('#view').replaceChildren(node); }

  // ---------------------------------------------------------------- entry page
  function splitSenses(text) {
    const parts = text.split(/\s+(?=\d{1,2}\.\s+[A-Z(\["'\u201c])/);
    if (parts.length > 1 && /^1\.\s/.test(parts[0])) return parts.map(p => p.replace(/^\d{1,2}\.\s+/, ''));
    return [text];
  }
  function splitOx(text) {
    const m = text.match(/^((?:(?:[\u2014-]\s*)?(?:n|v|adj|adv|prep|pron|conj|int|abbr|pl|sing|comb|aux v)\.\s*(?:\([^)]*\)\s*)?)+)(.*)$/i);
    const pos = m ? m[1].trim() : '', rest = m ? m[2] : text;
    const parts = rest.split(/\s+(?=\d\s+[a-zA-Z(])/);
    if (parts.length > 1 && /^\d\s/.test(parts[0])) return { pos, senses: parts.map(p => p.replace(/^\d\s+/, '')) };
    return { pos, senses: [rest] };
  }
  const sentence = s => s ? cap(s.trim()) : s;

  function glanceLines(e) {
    const out = [];
    if (e.t) {
      const seen = new Set();
      e.t.forEach(s => { if (!seen.has(s[0]) && s[2][0] && out.length < 4) { seen.add(s[0]); out.push([POS[s[0]], s[2][0]]); } });
    }
    if (!out.length && e.o && e.o[0]) { const o = splitOx(e.o[0][0]); out.push([o.pos, o.senses[0]]); }
    if (!out.length && e.w && e.w[0]) out.push([WTYPE[e.w[0][0]] || e.w[0][0], splitSenses(e.w[0][1])[0].slice(0, 240)]);
    if (e.x) e.x.forEach(grp => grp[1].forEach(g => { const m = /^\((?:[^)]*[,\s])?(slang|informal|colloquial|internet slang)(?:[,\s][^)]*)?\)\s*(.+)$/i.exec(g); if (m && out.length < 6 && !out.some(o => o[0] === 'slang')) out.push(['slang', m[2]]); }));
    if (!out.length && e.u && e.u[0] && e.u[0].def) out.push([e.u[0].pos || '', e.u[0].def]);
    if (!out.length && e.g && e.g[0]) out.push(['', e.g[0]]);
    if (!out.length && e.x && e.x[0]) out.push([XPOS[e.x[0][0]] || '', e.x[0][1][0]]);
    return out;
  }

  function section(key, count, body) {
    const empty = count === 0;
    let closed = empty ? true : !!S.closed[key];
    const sec = h('section', { class: 'src' + (closed ? ' closed' : '') + (empty ? ' none' : ''), 'data-k': key });
    const head = h('header', { role: 'button', tabindex: '0', 'aria-expanded': String(!closed) },
      h('i', { class: 'dot d-' + key }), h('h2', { text: SRC[key].name }), h('small', { text: empty ? 'no entry' : count + (count === 1 ? ' entry' : ' entries') + ' · ' + SRC[key].blurb }), h('span', { class: 'chev', text: '▾' }));
    const toggle = () => { closed = !closed; if (!empty) S.closed[key] = closed; sec.classList.toggle('closed', closed); head.setAttribute('aria-expanded', String(!closed)); };
    head.addEventListener('click', toggle);
    head.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); } });
    sec.append(head, h('div', { class: 'body' }, body));
    return sec;
  }
  // Pronunciation card: respelling with the main stress in capitals, IPA, spelling, syllables and stress.
  function pronCard(e) {
    const [ipa, resp, hyph, uk] = e.p;
    const syl = resp.split('-');
    const at = syl.findIndex(x => /[A-Z]/.test(x));
    const nth = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
    const row = (label, ...kids) => h('p', null, h('span', { class: 'pos', text: label + ' ' }), ...kids);
    const card = h('div', { class: 'pron' }, h('h3', { text: 'Pronunciation' }));
    card.append(row('Say it', h('b', { class: 'resp', text: resp }), '  ', h('span', { class: 'ipa', text: '/' + ipa + '/' }), '  ',
      h('button', { class: 'chip', type: 'button', text: '\u25b6 Hear it', title: 'Say it aloud with your device voice', onclick: () => ACT.speak(null) })));
    if (!/\s/.test(e.word)) card.append(row('Spelling', e.word.split('').join('-')));
    card.append(row('Syllables', (hyph || syl.join('-')) + ' (' + syl.length + ')'));
    card.append(row('Stress', syl.length === 1 ? 'one syllable' : at >= 0 ? 'on the ' + (nth[at] || (at + 1) + 'th') + ' syllable (' + syl[at] + ')' : 'no strong stress'));
    if (uk) card.append(row('UK English', h('span', { class: 'ipa', text: uk })));
    return card;
  }

  // Roget concept numbers: click one to open it in Reference > Roget concepts. Names fill in once the Reference data has loaded.
  function openConcept(num) { S.ref.cat = 'roget'; S.ref.letter = ''; S.ref.group = -1; S.ref.q = num + ' '; S.ref.sel = null; setTab('reference'); openRef(); }
  function conceptLine(nums, page) {
    const line = h('div', { class: 'etym' }, 'Concepts: ');
    const panel = h('div', { class: 'cpanel' });
    let openNum = null;
    const show = num => {
      if (openNum === num) { openNum = null; panel.replaceChildren(); return; }
      openNum = num;
      loadRef().then(() => {
        const r = (REF.chat.roget || []).find(x => x.length && x[0].startsWith(num + ' '));
        if (!r) { panel.replaceChildren(h('p', { class: 'empty', text: 'Concept ' + num + ' was not found.' })); return; }
        const words = r[1].split(', ').filter(Boolean);
        panel.replaceChildren(h('p', { class: 'note' }, 'Roget concept ' + r[0] + ' \u2014 ' + words.length + ' related words. ', h('button', { class: 'chip', type: 'button', text: 'Open in Reference', onclick: () => openConcept(num) })), chips(words, S.word));
      }).catch(() => panel.replaceChildren(h('p', { class: 'empty', text: 'The Reference data could not be loaded.' })));
    };
    const btns = nums.map(num => { const b = h('button', { class: 'chip', type: 'button', text: String(num), title: 'Show the words filed under concept ' + num, onclick: () => show(num) }); line.append(b, ' '); return [num, b]; });
    if (page) line.append(h('span', { class: 'note', text: ' \u00b7 book page ' + page }));
    loadRef().then(() => { const rows = REF.chat.roget || []; btns.forEach(([num, b]) => { const r = rows.find(x => x[0].startsWith(num + ' ')); if (r) { b.textContent = r[0]; } }); }).catch(() => { /* names unavailable */ });
    return h('div', null, line, panel);
  }
  const emptySection = k => section(k, 0, h('p', { class: 'empty', text: 'This source has no entry for the word.' }));
  const slangPlaceholder = () => section('s', 0, h('p', { class: 'empty', text: 'Checking the Reference lists and Urban Dictionary\u2026' }));
  function defBlock(pos, num, text, extra) {
    return h('p', { class: 'def' }, num ? h('span', { class: 'n', text: num + '.' }) : null, pos ? h('span', { class: 'pos', text: pos + ' ' }) : null, linkify(text), extra);
  }

  function translatePanel(word) {
    const out = h('div', { class: 'note' });
    const langs = LC.translate.LANGS.filter(l => l.code !== 'en');
    const lang = h('select', { 'aria-label': 'Translate to' }, [h('option', { value: '', text: 'All available languages' })].concat(langs.map(l => h('option', { value: l.code, text: l.name }))));
    lang.value = S.set.tlang || '';
    async function go() {
      S.set.tlang = lang.value; saveSet();
      out.textContent = 'Looking up\u2026';
      const codes = lang.value ? [lang.value] : langs.map(l => l.code);
      await Promise.all(codes.map(c => LC.translate.loadPack(c)));
      const rows = codes.map(c => [LC.translate.byCode(c).name, LC.translate.word(word, c)]).filter(r => r[1]);
      out.textContent = '';
      if (rows.length) rows.forEach(([n, w]) => out.append(h('div', null, h('b', { text: n + ': ' }), w.join(', '))));
      else out.append('No offline translation for \u201c' + word + '\u201d' + (lang.value ? ' in that language' : '') + '. ');
      if (lang.value && !rows.length && LC.translate.aiReady()) {
        const msg = h('div', { text: 'Translating with the language model (the first time it downloads, which can take a while)\u2026' }); out.append(msg);
        try {
          const r = await LC.translate.run(word, { to: lang.value, useAI: true, onProgress: m => { msg.textContent = m; } });
          msg.textContent = (r.provider === 'ai' || r.provider === 'online') ? '\u2192 ' + r.text : 'The language model could not run (' + (r.notes[0] || 'unknown reason') + ').';
        } catch (err) { msg.textContent = 'Translation failed: ' + (err.message || err); }
      } else if (!rows.length) out.append(lang.value ? 'Turn the translation engine on in the Convert tab.' : 'Pick a language to translate it with the language model.');
    }
    return h('details', { class: 'glance' }, h('summary', { text: 'Translate this word' }), h('div', { class: 'row' }, lang, ' ', h('button', { class: 'chip', type: 'button', text: 'Translate', onclick: go })), out);
  }

  function renderEntry(e, note) {
    const word = e.word, S_ = S.set.src;
    const page = h('article', { class: 'page paper' + (S.set.ety ? '' : ' hide-ety') + (S.set.ex ? '' : ' hide-ex') + (S.set.gl ? '' : ' hide-gl') });
    page.style.fontFamily = S.set.font === 'sans' ? '"Segoe UI",system-ui,sans-serif' : 'Georgia,"Times New Roman",serif';
    page.append(h('h1', { text: e.h || word }));
    const sub = h('div', { class: 'sub' });
    const l = e.l || {};
    Object.keys(LIST_LABEL).forEach(k => { if (l[k] != null) sub.append(h('span', { class: 'badge' + (k === 'ox3' || k === 'ox5' ? ' lv' : ''), title: LIST_TIP[k], text: LIST_LABEL[k](l[k]) })); });
    const nsrc = SRC_ORDER.filter(k => e[k] && e[k].length).length;
    sub.append(h('span', { class: 'badge', text: nsrc + (nsrc === 1 ? ' source' : ' sources') }));
    page.append(sub);
    if (e.p) page.append(pronCard(e));
    if (!nsrc) page.append(relatedPanel(word));
    if (!nsrc || S.editing === word) page.append(userEditor(word, !nsrc));
    if (note && note.kind === 'stem') page.append(h('p', { class: 'note' }, 'Showing ', h('b', { text: note.to }), ' because ', h('b', { text: note.from }), ' is a form of it.'));
    if (note && note.kind === 'variant') page.append(h('p', { class: 'note' }, 'Showing ', h('b', { text: note.to }), ', another way of writing ', h('b', { text: note.from }), '.'));
    const alt = variantsOf(word).filter(v => v !== (note && note.from));
    if (alt.length) page.append(h('div', { class: 'note' }, 'Also written: ', chips(alt)));
    const gl = glanceLines(e);
    if (gl.length) {
      const box = h('div', { class: 'glance' }, h('h3', { text: 'At a glance' }));
      gl.forEach(([pos, t]) => box.append(h('p', null, pos ? h('span', { class: 'pos', text: pos + ' ' }) : null, linkify(sentence(t)))));
      page.append(box);
    }
    page.append(translatePanel(word));
    let shown = 0;
    SRC_ORDER.forEach(k => {
      if (!S_[k]) return;
      if (k === 's') { page.append(slangPlaceholder()); return; }
      if (k === 'e') { if (OED === false) return; page.append(section('e', 1, h('p', { class: 'empty', text: 'Checking the OED\u2026' }))); return; }
      if (!e[k] || !e[k].length) { page.append(emptySection(k)); return; }
      shown++;
      let body;
      if (k === 'o') {
        body = e.o.map(([text, etym]) => {
          const o = splitOx(text);
          const wrap = h('div', null);
          o.senses.forEach((s, i) => wrap.append(defBlock(i === 0 ? o.pos : '', o.senses.length > 1 ? i + 1 : '', sentence(s))));
          if (etym) wrap.append(h('div', { class: 'etym', text: 'Origin: ' + etym }));
          return wrap;
        });
      } else if (k === 't') {
        const groups = {};
        e.t.forEach(s => { (groups[s[0]] = groups[s[0]] || []).push(s); });
        body = Object.keys(groups).map(p => {
          const wrap = h('div', null, h('p', { class: 'pos', text: POS[p] }));
          groups[p].forEach((s, i) => {
            const d = s[2], ex = d.filter(x => /^["\u201c]/.test(x)), g = d.filter(x => !/^["\u201c]/.test(x));
            wrap.append(h('p', { class: 'def' }, h('span', { class: 'n', text: (i + 1) + '.' }), linkify(sentence(g.join('; '))), ex.map(x => h('span', { class: 'ex' }, linkify(x)))));
          });
          return wrap;
        });
      } else if (k === 'w') {
        body = e.w.map(([type, text]) => {
          const senses = splitSenses(text);
          const wrap = h('div', null);
          senses.forEach((s, i) => wrap.append(defBlock(i === 0 ? (WTYPE[type] || type) : '', senses.length > 1 ? i + 1 : '', s)));
          return wrap;
        });
      } else if (k === 'u') {
        body = e.u.map(r => {
          const wrap = h('div', null);
          if (r.pos) wrap.append(h('p', { class: 'pos', text: r.pos }));
          if (r.def) wrap.append(defBlock('', '', r.def));
          if (r.ex) wrap.append(h('p', { class: 'def' }, h('span', { class: 'ex' }, r.ex)));
          if (r.syn && r.syn.length) wrap.append(h('div', { class: 'etym' }, 'Synonyms: ', chips(r.syn)));
          if (r.ant && r.ant.length) wrap.append(h('div', { class: 'etym' }, 'Antonyms: ', chips(r.ant)));
          if (r.note) wrap.append(h('div', { class: 'etym', text: 'Note: ' + r.note }));
          wrap.append(h('div', { class: 'count' }, h('button', { class: 'chip', type: 'button', text: 'Edit', onclick: () => { S.editing = word; renderEntry(S.entry); } }), ' ',
            h('button', { class: 'chip', type: 'button', text: 'Delete', onclick: () => { if (confirm('Delete your details for \u201c' + word + '\u201d?')) { delete S.user[word]; saveUser(); dropRecord(word); lookup(word, { nav: false }); } } })));
          return wrap;
        });
      } else if (k === 'r') {
        body = e.r.map(([pos, syn, ant, gloss, concepts, slang, page]) => {
          const wrap = h('div', null, h('p', { class: 'pos', text: (XPOS[pos] || pos) + (gloss ? ' \u2014 ' + gloss : '') }), chips(syn));
          if (slang && slang.length) wrap.append(h('div', { class: 'etym', text: 'Informal or slang: ' + slang.join(', ') }));
          if (ant && ant.length) wrap.append(h('div', { class: 'etym' }, 'Opposites: ', chips(ant)));
          if (concepts && concepts.length) wrap.append(conceptLine(concepts, page));
          return wrap;
        });
      } else if (k === 'm') {
        const all = e.m || [];
        const first = chips(all.slice(0, 120));
        const wrap = h('div', null, first);
        if (all.length > 120) wrap.append(h('div', { class: 'more' }, h('button', { type: 'button', text: 'Show all ' + all.length + ' related words', onclick: ev => { first.replaceWith(chips(all)); ev.currentTarget.remove(); } })));
        if (e.mr && e.mr.length) wrap.append(h('div', { class: 'etym' }, 'Listed under: ', chips(e.mr)));
        body = [wrap];
      } else if (k === 'x') {
        body = e.x.map(([pos, gl, syn, ant, ipa, et]) => {
          const wrap = h('div', null, h('p', { class: 'pos', text: (XPOS[pos] || pos) + (ipa ? '  ' + ipa : '') }));
          gl.forEach((t, i) => wrap.append(defBlock('', gl.length > 1 ? i + 1 : '', t)));
          if (syn && syn.length) wrap.append(h('div', { class: 'etym' }, 'Synonyms: ', chips(syn)));
          if (ant && ant.length) wrap.append(h('div', { class: 'etym' }, 'Antonyms: ', chips(ant)));
          if (et && S.set.ety) wrap.append(h('div', { class: 'etym', text: 'Origin: ' + et }));
          return wrap;
        });
      } else {
        body = e.g.map((t, i) => defBlock('', e.g.length > 1 ? i + 1 : '', t));
      }
      page.append(section(k, e[k].length, body));
    });
    if (!shown && !nsrc) {
      const forms = LC.baseForms(word).filter(b => b !== word && LC.has(b) && LC.flagsOf(b) !== LC.F.V);
      page.append(h('p', { class: 'note' }, h('b', { text: 'Valid word, no definition yet. ' }), 'This spelling is in the library\u2019s word list, but none of the dictionary sources define it.'));
      if (forms.length) page.append(h('div', null, h('h2', { text: 'Possibly a form of' }), chips(forms)));
    } else if (!shown) page.append(h('p', { class: 'note', text: 'All sources are switched off for this word. Turn some back on from the Sources group on the Home tab.' }));
    setView(page);
    S.view = 'entry';
    attachSlang(page, word);
    attachOed(page, word);
  }

  // Slang and modern usage: matching entries from the Reference lists and the best Urban Dictionary definition
  async function attachSlang(page, word) {
    try { await loadRef(); } catch (e) { return; }
    const rows = [];
    ['slang', 'chat', 'social', 'gaming', 'email'].forEach(cat => (REF.chat[cat] || []).forEach(([t, m]) => { if (t.toLowerCase() === word) rows.push([REF_CATS.find(c => c[0] === cat)[1], m]); }));
    REF.tech.forEach(([t, m]) => { if (t.toLowerCase() === word) rows.push(['Computing & AI', m]); });
    let urban = null;
    const b = bucketOf(word);
    if (REF.urbanCounts && REF.urbanCounts[b]) {
      try { if (!URBAN[b]) await loadUrban(b); urban = (URBAN[b] || []).find(r => r[0].toLowerCase() === word); } catch (e) { /* shard missing: skip */ }
    }
    const ph = page.querySelector('section[data-k="s"]');
    if (S.word !== word || S.view !== 'entry' || !page.isConnected || !ph) return;
    if (!rows.length && !urban) { ph.querySelector('.body').replaceChildren(h('p', { class: 'empty', text: 'No slang, chat or computing entry found for this word.' })); return; }
    const body = rows.map(([c, m]) => h('p', { class: 'def' }, h('span', { class: 'n', text: c + ':' }), ' ' + m));
    if (urban) urban.slice(1).forEach((d, i) => body.push(h('p', { class: 'def' }, h('span', { class: 'n', text: 'Urban Dictionary' + (urban.length > 2 ? ' ' + (i + 1) : '') + ':' }), ' ' + d, i === urban.length - 2 ? h('span', { class: 'ex', text: 'User-written: may be crude or inaccurate.' }) : null)));
    ph.replaceWith(section('s', rows.length + (urban ? urban.length - 1 : 0), body));
  }

  // ---------------------------------------------------------------- Oxford English Dictionary (1989) as scanned: loaded from data/oed on demand
  let OED = null;                   // null = not tried, false = not installed, {words:Set, splits:Set}
  const OEDS = {};
  LC.oedIndex = o => { OED = { words: new Set(o.words), splits: new Set(o.splits) }; };
  LC.oedShard = (k, d) => { OEDS[k] = d; };
  const oedKey = (w, n) => Array.from(w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()).map(c => /[a-z]/.test(c) ? c : '_').join('').slice(0, n).padEnd(n, '_');
  const loadScriptOnce = src => new Promise((res, rej) => { const sc = document.createElement('script'); sc.charset = 'utf-8'; sc.src = src + '?v=' + (window.LC_V || '1'); sc.onload = () => res(); sc.onerror = () => rej(new Error('missing')); document.head.append(sc); });
  async function oedEntry(word) {
    if (OED === null) { try { await loadScriptOnce('data/oed/index.js'); } catch (e) { OED = false; } }
    if (!OED || !OED.words.has(word)) return OED ? '' : null;
    let k = oedKey(word, 3); if (OED.splits.has(k)) k = oedKey(word, 4);
    if (!OEDS[k]) await loadScriptOnce('data/oed/' + k + '.js');
    return (OEDS[k] || {})[word] || '';
  }
  async function attachOed(page, word) {
    const ph = page.querySelector('section[data-k="e"]'); if (!ph) return;
    let text;
    try { text = await oedEntry(word); } catch (e) { text = ''; }
    if (S.word !== word || S.view !== 'entry' || !page.isConnected) return;
    const cur = page.querySelector('section[data-k="e"]'); if (!cur) return;
    if (text === null) { cur.remove(); return; }
    if (!text) { cur.replaceWith(emptySection('e')); return; }
    const paras = text.split('\n');
    const body = h('div', { class: 'oed' }, paras.map((t, i) => h('p', { class: /^(?:[t\u2020]')?[A-Za-z\u00c0-\u024f'\-]+(?: [a-z\-]+)? [(\[,.]/.test(t) && (i === 0 || /\)|\[/.test(t.slice(0, 120))) ? 'oedh' : '', text: t })));
    body.append(h('p', { class: 'note', text: 'Scanned text of the 1989 printing, so some characters (especially pronunciation symbols) may be misread.' }));
    cur.replaceWith(section('e', paras.length, body));
  }

  // ---------------------------------------------------------------- thesaurus pane
  // Related words from the Moby thesaurus: common words first, then the rest alphabetically.
  function mobyTerms(e) {
    const l = e.m || [];
    const rank = w => (LC.flagsOf(w) & (LC.F.O | LC.F.T | LC.F.L)) ? 0 : (LC.has(w) ? 1 : 2);
    return l.map((w, i) => [rank(w), i, w]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
  }
  function synonymsOf(e) {
    const out = [];
    const add = x => { if (x && x !== e.word && !out.includes(x)) out.push(x); };
    if (S.set.tsrc.t) (e.t || []).forEach(s => s[1].forEach(add));
    if (S.set.tsrc.r) (e.r || []).forEach(s => s[1].forEach(add));
    if (S.set.tsrc.x) (e.x || []).forEach(s => (s[2] || []).forEach(add));
    (e.u || []).forEach(r => (r.syn || []).forEach(add));
    if (S.set.tsrc.m) mobyTerms(e).forEach(add);
    return out;
  }
  function renderThesaurus(e) {
    const box = $('#rightBody'), ts = S.set.tsrc;
    $('#rightTitle').textContent = 'Thesaurus: ' + (e.h || e.word);
    const body = h('div', { class: S.set.gl ? '' : 'hide-gl' });
    let senses = (e.t || []).map(s => ({ pos: s[0], syn: s[1].filter(x => x !== e.word && LC.norm(x) !== e.word), gloss: s[2].filter(x => !/^["\u201c]/.test(x)).join('; ') }));
    senses = senses.filter(s => s.syn.length && (S.set.posf === 'all' || s.pos === S.set.posf));
    const moby = ts.m ? mobyTerms(e) : [];
    const rev = ts.m && e.mr ? e.mr : [];
    if (S.set.flat) {
      const all = synonymsOf(e);
      if (all.length) body.append(h('div', { class: 'lh' }, h('span', { text: all.length + ' related words' }), h('span', { class: 'grow' }), h('button', { type: 'button', text: 'Copy all', onclick: () => copyText(all.join(', '), 'Words copied') })), chips(all));
    } else {
      if (ts.t && senses.length) {
        body.append(h('div', { class: 'lh' }, h('i', { class: 'dots' }, h('i', { class: 'd-t' })), 'By meaning (WordNet)'));
        senses.forEach((s, i) => body.append(h('div', { class: 'sense' },
          h('header', null, h('span', { class: 'pos', text: POS[s.pos] }), h('span', { class: 'n', text: 'meaning ' + (i + 1) }),
            h('button', { class: 'cp', type: 'button', text: 'Copy', onclick: () => copyText(s.syn.join(', '), 'Synonyms copied') })),
          h('div', { class: 'gl', text: sentence(s.gloss) }), chips(s.syn))));
      }
      (e.u || []).forEach(r => { if (r.syn && r.syn.length) body.append(h('div', { class: 'lh' }, h('i', { class: 'dots' }, h('i', { class: 'd-u' })), 'My additions'), chips(r.syn)); });
      if (ts.r) {
        const rs = (e.r || []).filter(s => s[1].length && (S.set.posf === 'all' || s[0] === S.set.posf));
        if (rs.length) {
          body.append(h('div', { class: 'lh' }, h('i', { class: 'dots' }, h('i', { class: 'd-r' })), 'Roget\u2019s 21st Century Thesaurus'));
          rs.forEach((s, i) => body.append(h('div', { class: 'sense' },
            h('header', null, h('span', { class: 'pos', text: POS[s[0]] }), h('span', { class: 'n', text: s[3] || ('group ' + (i + 1)) }),
              h('button', { class: 'cp', type: 'button', text: 'Copy', onclick: () => copyText(s[1].join(', '), 'Synonyms copied') })), chips(s[1]))));
        }
      }
      if (moby.length) {
        const LIM = 60, wrap = h('div', null), first = chips(moby.slice(0, LIM));
        wrap.append(first);
        if (moby.length > LIM) {
          const more = h('div', { class: 'more' }, h('button', { type: 'button', text: 'Show all ' + moby.length + ' related words', onclick: () => { first.replaceWith(chips(moby)); more.remove(); } }));
          wrap.append(more);
        }
        body.append(h('div', { class: 'lh' }, h('i', { class: 'dots' }, h('i', { class: 'd-m' })), h('span', { text: 'More related words (Moby)' }), h('span', { class: 'grow' }),
          h('button', { type: 'button', text: 'Copy', onclick: () => copyText(moby.join(', '), moby.length + ' words copied') })), wrap);
      }
      if (rev.length) body.append(h('div', { class: 'lh' }, h('i', { class: 'dots' }, h('i', { class: 'd-m' })), 'Listed under'), chips(rev));
    }
    const ant = [];
    if (ts.x) (e.x || []).forEach(s => (s[3] || []).forEach(a => { if (a !== e.word && !ant.includes(a)) ant.push(a); }));
    (e.u || []).forEach(r => (r.ant || []).forEach(a => { if (a !== e.word && !ant.includes(a)) ant.push(a); }));
    (e.t || []).forEach(s => { if (s[3] && (S.set.posf === 'all' || s[0] === S.set.posf)) s[3].forEach(x => { if (x !== e.word && !ant.includes(x)) ant.push(x); }); });
    (e.r || []).forEach(s => { if (ts.r && s[2] && (S.set.posf === 'all' || s[0] === S.set.posf)) s[2].forEach(x => { if (x !== e.word && !ant.includes(x)) ant.push(x); }); });
    if (ant.length) body.append(h('div', { class: 'lh' }, h('i', { class: 'dots' }, h('i', { class: 'd-t' })), h('span', { text: 'Opposites (antonyms)' }), h('span', { class: 'grow' }),
      h('button', { type: 'button', text: 'Copy', onclick: () => copyText(ant.join(', '), 'Antonyms copied') })), chips(ant));
    if (!body.children.length) body.append(h('p', { class: 'empty', text: (e.t && S.set.posf !== 'all') ? 'No synonyms for this part of speech.' : 'No synonyms found for this word. Try a related form of it.' }));
    body.append(h('p', { class: 'empty', text: 'Click a word to look it up. Dashed words have no dictionary entry. ' }));
    box.replaceChildren(body);
  }
  // ---------------------------------------------------------------- left pane
  function dots(f) {
    const d = h('span', { class: 'dots' });
    [['w', 1], ['o', 2], ['t', 4], ['g', 8], ['l', 16], ['m', 32], ['x', 256]].forEach(([k, b]) => { if (f & b) d.append(h('i', { class: 'd-' + k })); });
    return d;
  }
  function wordList(words, cur) {
    return h('ul', { class: 'wl' }, words.map(w => h('li', { class: w === cur ? 'cur' : '', 'data-w': w, tabindex: '0', role: 'link' }, h('span', { text: w }), dots(LC.flagsOf(w)))));
  }
  function renderLeft() {
    const body = $('#leftBody'), seg = S.set.seg;
    $$('#leftSeg button').forEach(b => { b.classList.toggle('on', b.dataset.l === seg); b.setAttribute('aria-selected', b.dataset.l === seg); });
    if (seg === 'near') {
      const n = LC.nearby(S.word || 'a', 12, 14);
      body.replaceChildren(h('div', { class: 'lh' }, 'Alphabetical neighbours'), wordList(n.words, S.word));
      const cur = $('li.cur', body); if (cur) cur.scrollIntoView({ block: 'center' });
    } else if (seg === 'recent') {
      body.replaceChildren(h('div', { class: 'lh' }, h('span', { text: 'Recent' }), h('span', { class: 'grow' }), S.recent.length ? h('button', { type: 'button', text: 'Clear', onclick: () => { S.recent = []; store.set('recent', []); renderLeft(); } }) : null),
        S.recent.length ? wordList(S.recent, S.word) : h('p', { class: 'empty', text: 'Words you look up appear here.' }));
    } else {
      const kids = [h('div', { class: 'lh' }, h('span', { text: 'My lists' }), h('span', { class: 'grow' }), h('button', { type: 'button', text: '+ New', onclick: () => ACT.newList() }))];
      Object.keys(S.lists).forEach(name => {
        const ws = S.lists[name];
        kids.push(h('div', { class: 'lh' }, h('span', { text: name + ' (' + ws.length + ')' }), h('span', { class: 'grow' }),
          h('button', { type: 'button', 'data-menu': '1', text: '⋯', title: 'List options', onclick: ev => listMenu(ev.currentTarget, name) })));
        kids.push(ws.length ? wordList(ws.slice(0, 300), S.word) : h('p', { class: 'empty', text: name === 'Saved' ? 'Press ☆ Save to keep words here.' : 'Empty list.' }));
      });
      body.replaceChildren(...kids);
    }
  }
  function listMenu(anchor, name) {
    const items = [
      { label: 'Open as page', run: () => showMyList(name) },
      { label: 'Export as text', run: () => download(name + '.txt', S.lists[name].join('\n') + '\n') },
      { label: 'Export as JSON', run: () => download(name + '.json', JSON.stringify({ name, words: S.lists[name] }, null, 1), 'application/json') }
    ];
    if (name !== 'Saved') items.push('-', { label: 'Rename…', run: () => { const n = (prompt('Rename list', name) || '').trim(); if (n && !S.lists[n]) { S.lists[n] = S.lists[name]; delete S.lists[name]; saveLists(); renderLeft(); } } },
      { label: 'Delete list', run: () => { if (confirm('Delete the list "' + name + '"?')) { delete S.lists[name]; saveLists(); renderLeft(); syncRibbon(); } } });
    else items.push('-', { label: 'Clear saved words', run: () => { if (confirm('Remove all saved words?')) { S.lists.Saved = []; saveLists(); renderLeft(); syncRibbon(); } } });
    openMenu(anchor, items);
  }

  // ---------------------------------------------------------------- other pages
  const TAB_ALIAS = {
    dictionary: 'language', thesaurus: 'language', browse: 'language', find: 'language',
    fill: 'language', spell: 'language', speech: 'language', convert: 'language',
    lists: 'language', tools: 'language', study: 'language',
    basic: 'computers'
  };
  function normTab(t) { return TAB_ALIAS[t] || t || 'home'; }
  S.set.tab = normTab(S.set.tab);
  function setTab(t) { S.set.tab = normTab(t); saveSet(); buildRibbon(); }
  function showStart(push) {
    S.view = 'start'; S.word = null; S.entry = null;
    const wot = wordOfDay();
    const rnd = []; for (let i = 0; i < 8; i++) { const w = randomWord(); if (w && !rnd.includes(w)) rnd.push(w); }
    const st = LC.stats || {};
    setView(h('article', { class: 'page paper start' },
      h('h1', { text: 'Dictionary & Thesaurus' }),
      h('p', { text: 'Look words up in four sources at once, explore synonyms, and find words by pattern, letters or level. Everything runs offline.' }),
      h('div', { class: 'cards' },
        h('div', { class: 'card wotd' }, h('h3', { text: 'Word of the day' }), wot ? h('p', { class: 'big' }, h('a', { class: 'w', 'data-w': wot, tabindex: '0', text: wot })) : h('p', { text: '…' }), h('p', { class: 'empty', text: 'From the Oxford 5000 word list.' })),
        h('div', { class: 'card' }, h('h3', { text: 'Try these' }), chips(rnd)),
        h('div', { class: 'card' }, h('h3', { text: 'In the library' }),
          h('p', { text: fmtN(LC.count()) + ' headwords' }),
          h('p', { text: fmtN(st.webster || 0) + " Webster's 1913 definitions" }),
          h('p', { text: fmtN(st.oxford || 0) + ' Concise Oxford entries' }),
          h('p', { text: fmtN(st.wordnet || 0) + ' WordNet meanings' }),
          h('p', { text: fmtN(st.moby || 0) + ' Moby thesaurus roots (2.5M related words)' }),
          h('p', { text: fmtN(st.modern || 0) + ' modern & specialist terms' }))),
      h('h2', { text: 'Shortcuts' }),
      h('table', { class: 't' }, h('tbody', null,
        [['/ or Ctrl+K', 'Focus the search box'], ['Alt+← / Alt+→', 'Back / forward'], ['Ctrl+D', 'Save the word'], ['c?t*', 'Pattern: ? is one letter, * is any letters'], ['Click any underlined word', 'Look it up']].map(r => h('tr', null, h('th', { text: r[0] }), h('td', { text: r[1] })))))));
    document.title = 'LibraryCraft: Dictionary & Thesaurus';
    $('#rightTitle').textContent = 'Thesaurus';
    $('#rightBody').replaceChildren(h('p', { class: 'empty', text: 'Look up a word to see its synonyms here.' }));
    renderLeft(); syncRibbon(); updateStatus();
    if (push) navTo({}, false);
  }
  function showFind(run) {
    S.view = 'find';
    const f = S.find;
    const modes = [['pattern', 'Pattern'], ['starts', 'Starts with'], ['ends', 'Ends with'], ['contains', 'Contains'], ['anagram', 'Anagram'], ['letters', 'Words from letters']];
    const hints = { pattern: 'c?t*  (? = one letter, * = any letters)', starts: 'e.g. sere', ends: 'e.g. ology', contains: 'e.g. ough', anagram: 'e.g. listen', letters: 'letters you have, e.g. retsina' };
    const input = h('input', { id: 'fq', type: 'text', value: f.q, placeholder: hints[f.mode], autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Search text' });
    const minI = h('input', { type: 'number', min: '1', max: '40', value: f.min, id: 'fmin' }), maxI = h('input', { type: 'number', min: '1', max: '40', value: f.max, id: 'fmax' });
    const common = h('input', { type: 'checkbox', id: 'fcommon' }); common.checked = f.common;
    const list = h('select', { id: 'flist' }, h('option', { value: '', text: 'Any word' }),
      ['ox3', 'ox5', 'lm', 'opw', 'ops'].map(k => h('option', { value: k, text: LC.listNames[k] })));
    list.value = f.list;
    const out = h('div', { id: 'fout' });
    const go = () => {
      f.q = input.value.trim(); f.min = minI.value; f.max = maxI.value; f.common = common.checked; f.list = list.value;
      runFind(out);
    };
    const form = h('form', { class: 'form', onsubmit: ev => { ev.preventDefault(); go(); } },
      h('div', { class: 'modes', role: 'group', 'aria-label': 'Search type' }, modes.map(([k, label]) => h('button', { type: 'button', 'aria-pressed': String(f.mode === k), text: label, onclick: () => { f.q = input.value; f.mode = k; showFind(false); input.focus(); } }))),
      h('div', { class: 'row' }, h('label', null, 'Letters / pattern', input), h('label', null, 'Min length', minI), h('label', null, 'Max length', maxI), h('label', null, 'In list', list),
        h('label', { class: 'check' }, common, 'Everyday words (hide archaic rarities)'), h('button', { class: 'btn', type: 'submit', text: 'Find' })));
    setView(h('article', { class: 'page paper' }, h('h1', { text: 'Find words' }), h('p', { class: 'note', text: 'Crossword and word-game helper: search the whole library by pattern, letters or word list.' }), form, out));
    $('#rightTitle').textContent = 'Thesaurus';
    syncRibbon(); updateStatus();
    if (run && f.q) { input.value = f.q; go(); }
  }
  function runFind(out) {
    const f = S.find;
    const o = { min: +f.min || 0, max: +f.max || 0, list: f.list, sources: f.common ? (LC.F.O | LC.F.T | LC.F.L) : 0 };
    if (f.mode === 'pattern') o.pattern = f.q;
    else if (f.mode === 'starts') o.starts = f.q;
    else if (f.mode === 'ends') o.ends = f.q;
    else if (f.mode === 'contains') o.contains = f.q;
    else { o.anagram = f.q; o.subanagram = f.mode === 'letters'; }
    if (!f.q && !o.list && !o.min && !o.max) { out.replaceChildren(h('p', { class: 'empty', text: 'Type something to search for.' })); return; }
    const t0 = performance.now();
    const r = LC.find(o, 1500);
    const ms = Math.round(performance.now() - t0);
    out.replaceChildren(
      h('div', { class: 'count' }, r.total + (r.total === 1 ? ' word' : ' words') + (r.total > r.words.length ? ' (showing the first ' + r.words.length + ')' : '') + ' · ' + ms + ' ms',
        r.words.length ? [' · ', h('button', { class: 'chip', type: 'button', text: 'Copy', onclick: () => copyText(r.words.join('\n'), 'Results copied') }),
          ' ', h('button', { class: 'chip', type: 'button', 'data-menu': '1', text: 'Add all to list ▾', onclick: ev => addManyMenu(ev.currentTarget, r.words) })] : null),
      r.words.length ? h('div', { class: 'results' }, r.words.map(w => h('button', { class: 'chip', type: 'button', 'data-w': w }, w, dots(LC.flagsOf(w))))) : h('p', { class: 'empty', text: 'Nothing matches. Try fewer letters, or switch off "Everyday words".' }));
  }
  function addManyMenu(anchor, words) {
    const items = Object.keys(S.lists).map(n => ({ label: n, run: () => { const set = new Set(S.lists[n]); words.forEach(w => set.add(w)); S.lists[n] = Array.from(set); saveLists(); renderLeft(); toast(words.length + ' words added to ' + n); } }));
    items.push('-', { label: 'New list…', run: () => { const n = (prompt('Name for the new list') || '').trim(); if (n) { S.lists[n] = S.lists[n] || []; saveLists(); addManyMenu(anchor, words); } } });
    openMenu(anchor, items);
  }
  // ---------------------------------------------------------------- complete a record yourself
  const selectionText = () => (window.getSelection ? String(window.getSelection()) : '').replace(/\s+/g, ' ').trim();
  function userEditor(word, fresh, after) {
    const r = S.user[word] || {};
    const pos = h('select', { id: 'uPos', 'aria-label': 'Part of speech' }, ['', 'noun', 'verb', 'adjective', 'adverb', 'phrase', 'other'].map(p => h('option', { value: p, text: p || '(part of speech)' })));
    pos.value = r.pos || '';
    const def = h('textarea', { id: 'uDef', rows: '3', placeholder: 'Definition: what does it mean?', 'aria-label': 'Definition' }); def.value = r.def || '';
    const syn = h('input', { id: 'uSyn', type: 'text', placeholder: 'Synonyms, separated by commas', 'aria-label': 'Synonyms', value: (r.syn || []).join(', ') });
    const ant = h('input', { id: 'uAnt', type: 'text', placeholder: 'Antonyms, separated by commas', 'aria-label': 'Antonyms', value: (r.ant || []).join(', ') });
    const ex = h('input', { id: 'uEx', type: 'text', placeholder: 'Example sentence', 'aria-label': 'Example', value: r.ex || '' });
    const note = h('input', { id: 'uNote', type: 'text', placeholder: 'Note (origin, usage, where you met it)', 'aria-label': 'Note', value: r.note || '' });
    const list = s => s.split(',').map(x => LC.norm(x)).filter(Boolean);
    const spaced = word.indexOf('-') > 0 ? word.replace(/-/g, ' ') : '';
    const asPhrase = spaced && !LC.has(spaced) && !S.user[spaced] ? h('input', { type: 'checkbox', id: 'uPhrase' }) : null;
    const done = after || (w => lookup(w || word, { nav: false }));
    const save = () => {
      const rec = { pos: pos.value, def: def.value.trim(), syn: list(syn.value), ant: list(ant.value), ex: ex.value.trim(), note: note.value.trim(), t: Date.now() };
      if (!rec.def && !rec.syn.length && !rec.ant.length && !rec.note) { toast('Add a definition, synonyms or a note first'); return; }
      const target = asPhrase && asPhrase.checked ? spaced : word;
      S.user[target] = rec; saveUser(); pushRecords([target]); S.editing = null; toast('Saved to My additions'); done(target);
    };
    // Select text anywhere on the page, then send it into a field (mousedown is cancelled so the selection survives the click).
    const put = (label, field, mode) => h('button', { class: 'chip', type: 'button', text: '\u2190 ' + label, title: 'Copy the text you have selected on the page into ' + label.toLowerCase(),
      onmousedown: ev => ev.preventDefault(),
      onclick: () => {
        const t = selectionText(); if (!t) { toast('Select some text on the page first'); return; }
        field.value = mode === 'append' && field.value.trim() ? field.value.replace(/[,\s]+$/, '') + ', ' + t : t;
      } });
    return h('section', { class: 'uform' },
      h('h2', { text: fresh ? 'Complete this record' : 'Edit your details' }),
      h('p', { class: 'note', text: fresh ? 'Add what you know and the word becomes a complete record, kept in this browser (back it up from the Fill in tab or Data \u203a My records).' : 'These details are stored in this browser and shown first on this word.' }),
      h('div', { class: 'row' }, pos, ex), def, h('div', { class: 'row' }, syn, ant), note,
      asPhrase ? h('label', { class: 'check' }, asPhrase, ' Save as the phrase \u201c' + spaced + '\u201d (spaces instead of a hyphen)') : null,
      h('div', { class: 'count' }, h('span', { class: 'sl', text: 'Use selected text:' }), ' ', put('Definition', def), put('Example', ex), put('Synonyms', syn, 'append'), put('Antonyms', ant, 'append'), put('Note', note)),
      h('div', { class: 'count' }, h('button', { class: 'btn', type: 'button', text: 'Save', onclick: save }), ' ',
        !after ? h('button', { class: 'chip', type: 'button', text: 'Cancel', onclick: () => { S.editing = null; renderEntry(S.entry); } }) : null));
  }

  // ---------------------------------------------------------------- sub-bar (mini ribbon under the ribbon)
  function setSub(node) {
    const sb = $('#subbar');
    if (!node) { sb.classList.add('off'); sb.replaceChildren(); return; }
    sb.classList.remove('off'); sb.replaceChildren(node);
  }
  const LETTERS = ['0-9'].concat('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), ['#']);
  const bucketOf = w => {
    const c = w.charAt(0).normalize('NFD').charAt(0).toUpperCase();
    return /[A-Z]/.test(c) ? c : /[0-9]/.test(c) ? '0-9' : '#';
  };
  function letterGroup(label, counts, current, pick) {
    return h('div', { class: 'sg', role: 'group', 'aria-label': label }, h('span', { class: 'sl', text: label }),
      LETTERS.map(l => h('button', { type: 'button', 'aria-pressed': String(current === l), disabled: counts[l] || current === l ? false : true, title: l + ': ' + (counts[l] || 0).toLocaleString(), text: l, onclick: () => pick(l) })));
  }

  // ---------------------------------------------------------------- browse A-Z
  const BROWSE_TYPES = [['all', 'All'], ['word', 'Single words'], ['compound', 'Compound (hyphenated)'], ['phrase', 'Phrases']];
  const BROWSE_STATUS = [['all', 'All'], ['def', 'With definitions'], ['syn', 'With synonyms'], ['none', 'Words only (no definition)'], ['mine', 'My records']];
  const DEF_MASK = 1 | 2 | 4 | 8 | 256 | 512, SYN_MASK = 4 | 32 | 64;
  const typeOf = w => w.indexOf(' ') >= 0 ? 'phrase' : w.indexOf('-') >= 0 ? 'compound' : 'word';
  let browseIdx = null;
  function browseIndex() {
    if (browseIdx) return browseIdx;
    const ix = {};
    for (let i = 0, n = LC.count(); i < n; i++) {
      const w = LC.wordAt(i), b = bucketOf(w), t = typeOf(w);
      const e = ix[b] || (ix[b] = { words: [], fl: [], word: [], compound: [], phrase: [] });
      const j = e.words.length;
      e.words.push(w); e.fl.push(LC.flagsAt(i)); e[t].push(j);
    }
    return (browseIdx = ix);
  }
  const hasUser = w => !!(S.user[w] && S.user[w].def);
  const statusOk = (st, f, w) => st === 'all' ? true : st === 'def' ? !!(f & DEF_MASK) || hasUser(w) : st === 'syn' ? !!(f & SYN_MASK) || !!(S.user[w] && S.user[w].syn && S.user[w].syn.length) : st === 'none' ? !(f & DEF_MASK) && !hasUser(w) : false;
  function browseList(cell, t, st) {
    const idx = t === 'all' ? null : cell[t];
    const out = [];
    const n = idx ? idx.length : cell.words.length;
    for (let k = 0; k < n; k++) { const j = idx ? idx[k] : k; if (statusOk(st, cell.fl[j], cell.words[j])) out.push(cell.words[j]); }
    return out;
  }
  function showBrowse() {
    S.view = 'browse';
    const B = S.browse, ix = browseIndex(), PAGE = 500;
    const empty = { words: [], fl: [], word: [], compound: [], phrase: [] };
    let list, counts = {}, totals = {};
    if (B.s === 'mine') {
      list = Object.keys(S.user).filter(w => bucketOf(w) === B.l || B.l === '*').sort();
      Object.keys(S.user).forEach(w => { const b = bucketOf(w); counts[b] = (counts[b] || 0) + 1; });
    } else {
      list = browseList(ix[B.l] || empty, B.t, B.s);
      LETTERS.forEach(l => { counts[l] = ix[l] ? browseList(ix[l], B.t, B.s).length : 0; });
    }
    BROWSE_TYPES.forEach(([k]) => { totals[k] = B.s === 'mine' ? '' : Object.keys(ix).reduce((a, l) => a + browseList(ix[l], k, B.s).length, 0); });
    const pages = Math.max(1, Math.ceil(list.length / PAGE));
    B.p = Math.min(Math.max(0, B.p), pages - 1);
    const slice = list.slice(B.p * PAGE, B.p * PAGE + PAGE);
    const stat = h('div', { class: 'sg', role: 'group', 'aria-label': 'Record status' }, h('span', { class: 'sl', text: 'Status' }),
      BROWSE_STATUS.map(([k, label]) => h('button', { type: 'button', 'aria-pressed': String(B.s === k), text: label, onclick: () => { B.s = k; B.p = 0; showBrowse(); } })));
    const types = h('div', { class: 'sg', role: 'group', 'aria-label': 'Entry type' }, h('span', { class: 'sl', text: 'Show' }),
      BROWSE_TYPES.map(([k, label]) => h('button', { type: 'button', 'aria-pressed': String(B.t === k), disabled: B.s === 'mine', text: label + (totals[k] !== '' ? ' (' + totals[k].toLocaleString() + ')' : ''), onclick: () => { B.t = k; B.p = 0; showBrowse(); } })));
    const pager = () => pages > 1 ? h('div', { class: 'count' },
      h('button', { class: 'chip', type: 'button', text: '\u25c0 Previous', disabled: B.p === 0, onclick: () => { B.p--; showBrowse(); } }), ' page ' + (B.p + 1) + ' of ' + pages + ' ',
      h('button', { class: 'chip', type: 'button', text: 'Next \u25b6', disabled: B.p >= pages - 1, onclick: () => { B.p++; showBrowse(); } })) : null;
    const statusNote = { all: '', def: 'Words that have at least one definition.', syn: 'Words with synonym data.', none: 'Words that are valid spellings but have no definition yet. Open one and use \u201cComplete this record\u201d to add details; it then moves to With definitions.', mine: 'Records you have completed or added yourself.' }[B.s];
    setView(h('article', { class: 'page paper' }, h('h1', { text: 'Browse A\u2013Z' }),
      h('p', { class: 'note', text: 'Every entry in the library: single words, hyphenated compounds and multi-word phrases. 0\u20139 holds entries starting with a digit; # holds symbols and other characters. Pick a letter in the bar above. ' + statusNote }),
      h('div', { class: 'count' }, list.length.toLocaleString() + ' entries under ' + B.l + ' \u00b7 ' + BROWSE_STATUS.find(x => x[0] === B.s)[1].toLowerCase() + ' \u00b7 ' + BROWSE_TYPES.find(x => x[0] === B.t)[1].toLowerCase(),
        slice.length ? [' \u00b7 ', h('button', { class: 'chip', type: 'button', text: 'Copy page', onclick: () => copyText(slice.join('\n'), 'Words copied') }), ' ', h('button', { class: 'chip', type: 'button', 'data-menu': '1', text: 'Add page to list \u25be', onclick: ev => addManyMenu(ev.currentTarget, slice) })] : null),
      pager(), slice.length ? h('div', { class: 'results' }, slice.map(w => h('button', { class: 'chip', type: 'button', 'data-w': w }, w, dots(LC.flagsOf(w))))) : h('p', { class: 'empty', text: 'Nothing here.' }), pager()));
    setSub(h('div', { style: 'display:contents' }, stat, types, letterGroup('Letter', counts, B.l, l => { B.l = l; B.p = 0; showBrowse(); })));
    $('#rightTitle').textContent = 'Thesaurus';
    syncRibbon(); updateStatus();
  }

  // ---------------------------------------------------------------- accounts on the server database
  const AUTH = { csrf: '', st: null };
  const authBase = () => { const c = store.get('backend', { kind: 'static', url: '' }); const u = c.kind === 'api' && c.url ? c.url : 'api/api.php'; return u.replace(/[^/?]*(\?.*)?$/, '') + 'auth.php'; };
  // The Craft account (one login for every Craft app): its login goes with every call as x-craft-token.
  const craftOn = () => !!(window.CraftAccount && window.CraftAccount.user && window.CraftAccount.user());
  const craftTok = () => { try { if (!craftOn()) return ''; const c = JSON.parse(localStorage.getItem('craft-account') || 'null'); return (c && c.token) || ''; } catch (e) { return ''; } };
  async function authCall(action, body) {
    const tok = craftTok();
    const r = await fetch(authBase() + '?action=' + action, { method: body ? 'POST' : 'GET', credentials: 'include', cache: 'no-store',
      headers: Object.assign({ 'Content-Type': 'application/json' }, AUTH.csrf ? { 'X-LC-CSRF': AUTH.csrf } : {}, tok ? { 'x-craft-token': tok } : {}), body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({ ok: false, error: 'The server did not answer with data.' }));
    if (j.csrf) AUTH.csrf = j.csrf;
    return j;
  }
  const canWrite = () => !!(AUTH.st && AUTH.st.signed && AUTH.st.user && (AUTH.st.user.role === 'admin' || AUTH.st.user.role === 'editor'));
  async function authRefresh() {
    try { AUTH.st = await authCall('status'); } catch (e) { AUTH.st = { ok: false, available: false, reason: 'No server answered. Open LibraryCraft from the server, then choose Data \u203a Server database.' }; }
    if (AUTH.st && AUTH.st.csrf) AUTH.csrf = AUTH.st.csrf;
    return AUTH.st;
  }
  // Saving to the server is quiet: it only happens when you are signed in with permission and have switched it on.
  function pushRecords(words) {
    if (!S.set.autosync || !canWrite()) return;
    const recs = {}; words.forEach(w => { if (S.user[w]) recs[w] = S.user[w]; });
    authCall('records_put', { records: recs }).then(j => { if (!j.ok) toast('Not saved to the server: ' + (j.error || 'error')); }).catch(() => toast('Not saved to the server'));
  }
  function dropRecord(w) { if (S.set.autosync && canWrite()) authCall('records_delete', { word: w }).catch(() => { /* offline */ }); }
  window.addEventListener('craft-account', async () => { await authRefresh(); if (S.view === 'account') showAccount(); updateStatus(); });
  window.addEventListener('load', () => { if (craftOn()) authRefresh().then(() => updateStatus()); });
  const ROLE_TEXT = { admin: 'Admin: everything, including adding and managing users.', editor: 'Editor: can save and change records on the server.', viewer: 'Viewer: can sign in and read records, but not change them.' };

  async function showAccount() {
    S.view = 'account';
    const page = h('article', { class: 'page paper' }, h('h1', { text: 'Account and users' }));
    setView(page);
    page.append(h('p', { class: 'note', text: 'Checking the server\u2026' }));
    $('#rightTitle').textContent = 'Thesaurus';
    syncRibbon(); updateStatus();
    const st = await authRefresh();
    const draw = () => { if (S.view === 'account') showAccountPage(); };
    showAccountPage();

    function field(label, id, type, ph) { return h('label', null, label, h('input', { id, type: type || 'text', placeholder: ph || '', autocomplete: type === 'password' ? 'new-password' : 'off' })); }
    function val(id) { const el = $('#' + id); return el ? el.value : ''; }
    async function run(action, body, ok) { const j = await authCall(action, body); if (!j.ok) { toast(j.error || 'That did not work'); return j; } if (ok) ok(j); await authRefresh(); draw(); return j; }

    function showAccountPage() {
      const st = AUTH.st || {};
      const p = h('article', { class: 'page paper' }, h('h1', { text: 'Account and users' }));
      p.append(h('p', { class: 'note', text: 'Accounts live in the server database. They let you save your own entries on the server, and let other people sign in with limited permissions. Everything works without an account; the dictionary itself needs no sign-in.' }));
      if (!st.ok || !st.available) {
        p.append(h('p', { class: 'empty', text: st.reason || 'Accounts are not available here.' }), h('p', { class: 'note', text: 'They need the server database (Data \u203a Server database). The database user must be allowed to create tables.' }));
      } else if (st.claimable) {
        p.append(h('h2', { text: 'Claim the admin account' }),
          h('p', { class: 'note', text: 'Nobody has claimed this library yet. Whoever completes this form becomes the admin, so first read the claim code from the file ' + (st.claimFile || 'librarycraft.claim.php') + ' in the LibraryCraft folder on the server. It cannot be read in a browser, only by someone who can open the server\u2019s files.' }),
          st.claimCodeReady === false ? h('p', { class: 'empty', text: 'The server could not create the claim file. Make the LibraryCraft folder writable and reload.' }) : null,
          h('form', { class: 'form', onsubmit: ev => { ev.preventDefault();
            if (val('acPw') !== val('acPw2')) { toast('The two passwords differ'); return; }
            run('claim', { username: val('acUser'), email: val('acEmail'), password: val('acPw'), code: val('acCode') }, () => toast('You are the admin')); } },
            field('User name', 'acUser'), field('Email address', 'acEmail', 'email'), field('Password (at least ' + (st.minPassword || 10) + ' characters)', 'acPw', 'password'), field('Repeat the password', 'acPw2', 'password'), field('Claim code', 'acCode', 'text', 'XXXX-XXXX'),
            h('div', { class: 'count' }, h('button', { class: 'btn', type: 'submit', text: 'Claim admin' }))));
      } else if (!st.signed) {
        p.append(h('h2', { text: 'Log in with your Craft account' }),
          h('p', { class: 'note', text: 'One user ID and password for every Craft app. LibraryCraft\u2019s rights come from AccountCraft \u203a People \u203a Apps (Viewer, Editor or Admin); the site\u2019s main admin is an admin here too.' }),
          h('div', { class: 'count' }, h('button', { class: 'btn', type: 'button', text: 'Log in', onclick: () => window.CraftAccount && window.CraftAccount.loginDialog ? window.CraftAccount.loginDialog() : (location.href = '../accountcraft/') }), ' ',
            h('a', { class: 'chip', href: '../accountcraft/', text: 'Ask for an account' })));
        const old = h('details', null, h('summary', { text: 'LibraryCraft\u2019s own accounts (older, before the Craft account)' }));
        p.append(old);
        old.append(h('h2', { text: 'Sign in' }),
          h('form', { class: 'form', onsubmit: ev => { ev.preventDefault(); run('login', { username: val('acUser'), password: val('acPw') }, j => toast('Signed in as ' + j.user.username)); } },
            field('User name or email', 'acUser'), field('Password', 'acPw', 'password'), h('div', { class: 'count' }, h('button', { class: 'btn', type: 'submit', text: 'Sign in' }))),
          h('details', null, h('summary', { text: 'Forgot the password?' }),
            h('p', { class: 'note', text: 'A reset needs proof that you control the server. On the server, create an empty file named ' + st.resetFile + ' in the LibraryCraft folder. It works for ' + 30 + ' minutes and is deleted after one use. Then fill in this form.' }),
            h('p', { class: 'note', text: st.resetReady ? 'The reset file is there. You can reset now.' : 'The reset file is not there yet.' }),
            h('form', { class: 'form', onsubmit: ev => { ev.preventDefault(); run('reset_apply', { username: val('rsUser'), password: val('rsPw') }, () => toast('Password changed. Sign in with it.')); } },
              field('User name or email of the account', 'rsUser'), field('New password', 'rsPw', 'password'), h('div', { class: 'count' }, h('button', { class: 'btn', type: 'submit', text: 'Reset password' })))));
      } else {
        const u = st.user;
        if (u.craft) p.append(h('div', { class: 'rcard' }, h('div', { style: 'flex:1' }, h('h3', { text: u.display || u.username }), h('p', { text: 'Craft account ' + u.username + ' \u00b7 ' + u.role + (u.craftRole === 'owner' ? ' (main site admin)' : '') }), h('p', { class: 'note', text: (ROLE_TEXT[u.role] || '') + ' Rights are set in AccountCraft \u203a People \u203a Apps.' })),
          h('button', { class: 'chip', type: 'button', text: 'Log out', onclick: () => window.CraftAccount && window.CraftAccount.logout && window.CraftAccount.logout() })));
        else p.append(h('div', { class: 'rcard' }, h('div', { style: 'flex:1' }, h('h3', { text: u.username }), h('p', { text: u.email + ' \u00b7 ' + u.role + ' \u00b7 LibraryCraft\u2019s own account (older)' }), h('p', { class: 'note', text: ROLE_TEXT[u.role] || '' })),
          h('button', { class: 'chip', type: 'button', text: 'Sign out', onclick: () => run('logout', {}, () => { AUTH.csrf = ''; toast('Signed out'); }) })));
        // records
        const nLocal = Object.keys(S.user).length;
        const auto = h('input', { type: 'checkbox', id: 'acAuto' }); auto.checked = !!S.set.autosync; auto.disabled = !canWrite();
        auto.addEventListener('change', () => { S.set.autosync = auto.checked; saveSet(); });
        p.append(h('h2', { text: 'My records on the server' }),
          h('p', { class: 'note', text: 'You have ' + nLocal + ' records in this browser. ' + (canWrite() ? 'Save them to the server so they are not lost, or load what others saved.' : 'Your account can read records but not change them.') }),
          h('div', { class: 'count' },
            h('button', { class: 'btn', type: 'button', text: 'Save mine to the server', disabled: !canWrite() || !nLocal, onclick: async () => { const j = await authCall('records_put', { records: S.user }); toast(j.ok ? j.saved + ' records saved to the server' : (j.error || 'Not saved')); } }), ' ',
            h('button', { class: 'chip', type: 'button', text: 'Load from the server', onclick: async () => {
              const j = await authCall('records_get'); if (!j.ok) { toast(j.error || 'Could not load'); return; }
              let n = 0; Object.keys(j.records).forEach(w => { const r = j.records[w], mine = S.user[w]; if (!mine || (+r.t || 0) > (+mine.t || 0)) { S.user[w] = r; n++; } });
              saveUser(); toast(n + ' records loaded from the server'); draw(); } })),
          h('label', { class: 'check' }, auto, ' Save to the server automatically whenever I save a record here'));
        // password (a Craft account changes it on the account page)
        if (u.craft) p.append(h('p', { class: 'note' }, 'Your password: ', h('a', { href: '../accountcraft/', text: 'AccountCraft' }), ' (one password for every Craft app).'));
        else p.append(h('h2', { text: 'Change my password' }),
          h('form', { class: 'form', onsubmit: ev => { ev.preventDefault(); if (val('cpNew') !== val('cpNew2')) { toast('The two new passwords differ'); return; } run('change_password', { current: val('cpOld'), password: val('cpNew') }, () => toast('Password changed')); } },
            field('Current password', 'cpOld', 'password'), field('New password', 'cpNew', 'password'), field('Repeat the new password', 'cpNew2', 'password'), h('div', { class: 'count' }, h('button', { class: 'btn', type: 'submit', text: 'Change password' }))));
        if (u.role === 'admin') {
          const box = h('div', null, h('p', { class: 'note', text: 'Loading users\u2026' }));
          p.append(h('h2', { text: 'People and permissions' }), h('div', null, Object.keys(ROLE_TEXT).map(k => h('p', { class: 'note', text: ROLE_TEXT[k] }))),
            h('p', { class: 'note' }, 'Craft accounts: give rights in ', h('a', { href: '../accountcraft/', text: 'AccountCraft \u203a People \u203a Apps' }), '. Below: LibraryCraft\u2019s own older accounts, kept until everyone uses the Craft account.'), box);
          authCall('user_list').then(j => {
            if (!j.ok) { box.replaceChildren(h('p', { class: 'empty', text: j.error || 'Could not list users' })); return; }
            const roleSel = (cur, id) => { const s = h('select', { id, 'aria-label': 'Role' }, ['admin', 'editor', 'viewer'].map(r => h('option', { value: r, text: r }))); s.value = cur; return s; };
            const rows = j.users.map(x => {
              const sel = roleSel(x.role); sel.addEventListener('change', () => run('user_update', { id: x.id, role: sel.value }, () => toast('Role changed')));
              const act = h('input', { type: 'checkbox', 'aria-label': 'Active' }); act.checked = x.active; act.addEventListener('change', () => run('user_update', { id: x.id, active: act.checked }, () => toast(act.checked ? 'Enabled' : 'Disabled')));
              return h('tr', null, h('td', { text: x.username }), h('td', { text: x.email }), h('td', null, sel), h('td', null, act),
                h('td', { text: x.lastLogin ? new Date(x.lastLogin * 1000).toLocaleDateString() : 'never' }),
                h('td', { style: 'white-space:nowrap' },
                  h('button', { class: 'chip', type: 'button', text: 'Set password', onclick: () => { const pw = prompt('New password for ' + x.username + ' (at least ' + (st.minPassword || 10) + ' characters)'); if (pw) run('user_update', { id: x.id, password: pw }, () => toast('Password set')); } }), ' ',
                  h('button', { class: 'chip', type: 'button', text: 'Delete', disabled: x.id === u.id, onclick: () => { if (confirm('Delete the account ' + x.username + '?')) run('user_delete', { id: x.id }, () => toast('Deleted')); } })));
            });
            box.replaceChildren(h('table', { class: 'rtable' }, h('thead', null, h('tr', null, ['User', 'Email', 'Role', 'Active', 'Last sign-in', ''].map(t => h('th', { text: t })))), h('tbody', null, rows)),
              h('h3', { text: 'Add a user' }),
              h('form', { class: 'form', onsubmit: ev => { ev.preventDefault(); run('user_create', { username: val('nuUser'), email: val('nuEmail'), password: val('nuPw'), role: val('nuRole') }, () => toast('User added')); } },
                h('div', { class: 'row' }, field('User name', 'nuUser'), field('Email address', 'nuEmail', 'email')),
                h('div', { class: 'row' }, field('Password', 'nuPw', 'password'), h('label', null, 'Role', roleSel('viewer', 'nuRole'))),
                h('div', { class: 'count' }, h('button', { class: 'btn', type: 'submit', text: 'Add user' }))));
          }).catch(() => box.replaceChildren(h('p', { class: 'empty', text: 'Could not list users' })));
        }
      }
      setView(p);
      syncRibbon();
    }
  }

  // ---------------------------------------------------------------- fill in: add words, work through gaps, bulk entry
  const FILL_MODES = [['queue', 'Fill-in queue'], ['mined', 'Mined matches'], ['add', 'Add a word'], ['bulk', 'Bulk entry'], ['mine', 'My records']];
  const FILL_NEED = [['def', 'Words with no definition'], ['syn', 'Defined words with no synonyms']];
  const hasUserSyn = w => !!(S.user[w] && S.user[w].syn && S.user[w].syn.length);
  const needsFill = (need, f, w) => need === 'def' ? !(f & DEF_MASK) && !hasUser(w) : !!(f & DEF_MASK) && !(f & SYN_MASK) && !hasUserSyn(w);
  function fillList(F, ix, l) {
    const cell = ix[l];
    const out = [];
    if (!cell) return out;
    for (let j = 0; j < cell.words.length; j++) if (needsFill(F.need, cell.fl[j], cell.words[j])) out.push(cell.words[j]);
    return out;
  }
  function parseBulk(text) {
    const out = [];
    const split = s => (s || '').split(/[;,]/).map(x => LC.norm(x)).filter(Boolean);
    text.split(/\r?\n/).forEach(line => {
      line = line.trim();
      if (!line || line[0] === '#') return;
      let word, pos = '', def = '', syn = [], ant = [];
      if (line.indexOf('|') >= 0) {
        const p = line.split('|').map(s => s.trim());
        if (p.length === 2) { word = p[0]; def = p[1]; }
        else { word = p[0]; pos = p[1]; def = p[2] || ''; syn = split(p[3]); ant = split(p[4]); }
      } else {
        const m = /^(.+?)\s+[-\u2013\u2014:]\s+(.+)$/.exec(line);
        if (m) { word = m[1]; def = m[2]; } else word = line;
      }
      word = LC.norm(word);
      if (word) out.push({ word, rec: { pos, def, syn, ant, ex: '', note: '', t: Date.now() } });
    });
    return out;
  }
  function userSql() {
    const q = v => "'" + String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/'/g, "''").replace(/\r?\n/g, '\\n') + "'";
    const L = ['-- LibraryCraft: my records. Import into the LibraryCraft database (MariaDB / MySQL).',
      'CREATE TABLE IF NOT EXISTS user_records(word VARCHAR(191) NOT NULL PRIMARY KEY, pos VARCHAR(16) NOT NULL DEFAULT \'\', def MEDIUMTEXT NOT NULL, syn MEDIUMTEXT NOT NULL, ant MEDIUMTEXT NOT NULL, ex TEXT NOT NULL, note TEXT NOT NULL, updated BIGINT NOT NULL DEFAULT 0) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;'];
    Object.keys(S.user).sort().forEach(w => { const r = S.user[w]; L.push('REPLACE INTO user_records VALUES (' + [q(w), q(r.pos), q(r.def), q((r.syn || []).join('\t')), q((r.ant || []).join('\t')), q(r.ex), q(r.note), +r.t || 0].join(',') + ');'); });
    return L.join('\n') + '\n';
  }
  // ---------------------------------------------------------------- look a word up online (free dictionary APIs)
  const stripHtml = s => { const d = document.createElement('div'); d.innerHTML = s || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
  const POSMAP = { noun: 'noun', 'proper noun': 'noun', verb: 'verb', adjective: 'adjective', adverb: 'adverb', phrase: 'phrase', idiom: 'phrase', proverb: 'phrase' };
  async function getJson(url, ms) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 8000);
    try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(String(r.status)); return await r.json(); } finally { clearTimeout(t); }
  }
  async function onlineLookup(word) {
    const q = encodeURIComponent(word);
    const [fd, wk, sy, an] = await Promise.allSettled([
      getJson('https://api.dictionaryapi.dev/api/v2/entries/en/' + q),
      getJson('https://en.wiktionary.org/api/rest_v1/page/definition/' + q),
      getJson('https://api.datamuse.com/words?rel_syn=' + q + '&max=20'),
      getJson('https://api.datamuse.com/words?rel_ant=' + q + '&max=12')]);
    const out = { defs: [], syn: [], ant: [], ipa: '', srcs: [], reached: [fd, wk, sy, an].some(r => r.status === 'fulfilled') };
    const add = (arr, v) => { v = LC.norm(v); if (v && v !== word && !arr.includes(v)) arr.push(v); };
    if (fd.status === 'fulfilled' && Array.isArray(fd.value)) {
      out.srcs.push('Free Dictionary');
      fd.value.forEach(en => {
        if (!out.ipa) out.ipa = en.phonetic || ((en.phonetics || []).find(p => p.text) || {}).text || '';
        (en.meanings || []).forEach(m => {
          (m.synonyms || []).forEach(x => add(out.syn, x)); (m.antonyms || []).forEach(x => add(out.ant, x));
          (m.definitions || []).forEach(d => { out.defs.push({ src: 'Free Dictionary', pos: POSMAP[m.partOfSpeech] || 'other', def: d.definition || '', ex: d.example || '' }); (d.synonyms || []).forEach(x => add(out.syn, x)); (d.antonyms || []).forEach(x => add(out.ant, x)); });
        });
      });
    }
    if (wk.status === 'fulfilled' && wk.value) {
      out.srcs.push('Wiktionary');
      Object.keys(wk.value).forEach(code => {
        const english = code === 'en';
        let n = 0;
        (wk.value[code] || []).forEach(g => (g.definitions || []).forEach(d => {
          const t = stripHtml(d.definition);
          if (!t || (!english && n >= 4)) return;
          if (!english) n++;
          out.defs.push({ src: english ? 'Wiktionary' : 'Wiktionary \u00b7 ' + (g.language || code), pos: POSMAP[(g.partOfSpeech || '').toLowerCase()] || 'other', def: english ? t : '(' + (g.language || code) + ') ' + t, ex: stripHtml((d.examples || [])[0] || '') });
        }));
      });
    }
    if (sy.status === 'fulfilled' && Array.isArray(sy.value)) { out.srcs.push('Datamuse'); sy.value.forEach(x => add(out.syn, x.word)); }
    if (an.status === 'fulfilled' && Array.isArray(an.value)) an.value.forEach(x => add(out.ant, x.word));
    const seen = new Set();
    out.defs = out.defs.filter(d => { const k = d.def.toLowerCase().slice(0, 60); if (seen.has(k) || d.def.length < 4) return false; seen.add(k); return true; });
    return out;
  }
  // Related matches found inside the library: other spellings, base forms and close spellings that already have details.
  function relatedPanel(w) {
    const box = h('section', { class: 'uform' }, h('h2', { text: 'Related matches in the library' }));
    const cands = [];
    const seen = new Set([w]);
    const add = (word, kind) => { if (!seen.has(word) && (LC.has(word) || S.user[word]) && isDefined(word)) { seen.add(word); cands.push({ word, kind }); } };
    variantsOf(w).forEach(v => add(v, 'another way of writing it'));
    const closed = w.replace(/[-\s]/g, '');
    if (closed !== w) add(closed, 'same letters without the hyphen');
    LC.baseForms(w).forEach(b => add(b, 'base form'));
    const osa = (a, b) => {
      const d = []; for (let i = 0; i <= a.length; i++) { d[i] = [i]; } for (let j = 1; j <= b.length; j++) d[0][j] = j;
      for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
      return d[a.length][b.length];
    };
    const maxD = w.length >= 9 ? 2 : 1;
    try { LC.suggest(w, 10).forEach(s => { if (cands.length < (cands.length ? 4 : 5) && Math.abs(s.length - w.length) <= 2 && osa(s, w) <= maxD) add(s, 'similar spelling'); }); } catch (e) { /* no suggestions */ }
    if (!cands.length) { box.append(h('p', { class: 'note', text: 'No specific definition found for \u201c' + w + '\u201d, and nothing close enough in the library. Try Search online below.' })); return box; }
    box.append(h('p', { class: 'note', text: 'No specific definition found for \u201c' + w + '\u201d. These possible matches already have details. Pick what applies; nothing is saved until you press Save.' }));
    const setVal = (id, v) => { const el = $('#' + id); if (el) el.value = v; };
    const addTo = (id, v) => { const el = $('#' + id); if (!el) return; const cur = el.value.split(',').map(x => x.trim()).filter(Boolean); if (!cur.includes(v)) cur.push(v); el.value = cur.join(', '); };
    const list = h('div', null);
    box.append(list);
    cands.slice(0, 6).forEach(({ word, kind }) => {
      const row = h('div', { class: 'sug' }, h('span', { class: 'badge', text: kind }), ' ', h('b', { text: word }), h('span', { class: 'note', text: ' loading\u2026' }));
      list.append(row);
      LC.entry(word).then(raw => {
        const e = S.user[word] ? Object.assign({}, raw, { u: [S.user[word]] }) : raw;
        const g = glanceLines(e)[0];
        const syn = [];
        (e.t || []).forEach(s => s[1].forEach(x => { if (x !== word && x !== w && !syn.includes(x)) syn.push(x); }));
        (e.x || []).forEach(s => (s[2] || []).forEach(x => { if (x !== word && x !== w && !syn.includes(x)) syn.push(x); }));
        const pos = g && ['noun', 'verb', 'adjective', 'adverb', 'phrase'].includes(g[0]) ? g[0] : '';
        const alt = kind === 'another way of writing it' || kind === 'same letters without the hyphen';
        const label = alt ? 'Alternative form of' : kind === 'base form' ? 'Form of' : 'Use definition';
        row.replaceChildren(...[h('span', { class: 'badge', text: kind }), ' ', h('a', { href: '#/w/' + encodeURIComponent(word), target: '_blank', rel: 'noopener', text: word }),
          ' ' + (g ? (g[0] ? g[0] + ': ' : '') + sentence(g[1]).slice(0, 220) : 'no text'),
          h('button', { class: 'chip', type: 'button', text: label, onclick: () => {
            if (pos) setVal('uPos', pos);
            if (alt) setVal('uDef', 'Alternative form of ' + word + '.');
            else if (kind === 'base form') setVal('uDef', 'Form of ' + word + '.');
            else if (g) setVal('uDef', sentence(g[1]));
            setVal('uNote', (kind === 'similar spelling' ? 'Definition copied from ' : 'Linked to ') + word);
          } }),
          syn.length ? h('button', { class: 'chip', type: 'button', text: 'Add its synonyms (' + Math.min(syn.length, 6) + ')', onclick: () => syn.slice(0, 6).forEach(x => addTo('uSyn', x)) }) : null].filter(Boolean));
      }).catch(() => { row.remove(); });
    });
    return box;
  }
  function onlinePanel(w) {
    const res = h('div', null);
    const setVal = (id, v) => { const el = $('#' + id); if (el) el.value = v; };
    const addTo = (id, v) => { const el = $('#' + id); if (!el) return; const cur = el.value.split(',').map(x => x.trim()).filter(Boolean); if (!cur.includes(v)) cur.push(v); el.value = cur.join(', '); };
    const use = (d, extra) => { setVal('uPos', d.pos); setVal('uDef', d.def); if (d.ex) setVal('uEx', d.ex); if (extra) setVal('uNote', extra); };
    const go = async () => {
      res.replaceChildren(h('p', { class: 'note', text: 'Searching\u2026' }));
      let r;
      try { r = await onlineLookup(w); } catch (e) { r = { reached: false, defs: [], syn: [], ant: [], srcs: [] }; }
      if (!r.reached) { res.replaceChildren(h('p', { class: 'empty', text: 'Could not reach the online dictionaries. Check your internet connection and try again.' })); return; }
      if (!r.defs.length && !r.syn.length) { res.replaceChildren(h('p', { class: 'empty', text: 'Nothing found online for \u201c' + w + '\u201d. It may be a very rare word, a name or a misspelling.' })); return; }
      const note = 'From ' + r.srcs.join(', ') + (r.ipa ? ' \u00b7 ' + r.ipa : '');
      const best = h('div', { class: 'count' },
        h('button', { class: 'btn', type: 'button', text: 'Use best match', onclick: () => { if (r.defs[0]) use(r.defs[0], note); setVal('uSyn', r.syn.slice(0, 8).join(', ')); setVal('uAnt', r.ant.slice(0, 5).join(', ')); if (!r.defs[0]) setVal('uNote', note); } }), ' ',
        ' ', h('span', { class: 'note', text: 'Found ' + r.defs.length + ' definitions, ' + r.syn.length + ' synonyms, ' + r.ant.length + ' antonyms' + (r.ipa ? ' \u00b7 ' + r.ipa : '') }));
      const defs = r.defs.slice(0, 12).map(d => h('div', { class: 'sug' }, h('span', { class: 'badge', text: d.src }), ' ', h('span', { class: 'pos', text: d.pos }), ' ' + d.def, d.ex ? h('span', { class: 'ex', text: d.ex }) : null,
        h('button', { class: 'chip', type: 'button', text: 'Use', onclick: () => use(d, note) })));
      const chipsFor = (label, list, id) => list.length ? h('div', { class: 'count' }, h('span', { class: 'sl', text: label }), ' ', list.map(x => h('button', { class: 'chip', type: 'button', text: '+ ' + x, onclick: () => addTo(id, x) })), ' ',
        h('button', { class: 'chip', type: 'button', text: 'Add all', onclick: () => list.forEach(x => addTo(id, x)) })) : null;
      res.replaceChildren(...[best, ...defs, chipsFor('Synonyms', r.syn, 'uSyn'), chipsFor('Antonyms', r.ant, 'uAnt'),
        h('p', { class: 'note', text: 'Online text comes from Wiktionary (CC BY-SA) and Datamuse. Check it before you save; the source is added to the note.' })].filter(Boolean));
    };
    const aiDraft = async () => {
      let ai = null;
      try { ai = JSON.parse(localStorage.getItem('lc.ai') || 'null'); } catch (e) {}
      if (!ai || !ai.url || !ai.model) { toast('Set an AI endpoint in Language -> Translate (AI section) first'); return; }
      res.replaceChildren(h('p', { class: 'note', text: 'Drafting definition with AI…' }));
      try {
        const resp = await fetch(ai.url, {
          method: 'POST',
          headers: Object.assign({ 'Content-Type': 'application/json' }, ai.key ? { Authorization: 'Bearer ' + ai.key } : {}),
          body: JSON.stringify({
            model: ai.model,
            messages: [
              { role: 'system', content: 'Return ONLY a JSON object with keys: pos (noun/verb/adjective/adverb/phrase), def (concise dictionary definition), syn (array of up to 5 synonyms), ex (short example sentence).' },
              { role: 'user', content: 'Define the English word or term: ' + w }
            ]
          })
        });
        const data = await resp.json();
        const raw = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
        const jm = raw.match(/\{[\s\S]*\}/);
        const obj = jm ? JSON.parse(jm[0]) : { pos: '', def: raw.trim(), syn: [], ex: '' };
        setVal('uPos', obj.pos || ''); setVal('uDef', obj.def || '');
        if (Array.isArray(obj.syn) && obj.syn.length) setVal('uSyn', obj.syn.join(', '));
        if (obj.ex) setVal('uEx', obj.ex);
        setVal('uNote', 'Drafted with AI (' + ai.model + ')');
        res.replaceChildren(h('p', { class: 'note', text: '✔ AI draft filled into the form below. Review it and click Save.' }));
      } catch (err) {
        res.replaceChildren(h('p', { class: 'empty', text: 'AI draft failed: ' + err.message }));
      }
    };
    return h('section', { class: 'uform' }, h('h2', { text: 'Search online or AI draft' }),
      h('p', { class: 'note', text: 'Look this word up in free online dictionaries (Free Dictionary, Wiktionary, Datamuse) or draft with your configured AI. Nothing is saved until you press Save.' }),
      h('div', { class: 'count' }, h('button', { class: 'btn', type: 'button', text: 'Search online', onclick: go }), ' ', h('button', { class: 'btn', type: 'button', text: '🤖 AI Draft', onclick: aiDraft })), res);
  }
  // ---------------------------------------------------------------- mined matches (build/mine_stubs.js writes data/mined.js)
  let MINED = null;
  LC.mined = o => { MINED = o; };
  function loadMined() {
    if (MINED) return Promise.resolve();
    return new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.charset = 'utf-8'; sc.src = 'data/mined.js?v=' + (window.LC_V || '1');
      sc.onload = () => res(); sc.onerror = () => rej(new Error('data/mined.js missing'));
      document.head.append(sc);
    });
  }
  const MINED_KINDS = [['all', 'All'], ['high', 'High confidence ★'], ['alt', 'Another spelling'], ['form', 'Base form'], ['closed', 'Same letters, no hyphen']];
  const MINED_TEXT = { alt: t => 'Alternative form of ' + t + '.', form: t => 'Form of ' + t + '.', closed: t => 'Alternative form of ' + t + '.' };
  function isHighConf(w, t, k) {
    if (k === 'alt') return true;
    if (k === 'form' && t.length >= 4) {
      if (w === t + 's' || w === t + 'es' || w === t + 'ed' || w === t + 'ing' || w === t + 'ly' || w === t.replace(/y$/, 'ies')) return true;
    }
    return false;
  }
  function acceptMined(w, target, kind) {
    S.user[w] = { pos: '', def: MINED_TEXT[kind](target), syn: [], ant: [], ex: '', note: 'Linked to ' + target + ' (mined match)', t: Date.now() };
  }
  function minedRows(F) {
    const out = [];
    const items = MINED.items;
    for (const w in items) {
      if (S.user[w]) continue;
      const it = items[w];
      if (F.mk === 'high') { if (!isHighConf(w, it[0], it[1])) continue; }
      else if (F.mk !== 'all' && it[1] !== F.mk) continue;
      out.push([w, it[0], it[1]]);
    }
    return out;
  }
  function showFill() {
    S.view = 'fill';
    const F = S.fill, ix = browseIndex();
    const page = h('article', { class: 'page paper' }, h('h1', { text: 'Fill in' }));
    const nMine = Object.keys(S.user).length;
    const lettersCounts = {};
    if (F.mode === 'queue') LETTERS.forEach(l => { lettersCounts[l] = fillList(F, ix, l).length; });
    const after = () => showFill();
    if (F.mode === 'queue') {
      const rawList = fillList(F, ix, F.l);
      const list = F.plainOnly ? rawList.filter(w => /^[a-z]+$/.test(w)) : rawList;
      F.i = Math.min(Math.max(0, F.i), Math.max(0, list.length - 1));
      const plainChk = h('input', { type: 'checkbox', checked: !!F.plainOnly, onchange: () => { F.plainOnly = plainChk.checked; F.i = 0; showFill(); } });
      page.append(h('p', { class: 'note', text: 'Work through words that still need details. Select text anywhere on this page (for example in a definition you found elsewhere) and use the \u201cUse selected text\u201d buttons to drop it into the form. Saved words leave the queue.' }));
      page.append(h('div', { class: 'count' }, list.length.toLocaleString() + ' words left under ' + F.l + ' \u00b7 ' + FILL_NEED.find(n => n[0] === F.need)[1].toLowerCase() + ' \u00b7 ' + nMine.toLocaleString() + ' of your records so far  ', h('label', { class: 'chk', style: 'margin-left:8px' }, plainChk, ' Plain words only')));
      if (!list.length) page.append(h('p', { class: 'empty', text: 'Nothing left here. Pick another letter above.' }));
      const jump = h('input', { type: 'text', placeholder: 'Jump to a word in this queue', 'aria-label': 'Jump to a word', value: '' });
      page.append(h('form', { class: 'form', onsubmit: ev => {
        ev.preventDefault(); const q = LC.norm(jump.value); if (!q) return;
        const l = bucketOf(q); const lst = fillList(F, ix, l); const at = lst.indexOf(q);
        if (at >= 0) { F.l = l; F.i = at; showFill(); } else toast(LC.has(q) ? '\u201c' + q + '\u201d is not waiting for details here' : '\u201c' + q + '\u201d is not in the library. Use Add a word.');
      } }, h('div', { class: 'row' }, jump, h('button', { class: 'chip', type: 'submit', text: 'Jump' }))));
      if (list.length) {
        const w = list[F.i];
        const card = h('div', { class: 'rcard' }, h('div', { style: 'flex:1' }, h('h3', { text: w }), h('p', { class: 'note', text: (F.i + 1) + ' of ' + list.length })),
          h('button', { class: 'chip', type: 'button', text: '\u25c0 Previous', disabled: F.i === 0, onclick: () => { F.i--; showFill(); } }),
          h('button', { class: 'chip', type: 'button', text: 'Skip \u25b6', disabled: F.i >= list.length - 1, onclick: () => { F.i++; showFill(); } }),
          h('button', { class: 'chip', type: 'button', text: 'Open entry', onclick: () => lookup(w) }));
        page.append(card);
        const hints = h('div', { class: 'note' });
        if (F.need === 'syn') {
          const ent = h('span', { text: ' Loading the current definition\u2026' }); hints.append(ent);
          LC.entry(w).then(e => { const g = e && glanceLines(e)[0]; ent.textContent = g ? ' Current: ' + (g[0] ? g[0] + ' ' : '') + g[1] : ' No definition found.'; }).catch(() => { ent.textContent = ''; });
        }
        if (hints.childNodes.length) page.append(hints);
        page.append(relatedPanel(w), onlinePanel(w), userEditor(w, F.need === 'def', after));
      }
    } else if (F.mode === 'mined') {
      if (!MINED) {
        page.append(h('p', { class: 'note', text: 'Loading the mined matches\u2026' }));
        loadMined().then(() => { if (S.view === 'fill' && F.mode === 'mined') showFill(); }).catch(() => { if (S.view === 'fill') { page.replaceChildren(h('h1', { text: 'Fill in' }), h('p', { class: 'empty', text: 'data/mined.js was not found. Run: node build/mine_stubs.js' })); } });
      } else {
        const st = MINED.stats, rows = minedRows(F);
        const inL = rows.filter(r => bucketOf(r[0]) === F.l);
        const PAGE = 200, pages = Math.max(1, Math.ceil(inL.length / PAGE));
        F.mp = Math.min(Math.max(0, F.mp), pages - 1);
        const slice = inL.slice(F.mp * PAGE, F.mp * PAGE + PAGE);
        const uk = st.unmatchedKinds;
        page.append(h('p', { class: 'note', text: 'The library scanned ' + st.stubs.toLocaleString() + ' words that have no definition and looked for a likely match among words that do: another spelling, a base form, or the same letters without the hyphen. ' + st.matched.toLocaleString() + ' have one (' + st.alt.toLocaleString() + ' other spellings, ' + st.form.toLocaleString() + ' base forms, ' + st.closed.toLocaleString() + ' without the hyphen). Accept the ones that are right; they become your records.' }),
          h('p', { class: 'note', text: st.unmatched.toLocaleString() + ' have no match: ' + [['plain', 'plain words'], ['hyphenated', 'hyphenated'], ['apostrophe', 'with apostrophes'], ['phrase', 'phrases'], ['digits', 'with digits'], ['other', 'other']].map(([k, l]) => uk[k].toLocaleString() + ' ' + l).join(', ') + '. Work through those in the Fill-in queue with Search online.' }));
        const highAll = minedRows({ mk: 'high' });
        page.append(h('div', { class: 'count' }, rows.length.toLocaleString() + ' matches waiting overall \u00b7 ' + inL.length.toLocaleString() + ' under ' + F.l,
          slice.length ? [' \u00b7 ', h('button', { class: 'btn', type: 'button', text: 'Accept all ' + slice.length + ' shown', onclick: () => { if (!confirm('Accept all ' + slice.length + ' matches shown? They become your records.')) return; slice.forEach(([w, t, k]) => acceptMined(w, t, k)); saveUser(); pushRecords(slice.map(r => r[0])); toast(slice.length + ' records added'); showFill(); } })] : null,
          rows.length > slice.length ? [' \u00b7 ', h('button', { class: 'btn', type: 'button', text: 'Accept all ' + rows.length.toLocaleString() + ' (A–Z)', onclick: () => { if (!confirm('Accept all ' + rows.length.toLocaleString() + ' matching records across A–Z?')) return; rows.forEach(([w, t, k]) => acceptMined(w, t, k)); saveUser(); pushRecords(rows.map(r => r[0])); toast(rows.length.toLocaleString() + ' records added'); showFill(); } })] : null,
          highAll.length ? [' \u00b7 ', h('button', { class: 'btn pri', type: 'button', text: '★ Accept ALL ' + highAll.length.toLocaleString() + ' high-confidence (A–Z)', onclick: () => { if (!confirm('Accept all ' + highAll.length.toLocaleString() + ' high-confidence matches across A–Z (safe alternate spellings & clean plurals/inflections)?')) return; highAll.forEach(([w, t, k]) => acceptMined(w, t, k)); saveUser(); pushRecords(highAll.map(r => r[0])); toast(highAll.length.toLocaleString() + ' high-confidence records added'); showFill(); } })] : null));
        const pager = () => pages > 1 ? h('div', { class: 'count' }, h('button', { class: 'chip', type: 'button', text: '\u25c0 Previous', disabled: F.mp === 0, onclick: () => { F.mp--; showFill(); } }), ' page ' + (F.mp + 1) + ' of ' + pages + ' ',
          h('button', { class: 'chip', type: 'button', text: 'Next \u25b6', disabled: F.mp >= pages - 1, onclick: () => { F.mp++; showFill(); } })) : null;
        page.append(...[pager(), slice.length ? h('table', { class: 'rtable' }, h('tbody', null, slice.map(([w, t, k]) => h('tr', null,
          h('td', { text: w }), h('td', null, '\u2192 ', h('a', { href: '#/w/' + encodeURIComponent(t), target: '_blank', rel: 'noopener', text: t }), ' ', h('span', { class: 'badge', text: MINED_KINDS.find(x => x[0] === k)[1] })),
          h('td', { style: 'white-space:nowrap' },
            h('button', { class: 'chip', type: 'button', text: 'Accept', onclick: () => { acceptMined(w, t, k); saveUser(); pushRecords([w]); showFill(); } }), ' ',
            h('button', { class: 'chip', type: 'button', text: 'Fill in\u2026', onclick: () => { F.mode = 'add'; F.word = w; showFill(); } })))))) : h('p', { class: 'empty', text: 'Nothing to review here.' }), pager()].filter(Boolean));
      }
    } else if (F.mode === 'add') {
      const inp = h('input', { type: 'text', id: 'fillWord', placeholder: 'Word or phrase to add or complete', value: F.word || '', 'aria-label': 'Word or phrase', autocapitalize: 'off' });
      const go = () => { F.word = LC.norm(inp.value); showFill(); };
      page.append(h('p', { class: 'note', text: 'Add a word the library does not have, or complete any word yourself. It is stored in this browser and shown first on the word.' }),
        h('form', { class: 'form', onsubmit: ev => { ev.preventDefault(); go(); } }, h('div', { class: 'row' }, inp, h('button', { class: 'btn', type: 'submit', text: 'Start' }))));
      if (F.word) {
        const known = LC.has(F.word);
        page.append(h('p', { class: 'note', text: known ? '\u201c' + F.word + '\u201d is already in the library' + (LC.flagsOf(F.word) & DEF_MASK ? ' with a definition; your details will be added beside the others.' : ' without a definition.') : '\u201c' + F.word + '\u201d is new: it will be added as your own entry.' }),
          relatedPanel(F.word), onlinePanel(F.word), userEditor(F.word, !(LC.flagsOf(F.word) & DEF_MASK), w => { F.word = ''; toast('Saved \u201c' + w + '\u201d'); showFill(); }));
      }
    } else if (F.mode === 'bulk') {
      const ta = h('textarea', { rows: '9', id: 'bulkText', placeholder: 'rizz up | verb | to flirt with or charm someone | charm; flirt | ignore\nsalty - irritated, annoyed or bitter\njustaword', 'aria-label': 'Bulk entries' }); ta.value = F.bulk || '';
      const over = h('input', { type: 'checkbox', id: 'bulkOver' });
      const res = h('div', { class: 'count' });
      const preview = () => { F.bulk = ta.value; const n = parseBulk(ta.value); res.textContent = n.length + ' entries recognised, ' + n.filter(x => x.rec.def).length + ' with a definition.'; };
      const imp = () => {
        F.bulk = ta.value; const items = parseBulk(ta.value); let added = 0, merged = 0, kept = 0;
        items.forEach(({ word, rec }) => {
          const old = S.user[word];
          if (!old) { S.user[word] = rec; added++; return; }
          if (over.checked) { S.user[word] = Object.assign({}, old, rec, { syn: rec.syn.length ? rec.syn : old.syn, ant: rec.ant.length ? rec.ant : old.ant }); merged++; return; }
          const m = Object.assign({}, old); let ch = false;
          ['pos', 'def', 'ex', 'note'].forEach(k => { if (!m[k] && rec[k]) { m[k] = rec[k]; ch = true; } });
          ['syn', 'ant'].forEach(k => { if ((!m[k] || !m[k].length) && rec[k].length) { m[k] = rec[k]; ch = true; } });
          if (ch) { S.user[word] = m; merged++; } else kept++;
        });
        saveUser(); pushRecords(items.map(x => x.word)); toast(added + ' added, ' + merged + ' updated, ' + kept + ' unchanged'); F.bulk = ''; showFill();
      };
      const listName = h('input', { type: 'text', placeholder: 'List name', id: 'bulkList', 'aria-label': 'List name' });
      const listWords = h('textarea', { rows: '4', placeholder: 'Words for the list, one per line or separated by commas', 'aria-label': 'Words for the list' });
      page.append(h('p', { class: 'note', text: 'Fill in many words at once. One per line. Formats: \u201cword | part of speech | definition | synonyms ; separated | antonyms\u201d, or \u201cword | definition\u201d, or \u201cword - definition\u201d. A bare word just adds it to your records.' }),
        ta, h('label', { class: 'check' }, over, ' Replace details I already have for these words'),
        h('div', { class: 'count' }, h('button', { class: 'chip', type: 'button', text: 'Preview', onclick: preview }), ' ', h('button', { class: 'btn', type: 'button', text: 'Import entries', onclick: imp }), ' ', res),
        h('h2', { text: 'Make a word list' }), h('p', { class: 'note', text: 'Paste words to create a list you can open from the left pane, export, or use with Find words.' }), listName, listWords,
        h('div', { class: 'count' }, h('button', { class: 'btn', type: 'button', text: 'Create list', onclick: () => {
          const name = listName.value.trim(); const ws = Array.from(new Set(listWords.value.split(/[\n,;]+/).map(x => LC.norm(x)).filter(Boolean)));
          if (!name || !ws.length) { toast('Give the list a name and some words'); return; }
          S.lists[name] = Array.from(new Set((S.lists[name] || []).concat(ws))); saveLists(); renderLeft(); toast('List \u201c' + name + '\u201d now has ' + S.lists[name].length + ' words'); } })));
    } else {
      const keys = Object.keys(S.user).sort();
      page.append(h('p', { class: 'note', text: nMine ? nMine + ' records, stored in this browser. Export them to keep a copy or to load them into the LibraryCraft database.' : 'No records yet. Use the queue, Add a word, or Bulk entry.' }),
        h('div', { class: 'count' }, h('button', { class: 'chip', type: 'button', text: 'Export JSON', onclick: () => ACT.exportUser() }), ' ', h('button', { class: 'chip', type: 'button', text: 'Export SQL', onclick: () => ACT.exportUserSql() }), ' ', h('button', { class: 'chip', type: 'button', text: 'Import JSON', onclick: () => ACT.importUser() })));
      if (keys.length) page.append(h('table', { class: 'rtable' }, h('tbody', null, keys.slice(0, 1000).map(w => { const r = S.user[w];
        return h('tr', null, h('td', { text: w }), h('td', { text: ((r.pos ? r.pos + ': ' : '') + (r.def || (r.syn || []).join(', ') || r.note || '')).slice(0, 160) }),
          h('td', { style: 'white-space:nowrap' }, h('button', { class: 'chip', type: 'button', text: 'Edit', onclick: () => { F.mode = 'add'; F.word = w; showFill(); } }), ' ',
            h('button', { class: 'chip', type: 'button', text: 'Delete', onclick: () => { if (confirm('Delete your record for \u201c' + w + '\u201d?')) { delete S.user[w]; saveUser(); dropRecord(w); showFill(); } } }))); }))));
    }
    setView(page);
    const modes = h('div', { class: 'sg', role: 'group', 'aria-label': 'Fill-in mode' }, h('span', { class: 'sl', text: 'Mode' }),
      FILL_MODES.map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(F.mode === k), text: l, onclick: () => { F.mode = k; showFill(); } })));
    const parts = [modes];
    if (F.mode === 'queue') {
      parts.push(h('div', { class: 'sg', role: 'group', 'aria-label': 'What to fill' }, h('span', { class: 'sl', text: 'Fill' }),
        FILL_NEED.map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(F.need === k), text: l, onclick: () => { F.need = k; F.i = 0; showFill(); } }))));
      parts.push(letterGroup('Letter', lettersCounts, F.l, l => { F.l = l; F.i = 0; showFill(); }));
    }
    if (F.mode === 'mined' && MINED) {
      parts.push(h('div', { class: 'sg', role: 'group', 'aria-label': 'Kind of match' }, h('span', { class: 'sl', text: 'Match' }),
        MINED_KINDS.map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(F.mk === k), text: l, onclick: () => { F.mk = k; F.mp = 0; showFill(); } }))));
      const mc = {}; minedRows(F).forEach(r => { const b = bucketOf(r[0]); mc[b] = (mc[b] || 0) + 1; });
      parts.push(letterGroup('Letter', mc, F.l, l => { F.l = l; F.mp = 0; showFill(); }));
    }
    setSub(h('div', { style: 'display:contents' }, parts));
    $('#rightTitle').textContent = 'Thesaurus';
    syncRibbon(); updateStatus();
  }

  // ---------------------------------------------------------------- spell check a document
  const SP = { text: '', name: '', pos: 0, opts: store.get('spellopts', { caps: true, cap: false }), ignore: new Set(), mine: new Set([...store.get('mydict', []), ...(() => { try { return JSON.parse(localStorage.getItem('craft-words-mine') || '[]'); } catch (e) { return []; } })()]), res: null, list: false };
  const saveMine = () => { store.set('mydict', [...SP.mine]); try { localStorage.setItem('craft-words-mine', JSON.stringify([...SP.mine])); } catch (e) { /* full */ } };
  function spellRun(keepPos) {
    SP.res = LC.spell.check(SP.text, SP.ignore, SP.mine, SP.opts);
    if (!keepPos) SP.pos = 0;
  }
  function spellReplace(iss, rep) {
    SP.text = SP.text.slice(0, iss.start) + rep + SP.text.slice(iss.end);
    SP.pos = iss.start + rep.length;
  }
  function spellChangeAll(iss, rep) {
    const same = SP.res.issues.filter(i => i.n === iss.n).sort((a, b) => b.start - a.start);
    same.forEach(i => { SP.text = SP.text.slice(0, i.start) + LC.spell.applyCase(rep, i.w) + SP.text.slice(i.end); });
    SP.pos = 0;
    return same.length;
  }
  function showSpell() {
    S.view = 'spell';
    const page = h('article', { class: 'page paper' }, h('h1', { text: 'Spell check' }));
    page.append(h('p', { class: 'note', text: 'Open a document or paste text, then check it against the library\u2019s word list. Nothing is uploaded: the check runs in your browser. Supported files: Word (.docx, and .doc as best effort), PDF with a text layer, PowerPoint (.pptx), Excel (.xlsx), OpenDocument (.odt, .odp, .ods), EPUB, RTF, HTML, email (.eml), and plain text (.txt, .md, .csv, .json, .xml). Corrected text can be copied or saved as a .txt file; the original file is never changed.' }));
    const ta = h('textarea', { id: 'spellText', rows: '12', placeholder: 'Paste or type text here, or open a file\u2026', 'aria-label': 'Text to check', spellcheck: 'false' });
    ta.value = SP.text;
    ta.addEventListener('input', () => { SP.text = ta.value; SP.res = null; const r = $('#spellOut'); if (r) r.replaceChildren(); });
    const file = h('input', { type: 'file', accept: LC.spell.accept, hidden: true, onchange: async () => {
      const f = file.files[0]; if (!f) return;
      try { SP.text = await LC.spell.readFile(f); SP.name = f.name; SP.res = null; showSpell(); toast('Opened ' + f.name); } catch (err) { toast(err.message || 'Could not read that file'); }
      file.value = '';
    } });
    const opt = (k, label) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: SP.opts[k] ? true : false, onchange: ev => { SP.opts[k] = ev.target.checked; store.set('spellopts', SP.opts); if (SP.res) { spellRun(true); drawSpell(); } } }), ' ' + label);
    ta.addEventListener('dragover', ev => ev.preventDefault());
    ta.addEventListener('drop', async ev => { const f = ev.dataTransfer.files[0]; if (!f) return; ev.preventDefault(); try { SP.text = await LC.spell.readFile(f); SP.name = f.name; SP.res = null; showSpell(); } catch (err) { toast(err.message); } });
    page.append(h('div', { class: 'count' }, h('button', { class: 'btn', type: 'button', text: 'Open a file\u2026', onclick: () => file.click() }), file, ' ',
      h('button', { class: 'btn', type: 'button', text: 'Check spelling', onclick: () => { SP.text = ta.value; spellRun(); drawSpell(); } }), ' ',
      h('button', { class: 'chip', type: 'button', text: 'Copy text', onclick: () => copyText(ta.value, 'Text copied') }), ' ',
      h('button', { class: 'chip', type: 'button', text: 'Save as .txt', onclick: () => download((SP.name ? SP.name.replace(/\.[^.]+$/, '') : 'document') + '-checked.txt', ta.value, 'text/plain') }), ' ',
      h('button', { class: 'chip', type: 'button', text: 'Save as PDF', title: 'Opens the print dialog: choose Save as PDF', onclick: () => {
        const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups to save as PDF');
        w.document.write('<!doctype html><meta charset="utf-8"><title>' + (SP.name || 'document').replace(/[<&]/g, '') + '</title><pre style="font:12pt/1.5 Georgia,serif;white-space:pre-wrap;margin:2cm"></pre>');
        w.document.querySelector('pre').textContent = ta.value; w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
      } }), ' ',
      h('button', { class: 'chip', type: 'button', text: 'Clear', onclick: () => { SP.text = ''; SP.name = ''; SP.res = null; showSpell(); } })));
    page.append(h('div', { class: 'count' }, opt('caps', 'Ignore ALL-CAPS words'), ' \u00b7 ', opt('cap', 'Ignore Capitalised words (names)'), ' \u00b7 ', opt('strict', 'Stricter: flag words with no definition'), SP.name ? ' \u00b7 File: ' + SP.name : ''));
    page.append(ta, h('div', { id: 'spellOut' }));
    setView(page); setSub(null);
    $('#rightTitle').textContent = 'Thesaurus';
    syncRibbon(); updateStatus();
    if (SP.res) drawSpell();
  }
  function drawSpell() {
    const out = $('#spellOut'); if (!out) return;
    const ta = $('#spellText'); if (ta) ta.value = SP.text;
    const R = SP.res, iss = R.issues;
    const distinct = new Map(); iss.forEach(i => distinct.set(i.n, (distinct.get(i.n) || 0) + 1));
    out.replaceChildren();
    out.append(h('div', { class: 'count', text: R.words.toLocaleString() + ' words checked \u00b7 ' + iss.length.toLocaleString() + ' possible misspelling' + (iss.length === 1 ? '' : 's') + ' (' + distinct.size.toLocaleString() + ' different)' }));
    if (!iss.length) { out.append(h('p', { class: 'empty', text: 'No misspellings found.' })); return; }
    let at = iss.findIndex(i => i.start >= SP.pos); if (at < 0) at = 0;
    const cur = iss[at];
    const after = () => { spellRun(true); drawSpell(); };
    const line0 = SP.text.lastIndexOf('\n', cur.start - 1) + 1;
    const from = Math.max(line0, cur.start - 60);
    let to = SP.text.indexOf('\n', cur.end); if (to < 0) to = SP.text.length; to = Math.min(to, cur.end + 60);
    const sugs = LC.spell.suggest(cur.w, 8);
    const custom = h('input', { type: 'text', value: cur.w, 'aria-label': 'Change to', size: '18' });
    const card = h('div', { class: 'rcard spell' }, h('div', { style: 'flex:1;min-width:0' },
      h('h3', null, h('mark', { text: cur.w }), ' ', h('span', { class: 'note', text: (at + 1) + ' of ' + iss.length + (distinct.get(cur.n) > 1 ? ' \u00b7 appears ' + distinct.get(cur.n) + ' times' : '') })),
      h('p', { class: 'ctx' }, (from > line0 ? '\u2026' : '') + SP.text.slice(from, cur.start), h('mark', { text: SP.text.slice(cur.start, cur.end) }), SP.text.slice(cur.end, to) + (to < SP.text.length && SP.text[to] !== '\n' ? '\u2026' : '')),
      h('div', { class: 'sugs' }, sugs.length ? sugs.map(s => { const sh = LC.spell.applyCase(s, cur.w); return h('button', { class: 'chip', type: 'button', title: 'Change this one to \u201c' + sh + '\u201d (Shift-click: change all)', text: sh, onclick: ev => { if (ev.shiftKey) { const n = spellChangeAll(cur, s); toast(n + ' changed'); } else spellReplace(cur, sh); after(); } }); }) : h('span', { class: 'note', text: 'No suggestions.' })),
      h('div', { class: 'row' }, custom, h('button', { class: 'chip', type: 'button', text: 'Change', onclick: () => { if (custom.value) { spellReplace(cur, custom.value); after(); } } }), h('button', { class: 'chip', type: 'button', text: 'Change all', onclick: () => { if (custom.value) { const n = spellChangeAll(cur, custom.value === LC.spell.applyCase(custom.value.toLowerCase(), cur.w) ? custom.value.toLowerCase() : custom.value); toast(n + ' changed'); after(); } } })),
      h('div', { class: 'row' },
        h('button', { class: 'chip', type: 'button', text: 'Ignore', onclick: () => { SP.pos = cur.end; after(); } }),
        h('button', { class: 'chip', type: 'button', text: 'Ignore all', onclick: () => { SP.ignore.add(cur.n); after(); } }),
        h('button', { class: 'chip', type: 'button', text: 'Add to my dictionary', title: 'Always treat this as correct', onclick: () => { SP.mine.add(cur.n); saveMine(); toast('Added \u201c' + cur.n + '\u201d'); after(); } }),
        h('button', { class: 'chip', type: 'button', text: 'Look up', onclick: () => lookup(sugs[0] || cur.n) }))));
    out.append(card);
    const details = h('details', { class: 'rtrans', open: SP.list }, h('summary', { text: 'All ' + distinct.size + ' different words' }));
    details.addEventListener('toggle', () => { SP.list = details.open; });
    const rows = [...distinct.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 500);
    details.append(h('table', { class: 'rtable' }, h('tbody', null, rows.map(([n, c]) => h('tr', { onclick: () => { SP.pos = iss.find(i => i.n === n).start; drawSpell(); } }, h('td', { text: n }), h('td', { text: c + '\u00d7' }), h('td', { text: LC.spell.suggest(n, 3).join(', ') }))))));
    out.append(details);
    if (SP.mine.size) out.append(h('p', { class: 'note' }, 'My dictionary: ' + SP.mine.size + ' word' + (SP.mine.size === 1 ? '' : 's') + '. ', h('button', { class: 'chip', type: 'button', text: 'Clear my dictionary', onclick: () => { if (confirm('Forget the ' + SP.mine.size + ' words you added?')) { SP.mine.clear(); saveMine(); spellRun(true); drawSpell(); } } })));
  }

  // ---------------------------------------------------------------- export and backup
  const BACKUP_KEYS = [['settings', 'Settings'], ['lists', 'Word lists'], ['user', 'My records'], ['mydict', 'Spell-check dictionary'], ['recent', 'Recent words'], ['spellopts', 'Spell-check options']];
  function backupObject() {
    const o = { app: 'librarycraft-backup', version: 1, made: new Date().toISOString() };
    BACKUP_KEYS.forEach(([k]) => { o[k] = store.get(k, null); });
    return o;
  }
  function restoreBackup(o) {
    if (!o || o.app !== 'librarycraft-backup') throw new Error('That file is not a LibraryCraft backup.');
    let n = 0;
    if (o.user && typeof o.user === 'object') { Object.keys(o.user).forEach(w => { if (o.user[w] && typeof o.user[w] === 'object') { S.user[w] = o.user[w]; n++; } }); saveUser(); }
    if (o.lists && typeof o.lists === 'object') { Object.keys(o.lists).forEach(l => { const mine = S.lists[l] || []; S.lists[l] = [...new Set([...mine, ...(Array.isArray(o.lists[l]) ? o.lists[l] : [])])]; }); saveLists(); }
    if (Array.isArray(o.mydict)) { o.mydict.forEach(w => SP.mine.add(w)); saveMine(); }
    if (Array.isArray(o.recent)) { S.recent = [...new Set([...S.recent, ...o.recent])].slice(0, 50); store.set('recent', S.recent); }
    if (o.settings && typeof o.settings === 'object') { Object.assign(S.set, o.settings); saveSet(); }
    if (o.spellopts && typeof o.spellopts === 'object') { Object.assign(SP.opts, o.spellopts); store.set('spellopts', SP.opts); }
    return n;
  }
  // ---- your LibraryCraft things follow your Craft account: the same document as a backup file, kept in AccountCraft as
  // data/librarycraft/state (one format for the file, the browser and the account). Logging in merges it into this browser.
  const ACCT_APP = 'librarycraft', ACCT_KEY = 'state';
  let acctTimer = 0, acctPulling = false;
  onStore = (k) => {
    if (acctPulling || !BACKUP_KEYS.some(x => x[0] === k) || !(window.CraftAccount && window.CraftAccount.user && window.CraftAccount.user())) return;
    clearTimeout(acctTimer); acctTimer = setTimeout(() => { window.CraftAccount.put(ACCT_APP, ACCT_KEY, backupObject()).catch(() => { /* offline: the next change tries again */ }); }, 1500);
  };
  async function acctPull() {
    if (!(window.CraftAccount && window.CraftAccount.user && window.CraftAccount.user())) return;
    acctPulling = true;
    try { const o = await window.CraftAccount.get(ACCT_APP, ACCT_KEY); if (o && o.app === 'librarycraft-backup') { restoreBackup(o); renderLeft(); updateStatus(); } }
    catch (e) { /* the account server is away: keep working in this browser */ }
    finally { acctPulling = false; }
    onStore('settings');   // and send back the merged whole
  }
  let acctWho = '';
  const acctCheck = () => { const u = window.CraftAccount && window.CraftAccount.user && window.CraftAccount.user(); const id = (u && u.id) || ''; if (id && id !== acctWho) acctPull(); acctWho = id; };
  window.addEventListener('craft-account', acctCheck); window.addEventListener('load', acctCheck);
  const csvCell = v => { v = String(v == null ? '' : v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const stamp = () => new Date().toISOString().slice(0, 10);
  function downloadBlob(name, parts, type) {
    const a = h('a', { href: URL.createObjectURL(new Blob(parts, { type: type || 'text/plain' })), download: name });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function exportHeadwords(withFlags) {
    const names = Object.keys(LC.F), parts = [], n = LC.count();
    let chunk = withFlags ? 'word,sources\n' : '';
    for (let i = 0; i < n; i++) {
      if (withFlags) { const f = LC.flagsAt(i); chunk += csvCell(LC.wordAt(i)) + ',' + names.filter(k => f & LC.F[k]).join(' ') + '\n'; } else chunk += LC.wordAt(i) + '\n';
      if (chunk.length > 1e6) { parts.push(chunk); chunk = ''; }
    }
    parts.push(chunk);
    downloadBlob('librarycraft-headwords-' + stamp() + (withFlags ? '.csv' : '.txt'), parts, withFlags ? 'text/csv' : 'text/plain');
    toast(n.toLocaleString() + ' headwords exported');
  }
  async function exportReference(cat, fmt) {
    await loadRef();
    let rows;
    if (cat === 'tech') rows = REF.tech.map(r => [r[0], r[1]]);
    else if (cat === 'emoji') rows = REF.emoji.items.map(r => [r[0], r[1], REF.emoji.groups[r[2]], r[3] || '', r[4] || '']);
    else rows = (REF.chat[cat] || []).map(r => [r[0], r[1]]);
    const head = cat === 'emoji' ? ['emoji', 'name', 'group', 'note', 'shortcode'] : ['term', 'meaning'];
    if (fmt === 'json') downloadBlob('librarycraft-' + cat + '-' + stamp() + '.json', [JSON.stringify(rows.map(r => Object.fromEntries(head.map((k, i) => [k, r[i]]))), null, 1)], 'application/json');
    else downloadBlob('librarycraft-' + cat + '-' + stamp() + '.csv', [head.join(',') + '\n' + rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n'], 'text/csv');
  }
  const exportBase = () => authBase().replace(/auth\.php$/, 'export.php');

  async function showExport() {
    S.view = 'export';
    const page = h('article', { class: 'page paper' }, h('h1', { text: 'Export and backup' }));
    setView(page); setSub(null);
    $('#rightTitle').textContent = 'Thesaurus';
    syncRibbon(); updateStatus();
    const btn = (text, fn, title) => h('button', { class: 'chip', type: 'button', text, title: title || text, onclick: fn });
    const nMine = Object.keys(S.user).length;

    page.append(h('h2', { text: '1. Your own work (kept in this browser)' }),
      h('p', { class: 'note', text: 'Your records, lists, spell-check words and settings live in this browser only. Make a backup file now and then, and keep it somewhere safe. Restoring adds your records and list words back without deleting anything you have now.' }),
      h('div', { class: 'count' }, h('button', { class: 'btn', type: 'button', text: 'Full backup (.json)', onclick: () => { download('librarycraft-backup-' + stamp() + '.json', JSON.stringify(backupObject(), null, 1), 'application/json'); toast('Backup saved'); } }), ' ',
        h('button', { class: 'btn', type: 'button', text: 'Restore from a backup\u2026', onclick: () => {
          const i = h('input', { type: 'file', accept: '.json,application/json', onchange: async () => {
            try { const n = restoreBackup(JSON.parse(await i.files[0].text())); toast('Restored (' + n + ' records)'); showExport(); } catch (err) { toast(err.message || 'Could not restore that file'); }
          } }); i.click();
        } })),
      h('div', { class: 'count' }, 'Parts: ', btn('Records (' + nMine + ') JSON', () => ACT.exportUser()), ' ', btn('Records SQL', () => ACT.exportUserSql()), ' ',
        btn('Lists JSON', () => download('librarycraft-lists-' + stamp() + '.json', JSON.stringify(S.lists, null, 1), 'application/json')), ' ',
        btn('Spell-check words (' + SP.mine.size + ')', () => download('librarycraft-my-dictionary.txt', [...SP.mine].sort().join('\n') + '\n', 'text/plain'))));

    page.append(h('h2', { text: '2. Library sections (made in the browser, works offline)' }),
      h('div', { class: 'count' }, 'Headwords: ', btn('All words (.txt)', () => exportHeadwords(false)), ' ', btn('Words with their sources (.csv)', () => exportHeadwords(true))),
      h('div', { class: 'count' }, 'Word lists: ', Object.keys(LC.listNames).map(k => [btn(LC.listNames[k].replace(' (extra words)', ''), () => { const set = [...LC.listSet(k)].sort(); if (!set.length) return toast('That list is not loaded yet'); download('librarycraft-' + k + '.txt', set.join('\n') + '\n', 'text/plain'); }), ' ']).flat()),
      h('div', { class: 'count' }, 'Reference: ', [...REF_CATS.filter(([k]) => k !== 'urban').map(([k, l]) => [btn(l, () => exportReference(k, 'csv').catch(() => toast('Reference data not found')), l + ' as CSV'), ' ']).flat()]));

    const dbBox = h('div', null, h('p', { class: 'note', text: 'Checking the server\u2026' }));
    page.append(h('h2', { text: '3. The whole database (from the server)' }), dbBox);
    const base = exportBase();
    try {
      const r = await fetch(base + '?action=list', { credentials: 'include', cache: 'no-store' });
      if (r.status === 401) { dbBox.replaceChildren(h('p', { class: 'note', text: 'Sign in as an admin (Data \u203a Account & users) to export the database.' }), btn('Open Account & users', () => ACT.account())); }
      else {
        const j = await r.json();
        if (!j.ok) throw new Error('no list');
        const total = j.tables.reduce((a, t) => a + t.rows, 0);
        dbBox.replaceChildren(
          h('p', { class: 'note', text: 'Database: ' + j.db + ', ' + j.tables.length + ' sections, ' + total.toLocaleString() + ' rows. SQL files restore the same engine (mysql < file.sql for MariaDB/MySQL, sqlite3 library.db < file.sql for SQLite). User accounts and password hashes are never exported.' }),
          h('div', { class: 'count' }, h('a', { class: 'btn', href: base + '?action=all', text: 'Everything (.sql.gz)' }), ' ', h('a', { class: 'chip', href: base + '?action=all&gz=0', text: 'Everything (.sql, large)' })),
          h('table', { class: 'rtable' }, h('thead', null, h('tr', null, ['Section', 'Rows', 'Download'].map(t => h('th', { text: t })))),
            h('tbody', null, j.tables.map(t => h('tr', null, h('td', null, h('b', { text: t.label }), h('br'), h('span', { class: 'note', text: t.about })), h('td', { text: t.rows.toLocaleString() }),
              h('td', { style: 'white-space:nowrap' }, ['csv', 'sql', 'jsonl'].map(f => [h('a', { class: 'chip', href: base + '?action=table&name=' + t.table + '&format=' + f + (t.rows > 100000 ? '&gz=1' : ''), text: f.toUpperCase() + (t.rows > 100000 ? '.gz' : '') }), ' ']).flat())))))) ;
      }
    } catch (err) {
      dbBox.replaceChildren(h('p', { class: 'note', text: 'No server database is available here, so the database can\u2019t be exported from this page. The built-in files are the backup:' }));
      const files = [['data/librarycraft.db', 'Whole library as a SQLite file'], ['data/sql/librarycraft_full.sql.gz', 'Whole library as a MariaDB/MySQL SQL file (gzipped)'], ['data/sql/schema.sql', 'Table definitions'], ['data/index.js', 'Word index'], ['ref/ref.js', 'Reference lists']];
      const ul = h('ul', { class: 'note' }); dbBox.append(ul);
      files.forEach(([f, d]) => fetch(f, { method: 'HEAD' }).then(r => { if (r.ok) ul.append(h('li', null, h('a', { href: f, download: '', text: f }), ' \u2014 ' + d)); }).catch(() => { /* not present */ }));
    }
  }

  // ---------------------------------------------------------------- speech: phonemes, SSML, tone, AI input
  const SPK = { out: 'sam', lang: 'en-US', phonemes: 'hard', target: '', result: '', sents: null, ipa: new Map(), busy: false, playing: false,
    to: 'en', style: '', tone: { urgency: 0, formality: '', confidence: '', warmth: '' }, fmt: 'txt', useAI: false, doc: null };
  const SPK_OUT = [['sam', 'SAM phonemes'], ['ssml', 'SSML'], ['ipa', 'IPA text'], ['ai', 'For AI'], ['translate', 'Translate'], ['tone', 'Tone only'], ['text', 'Text only']]
    .concat(Object.entries(LC.docexport.ENCODERS).map(([k, v]) => [k, v.label]));
  const SPK_ICON = { sam: 'SAM', ssml: '</>', ipa: '\u0283', ai: 'AI', translate: '\u6587', tone: '\u266a', text: 'Txt', morse: '-.-', binary: '01', hex: '0x', base64: 'B64', rot13: 'R13' };
  const isViewSpeech = () => S.view === 'speech' || S.view === 'convert';
  function speechExport(fmt, pdf) {
    if (!SPK.doc) return toast('Build first');
    const d = Object.assign({}, SPK.doc, { text: $('#spkOut').value });
    if (pdf) {
      const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups to save as PDF');
      w.document.write(LC.docexport.toHTML(d)); w.document.close(); w.focus(); setTimeout(() => w.print(), 300); return;
    }
    download(LC.docexport.filename(d, fmt), LC.docexport.format(d, fmt), LC.docexport.FORMATS[fmt].type);
  }
  async function loadPhonemes(words, uk, progress) {
    const map = SPK.ipa, todo = words.filter(w => !map.has(w + (uk ? '|uk' : '')));
    let i = 0, done = 0;
    const worker = async () => {
      while (i < todo.length) {
        const w = todo[i++];
        try { const e = await LC.entry(w); const p = e && e.p && (uk ? e.p[3] : e.p[0]); if (p) map.set(w + (uk ? '|uk' : ''), p); } catch (er) { /* no pronunciation */ }
        if (++done % 20 === 0) progress(done, todo.length);
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    progress(todo.length, todo.length);
    const view = new Map();
    words.forEach(w => { const p = map.get(w + (uk ? '|uk' : '')); if (p) view.set(w, p); });
    return view;
  }
  async function buildSpeech() {
    const ta = $('#spellText'); if (ta) SP.text = ta.value;
    const status = $('#spkStatus'), box = $('#spkOut');
    if (!SP.text.trim()) { toast('Add some text first'); return; }
    SPK.busy = true;
    status.textContent = 'Preparing the text\u2026';
    const tone = Object.assign({}, SPK.tone, { urgency: Number(SPK.tone.urgency) || 0 });
    const conv = await LC.translate.run(SP.text, { to: SPK.to, style: SPK.style, tone, useAI: SPK.useAI, onProgress: m => { const s = $('#spkStatus'); if (s) s.textContent = m; } });
    const lg = LC.translate.byCode(SPK.to);
    SPK.target = lg && SPK.to !== 'en' ? lg.name : '';
    if (SPK.to !== 'en' && SPK.out === 'sam') conv.notes.push('SAM is English-only, so these pronunciations are guessed by rule.');
    const convNote = [conv.provider === 'ai' ? 'Written by your AI service.' : '', conv.changes.length ? conv.changes.length + ' tone/style change' + (conv.changes.length === 1 ? '' : 's') + (conv.changes.length <= 8 ? ': ' + conv.changes.map(c => (c.from || '+') + ' \u2192 ' + (c.to || '\u2205')).join(', ') : '') + '.' : ''].concat(conv.notes).filter(Boolean).join(' ');
    const sents = LC.speech.analyze(conv.text);
    SPK.sents = sents;
    let ipa = new Map();
    const need = ['sam', 'ai', 'translate'].includes(SPK.out) ? 'all' : SPK.phonemes;
    const encOut = !!LC.docexport.ENCODERS[SPK.out];
    if (SPK.out !== 'tone' && SPK.out !== 'text' && !encOut && need !== 'none') {
      const words = LC.speech.wordsToLookup(sents, need);
      status.textContent = 'Looking up ' + words.length.toLocaleString() + ' pronunciations\u2026';
      ipa = await loadPhonemes(words, SPK.lang === 'en-GB', (d, n) => { status.textContent = 'Looking up pronunciations: ' + d + ' of ' + n; });
    }
    const o = { lang: SPK.lang, phonemes: SPK.phonemes, comments: true, target: SPK.target };
    let samNote = '';
    if (SPK.out === 'sam') { const r = LC.speech.toSAM(sents, ipa, { comments: true }); SPK.result = r.text; samNote = r.guessed.length ? ' ' + r.guessed.length + ' words had no stored pronunciation and were guessed by rule.' : ''; }
    else if (SPK.out === 'text') SPK.result = conv.text;
    else if (encOut) SPK.result = LC.docexport.encode(SPK.out, conv.text);
    else SPK.result = SPK.out === 'ssml' ? LC.speech.toSSML(sents, ipa, o) : SPK.out === 'ipa' ? LC.speech.toIPAText(sents, ipa)
      : SPK.out === 'ai' ? LC.speech.toAIPackage(sents, ipa, Object.assign({ purpose: 'ai', sam: true }, o)) : SPK.out === 'translate' ? LC.speech.toAIPackage(sents, ipa, Object.assign({ purpose: 'translate', sam: true }, o))
      : (() => { const pf = LC.speech.profile(sents); return 'Overview\n- intents: ' + pf.intents.join(', ') + '\n- sentiment: ' + pf.sentiment + '\n- register: ' + pf.register + '\n\n' + sents.map((s, i) => (i + 1) + '. ' + s.text + '\n   intent: ' + s.intent + '; feeling: ' + s.attitude.sentiment + '; tone: ' + (s.tone.tags.join(', ') || 'neutral') + '\n').join(''); })();
    SPK.busy = false;
    SPK.doc = { text: SPK.result, title: SP.name || 'document', lang: SPK.to, encoding: SPK.out === 'text' ? 'text' : SPK.out,
      settings: { language: SPK.to, style: SPK.style, tone, output: SPK.out }, provider: conv.provider };
    status.textContent = sents.length + ' sentence' + (sents.length === 1 ? '' : 's') + ', ' + ipa.size.toLocaleString() + ' words with a phoneme.' + samNote + (convNote ? ' ' + convNote : '');
    box.value = SPK.result;
    drawTone();
  }
  function drawTone() {
    const t = $('#spkTone'); if (!t || !SPK.sents) return;
    t.replaceChildren(h('table', { class: 'rtable' }, h('thead', null, h('tr', null, ['#', 'Sentence', 'Intent', 'Feeling', 'Tone', 'Speed', 'Pitch'].map(x => h('th', { text: x })))),
      h('tbody', null, SPK.sents.slice(0, 300).map((s, i) => h('tr', null, h('td', { text: String(i + 1) }), h('td', { text: s.text.replace(/[\uE000\uE001]/g, '') }), h('td', { text: s.intent }), h('td', { text: s.attitude.sentiment + (s.attitude.certainty ? ', ' + s.attitude.certainty : '') }), h('td', { text: s.tone.tags.join(', ') || 'neutral' }),
        h('td', { text: (s.tone.rate > 0 ? '+' : '') + s.tone.rate + '%' }), h('td', { text: (s.tone.pitch > 0 ? '+' : '') + s.tone.pitch + '%' }))))));
  }
  function speakDoc() {
    if (!('speechSynthesis' in window)) return toast('This browser has no speech voice');
    speechSynthesis.cancel();
    if (SPK.playing) { SPK.playing = false; return; }
    const ta = $('#spellText'); if (ta) SP.text = ta.value;
    const sents = LC.speech.analyze(SP.text); if (!sents.length) return toast('Add some text first');
    const voices = speechSynthesis.getVoices(), v = voices.find(x => x.lang === SPK.lang) || voices.find(x => x.lang.startsWith(SPK.lang.slice(0, 2)));
    SPK.playing = true; toast('Reading aloud\u2026');
    sents.forEach((s, i) => {
      const u = new SpeechSynthesisUtterance(s.text.replace(/[\uE000\uE001*_]/g, '')), q = LC.speech.speakParams(s.tone);
      u.lang = SPK.lang; if (v) u.voice = v; u.rate = q.rate; u.pitch = q.pitch; u.volume = q.volume;
      if (i === sents.length - 1) u.onend = () => { SPK.playing = false; };
      speechSynthesis.speak(u);
    });
  }
  function showSpeech(mode) {
    if (mode) SPK.mode = mode;
    const conv = SPK.mode === 'convert';
    S.view = conv ? 'convert' : 'speech';
    const page = h('article', { class: 'page paper' }, h('h1', { text: conv ? 'Convert a document' : 'Speech and tone' }));
    if (conv) page.append(h('p', { class: 'note', text: 'Open or paste a document, pick a target language, a style and tone, and an output form (plain text, SAM, SSML, IPA, Morse, binary, hex, Base64, ROT13), then Build and save it. Offline, translation is a word-by-word gloss; turn on the optional AI service below for full translation.' }));
    else page.append(h('p', { class: 'note', text: 'Turn a document into speech-ready forms. Each sentence is read for tone (questions, excitement, emphasis, hesitation, sarcasm, laughter) and unusual words get their phonemes from the library\u2019s pronunciation data. Output as SSML (for speech engines), an IPA transcription, or a package for an AI to read, understand or translate. Everything is made on this page; nothing is sent anywhere. Read aloud uses your device voice with each sentence\u2019s speed and pitch adjusted.' }));
    const ta = h('textarea', { id: 'spellText', rows: '9', placeholder: 'Paste or type text here, or open a file\u2026', 'aria-label': 'Text to process', spellcheck: 'false' }); ta.value = SP.text;
    ta.addEventListener('input', () => { SP.text = ta.value; });
    const file = h('input', { type: 'file', accept: LC.spell.accept, hidden: true, onchange: async () => {
      const f = file.files[0]; if (!f) return;
      try { SP.text = await LC.spell.readFile(f); SP.name = f.name; showSpeech(); } catch (err) { toast(err.message || 'Could not read that file'); } file.value = '';
    } });
    const sel = (label, key, opts) => { const el = h('select', { 'aria-label': label, onchange: () => { SPK[key] = el.value; } }, opts.map(([v, l]) => h('option', { value: v, text: l }))); el.value = SPK[key]; return h('label', null, label + ' ', el); };
    const selMap = (label, get, set, opts) => { const el = h('select', { 'aria-label': label, onchange: () => set(el.value) }, opts.map(([v, l]) => h('option', { value: v, text: l }))); el.value = get(); return h('label', null, label + ' ', el); };
    const toneSel = (label, k, opts) => selMap(label, () => String(SPK.tone[k]), v => { SPK.tone[k] = v; }, opts);
    const aiCfg = LC.translate.getConfig(); SPK.useAI = aiCfg.enabled !== false;
    const aiField = (k, label, ph, type) => h('label', null, label + ' ', h('input', { type: type || 'text', value: aiCfg[k] || '', placeholder: ph, 'aria-label': label, size: '26', autocomplete: 'off', oninput: ev => { const c = LC.translate.getConfig(); c[k] = ev.target.value.trim(); LC.translate.setConfig(c); } }));
    const exportDoc = speechExport;
    page.append(h('div', { class: 'count' }, h('button', { class: 'btn', type: 'button', text: 'Open a file\u2026', onclick: () => file.click() }), file, ' ', h('button', { class: 'chip', type: 'button', text: 'Clear', onclick: () => { SP.text = ''; SP.name = ''; SPK.result = ''; SPK.sents = null; SPK.doc = null; showSpeech(); } }), SP.name ? ' File: ' + SP.name : ''), ta,
      h('div', { class: 'form' }, h('div', { class: 'row' },
        sel('Output', 'out', SPK_OUT), sel('Voice / IPA', 'lang', [['en-US', 'US English'], ['en-GB', 'UK English']]),
        sel('Phonemes for', 'phonemes', [['hard', 'uncommon words'], ['all', 'every word'], ['none', 'no words']]),
        selMap('Language', () => SPK.to, v => { SPK.to = v; }, LC.translate.LANGS.map(l => [l.code, l.name + (l.code !== 'en' && !l.pack ? ' (AI only)' : '')]))),
        h('div', { class: 'row' },
          selMap('Style', () => SPK.style, v => { SPK.style = v; }, [['', 'Unchanged']].concat(Object.entries(LC.style.STYLES).map(([k, s]) => [k, s.label]))),
          toneSel('Urgency', 'urgency', [['0', 'None'], ['1', 'Soon'], ['2', 'Urgent'], ['3', 'Critical']]),
          toneSel('Formality', 'formality', [['', 'Unchanged'], ['formal', 'Formal'], ['casual', 'Casual']]),
          toneSel('Confidence', 'confidence', [['', 'Unchanged'], ['assertive', 'Assertive'], ['hedged', 'Hedged']]),
          toneSel('Warmth', 'warmth', [['', 'Unchanged'], ['warm', 'Warm'], ['direct', 'Direct']]))),
      h('details', { class: 'form' }, h('summary', { text: 'Translation engine: offline, local model or service' }),
        h('p', { class: 'note', text: 'By default (Automatic) short text goes to a free public lookup that needs no download, and longer text or restyling uses a model inside this browser: WebGPU (Qwen2.5 3B) when available, otherwise a no-GPU NLLB translator. The model downloads once on first use and keeps your text on this device (the online lookup does not); if either fails, the offline word-by-word gloss is used. You can instead use Ollama or llama.cpp running on your own computer, a model that runs inside this browser (WebGPU, or the no-GPU option which only translates and downloads a model on first use), or any OpenAI-style service. Only Ollama, llama.cpp and custom addresses receive your text; browser models keep it on this device. Settings, including any key, stay in this browser.' }),
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: aiCfg.online !== false, onchange: ev => { const c = LC.translate.getConfig(); c.online = ev.target.checked; LC.translate.setConfig(c); } }), ' Automatic mode: quick online lookup for short text (sends it to a free public translation service, MyMemory; nothing to download)'),
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: aiCfg.enabled !== false, onchange: ev => { const c = LC.translate.getConfig(); c.enabled = ev.target.checked; LC.translate.setConfig(c); SPK.useAI = ev.target.checked; } }), ' Use this engine (untick for offline rules only)'),
        h('div', { class: 'row' },
          selMap('Engine', () => aiCfg.backend || 'auto', v => {
            const c = LC.translate.getConfig(), b = LC.translate.BACKENDS[v]; c.backend = v;
            c.url = b.url || ''; c.model = b.model || ''; LC.translate.setConfig(c); showSpeech();
          }, Object.entries(LC.translate.BACKENDS).map(([k, b]) => [k, b.label])),
          (['webgpu', 'wasm', 'auto', undefined].includes(aiCfg.backend)) ? null : aiField('url', 'Address', 'chat completions URL'),
          (!aiCfg.backend || aiCfg.backend === 'auto') ? null : aiField('model', 'Model', 'model name'),
          (['webgpu', 'wasm', 'auto', undefined].includes(aiCfg.backend)) ? null : aiField('key', 'Key', 'optional', 'password'))),
      h('div', { class: 'count' }, h('button', { class: 'btn', type: 'button', text: 'Build', onclick: () => buildSpeech() }), ' ',
        h('button', { class: 'btn', type: 'button', text: '\u25b6 Read aloud / Stop', onclick: () => speakDoc() }), ' ',
        h('button', { class: 'chip', type: 'button', text: 'Copy', onclick: () => copyText($('#spkOut').value, 'Copied') }), ' ',
        selMap('Save as', () => SPK.fmt, v => { SPK.fmt = v; }, [['txt', '.txt'], ['md', '.md'], ['html', '.html'], ['json', '.json'], ['ssml', '.ssml']]), ' ',
        h('button', { class: 'chip', type: 'button', text: 'Save', onclick: () => exportDoc(SPK.fmt) }), ' ',
        h('button', { class: 'chip', type: 'button', text: 'Save as PDF', title: 'Opens the print dialog: choose Save as PDF', onclick: () => exportDoc('html', true) })),
      h('p', { class: 'note', id: 'spkStatus' }), h('textarea', { id: 'spkOut', rows: '14', readonly: true, 'aria-label': 'Result', spellcheck: 'false', style: 'width:100%;box-sizing:border-box;font-family:monospace' }), h('div', { id: 'spkTone' }));
    setView(page); setSub(null);
    $('#spkOut').value = SPK.result; drawTone();
    $('#rightTitle').textContent = 'Thesaurus';
    syncRibbon(); updateStatus();
  }

  // ---------------------------------------------------------------- reference material (kept apart from the dictionary)
  let REF = null;
  LC.ref = o => { REF = o; };
  const REF_CATS = [['chat', 'Chat & texting'], ['slang', 'Slang'], ['email', 'Email & work'], ['social', 'Social media'], ['gaming', 'Gaming'], ['emoticon', 'Emoticons'], ['emoji', 'Emoji'], ['tech', 'Computing & AI'], ['roget', 'Roget concepts'], ['urban', 'Urban slang']];
  const REF_BLURB = {
    chat: 'Abbreviations and short forms used in texts and chats.', slang: 'Slang and internet language.', email: 'Phrases, jargon and abbreviations common in email and at work.',
    social: 'Terms used on social networks.', gaming: 'Terms used by gamers.', emoticon: 'Text-only faces and symbols made from keyboard characters.',
    emoji: 'Every standard emoji with its official name, plus notes on how people actually use the popular ones.', tech: 'Words used in computer science, programming, development and AI.', roget: 'The 837 numbered concepts of Roget\u2019s 21st Century Thesaurus, each with the words filed under it (private copy). Entries in the Roget section link here.', urban: 'User-written definitions from Urban Dictionary: the best-voted entry for about 112,000 popular words and phrases. Often crude, biased or simply wrong, so treat it as slang colour, not authority.'
  };
  function loadRef() {
    if (REF) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script'); s.charset = 'utf-8'; s.src = 'ref/ref.js?v=' + (window.LC_V || '1');
      s.onload = () => res(); s.onerror = () => rej(new Error('ref/ref.js missing'));
      document.head.append(s);
    });
  }
  function refRows(cat) {
    if (cat === 'tech') return REF.tech;
    return REF.chat[cat] || [];
  }
  const URBAN = {};
  LC.refUrban = (b, rows) => { URBAN[b] = rows; };
  function loadUrban(b) {
    return new Promise((res, rej) => {
      const s = document.createElement('script'); s.charset = 'utf-8'; s.src = 'ref/urban/' + b + '.js?v=' + (window.LC_V || '1');
      s.onload = () => res(); s.onerror = () => rej(new Error('missing'));
      document.head.append(s);
    });
  }
  let refMap = null;
  function refLookup() {
    if (refMap) return refMap;
    const m = { exact: new Map(), lower: new Map(), emoji: new Map(), maxWords: 1 };
    ['emoticon', 'chat', 'slang', 'social', 'gaming', 'email'].forEach(cat => (REF.chat[cat] || []).forEach(([t, d]) => {
      if (!m.exact.has(t)) m.exact.set(t, d);
      const lo = t.toLowerCase();
      if (cat !== 'emoticon' && !m.lower.has(lo)) m.lower.set(lo, d);
      m.maxWords = Math.max(m.maxWords, lo.split(' ').length);
    }));
    REF.emoji.items.forEach(([e, name, g, note, code]) => { m.emoji.set(e.replace(/\ufe0f/g, ''), note ? name + ' \u2014 ' + note : name); if (code) m.exact.set(code, e + ' ' + name); });
    return (refMap = m);
  }
  function explainText(text) {
    const m = refLookup(), out = h('div', { class: 'out' }), found = [];
    const toks = text.split(/(\s+)/);
    const stripP = w => w.replace(/^[("'\u201c\u2018]+|[.,;:!?)"'\u201d\u2019]+$/g, '');
    const piece = (tok, mean) => { found.push([tok, mean]); out.append(h('span', { class: 'rf', title: mean }, tok), h('span', { class: 'rm', text: '[' + mean.replace(/\.$/, '') + ']' })); };
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (!t) continue;
      if (/^\s+$/.test(t)) { out.append(t); continue; }
      let done = false;
      for (let n = Math.min(m.maxWords, 4); n >= 2 && !done; n--) {
        const parts = []; let j = i;
        while (j < toks.length && parts.length < n) { if (!/^\s+$/.test(toks[j])) parts.push(toks[j]); j++; }
        if (parts.length < n) continue;
        const phrase = stripP(parts.join(' ').toLowerCase());
        if (m.lower.has(phrase)) { piece(parts.join(' '), m.lower.get(phrase)); i = j - 1; done = true; }
      }
      if (done) continue;
      const bare = stripP(t);
      const whole = m.exact.get(t);
      if (whole) { piece(t, whole); continue; }
      const hit = m.exact.get(bare) || m.lower.get(bare.toLowerCase());
      if (hit) { const at = t.indexOf(bare); out.append(t.slice(0, at)); piece(bare, hit); out.append(t.slice(at + bare.length)); continue; }
      let handled = false;
      if (/[^\x00-\u2fff]|[\u2600-\u27bf]/.test(t)) {
        const segs = typeof Intl !== 'undefined' && Intl.Segmenter ? Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t), s => s.segment) : Array.from(t);
        segs.forEach(g => { const k = g.replace(/\ufe0f/g, ''); if (m.emoji.has(k)) { piece(g, m.emoji.get(k)); handled = true; } else out.append(g); });
        if (handled) continue;
        continue;
      }
      out.append(t);
    }
    return { out, found };
  }
  function showRef() {
    S.view = 'ref';
    const R = S.ref;
    const draw = () => {
      const cat = R.cat, isEmoji = cat === 'emoji';
      const q = R.q.trim().toLowerCase();
      const isUrban = cat === 'urban';
      if (isUrban && !R.letter) R.letter = 'A';
      if (isUrban && !URBAN[R.letter]) {
        setView(h('article', { class: 'page paper' }, h('h1', { text: 'Urban slang' }), h('p', { class: 'note', text: 'Loading ' + R.letter + '\u2026' })));
        const want = R.letter;
        loadUrban(want).then(() => { if (S.view === 'ref' && R.cat === 'urban' && R.letter === want) draw(); }).catch(() => { setView(h('article', { class: 'page paper' }, h('p', { class: 'empty', text: 'Could not load ref/urban/' + want + '.js.' }))); });
        return;
      }
      let rows = isEmoji ? REF.emoji.items : isUrban ? URBAN[R.letter].map(r => [r[0], r.slice(1).join('  \u2022  ')]) : refRows(cat);
      const g = REF.emoji.groups;
      const counts = {};
      let base = rows;
      if (q) base = isEmoji ? rows.filter(r => r[1].toLowerCase().includes(q) || (r[3] && r[3].toLowerCase().includes(q)) || (r[4] && r[4].toLowerCase().includes(q)) || r[0] === R.q.trim()) : rows.filter(r => r[0].toLowerCase().includes(q) || r[1].toLowerCase().includes(q));
      if (isUrban) Object.assign(counts, REF.urbanCounts || {});
      else if (!isEmoji) base.forEach(r => { const b = bucketOf(r[0]); counts[b] = (counts[b] || 0) + 1; });
      let list = base;
      if (isEmoji) { if (R.group >= 0) list = base.filter(r => r[2] === R.group); }
      else if (R.letter && !isUrban) list = base.filter(r => bucketOf(r[0]) === R.letter);
      const wrap = h('div', null);
      const title = REF_CATS.find(c => c[0] === cat)[1];
      wrap.append(h('h1', { text: title }), h('p', { class: 'note', text: REF_BLURB[cat] + ' This is reference material, kept separate from the dictionary.' }));
      if (R.sel && R.sel.cat === cat) {
        const s = R.sel;
        wrap.append(h('div', { class: 'rcard' }, s.emoji ? h('div', { class: 'big', text: s.term }) : null,
          h('div', { style: 'flex:1' }, h('h3', { text: s.emoji ? s.name : s.term }), h('p', { text: s.meaning }), s.group ? h('p', { class: 'note', text: s.group }) : null),
          h('button', { class: 'chip', type: 'button', text: 'Copy', onclick: () => copyText(s.term, 'Copied') })));
      }
      const info = (isEmoji ? (R.group >= 0 ? g[R.group] + ': ' : 'All groups: ') : (R.letter ? R.letter + ': ' : 'All: ')) + list.length.toLocaleString() + (list.length === 1 ? ' entry' : ' entries') + (q ? ' matching \u201c' + R.q.trim() + '\u201d' : '');
      wrap.append(h('div', { class: 'count' }, info));
      if (isEmoji) {
        const CAP = 600, shown = list.slice(0, CAP);
        wrap.append(h('div', { class: 'egrid' }, shown.map(r => h('button', { type: 'button', title: r[1], 'aria-label': r[1], 'aria-pressed': String(!!(R.sel && R.sel.term === r[0])), text: r[0], onclick: () => { R.sel = { cat, term: r[0], emoji: true, name: r[1], meaning: r[3] || 'Official name: ' + r[1] + '.', group: g[r[2]] + (r[4] ? ' \u00b7 shortcode ' + r[4] : '') }; draw(); } }))));
        if (list.length > CAP) wrap.append(h('p', { class: 'empty', text: 'Showing the first ' + CAP + '. Choose a group or search to narrow it down.' }));
      } else if (list.length) {
        wrap.append(h('table', { class: 'rtable' }, h('tbody', null, list.map(r => h('tr', { class: R.sel && R.sel.cat === cat && R.sel.term === r[0] ? 'sel' : '', onclick: () => { R.sel = { cat, term: r[0], meaning: r[1] }; draw(); } }, h('td', { text: r[0] }), h('td', { text: r[1] }))))));
      } else wrap.append(h('p', { class: 'empty', text: 'Nothing matches.' }));
      // explain box
      const ta = h('textarea', { placeholder: 'Paste or type a message here, for example: "idk tbh lol \ud83d\ude02 brb" \u2014 and see what each shorthand and emoji means.', 'aria-label': 'Text to explain' });
      ta.value = R.text || '';
      const res = h('div', null);
      const go = () => { R.text = ta.value; res.replaceChildren(); if (!ta.value.trim()) return; const r = explainText(ta.value); res.append(r.out, h('p', { class: 'note', text: r.found.length ? r.found.length + ' item' + (r.found.length === 1 ? '' : 's') + ' explained.' : 'Nothing recognised in that text.' })); };
      const trans = h('details', { class: 'rtrans', open: R.text ? true : false }, h('summary', { text: 'What does this message mean? Paste text to explain its shorthand and emoji' }), ta, h('div', { class: 'count' }, h('button', { class: 'chip', type: 'button', text: 'Explain', onclick: go }), ' ', h('button', { class: 'chip', type: 'button', text: 'Clear', onclick: () => { ta.value = ''; R.text = ''; res.replaceChildren(); } })), res);
      wrap.prepend(trans);
      setView(h('article', { class: 'page paper' }, wrap));
      if (R.text) go();
      // sub-bar
      const catBtns = h('div', { class: 'sg', role: 'group', 'aria-label': 'Category' }, h('span', { class: 'sl', text: 'Category' }),
        REF_CATS.map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(cat === k), text: l, onclick: () => { R.cat = k; R.letter = ''; R.group = -1; R.q = ''; showRef(); } })));
      const search = h('input', { type: 'search', placeholder: 'Search this category\u2026', 'aria-label': 'Search reference', value: R.q });
      search.addEventListener('input', () => { R.q = search.value; draw(); const s2 = $('#subbar input[type=search]'); if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); } });
      let sel2;
      if (isEmoji) {
        const allBtn = h('button', { type: 'button', 'aria-pressed': String(R.group < 0), text: 'All', onclick: () => { R.group = -1; draw(); } });
        sel2 = h('div', { class: 'sg', role: 'group', 'aria-label': 'Emoji group' }, h('span', { class: 'sl', text: 'Group' }), allBtn, g.map((n, i) => h('button', { type: 'button', 'aria-pressed': String(R.group === i), text: n, onclick: () => { R.group = i; draw(); } })));
      } else {
        sel2 = h('div', { style: 'display:contents' }, letterGroup('Letter', counts, R.letter, l => { R.letter = R.letter === l && !isUrban ? '' : l; draw(); }));
      }
      setSub(h('div', { style: 'display:contents' }, catBtns, sel2, search));
    };
    draw();
    $('#rightTitle').textContent = 'Thesaurus';
    syncRibbon(); updateStatus();
  }
  async function openRef() {
    try { await loadRef(); } catch (e) { setView(h('article', { class: 'page paper' }, h('h1', { text: 'Reference' }), h('p', { class: 'empty', text: 'The reference data (ref/ref.js) was not found. Run build/build_ref.py.' }))); return; }
    showRef();
  }
  let builtKey = 'ox3';
  function showBuiltIn(key, band) {
    S.view = 'lists'; builtKey = key;
    const data = (LC.listData || {})[key] || {};
    const bands = Object.keys(data);
    band = band && data[band] ? band : '';
    const words = band ? data[band] : bands.reduce((a, b) => a.concat(data[b]), []).sort();
    const title = LC.listNames[key];
    const bandBtns = h('div', { class: 'modes' }, h('button', { type: 'button', 'aria-pressed': String(!band), text: 'All (' + bands.reduce((a, b) => a + data[b].length, 0) + ')', onclick: () => showBuiltIn(key, '') }),
      bands.map(b => h('button', { type: 'button', 'aria-pressed': String(band === b), text: b + ' (' + data[b].length + ')', onclick: () => showBuiltIn(key, b) })));
    setView(h('article', { class: 'page paper' }, h('h1', { text: title }), h('p', { class: 'note', text: LIST_TIP[key] }), bandBtns,
      h('div', { class: 'count' }, words.length + ' words · ', h('button', { class: 'chip', type: 'button', 'data-menu': '1', text: 'Add all to list ▾', onclick: ev => addManyMenu(ev.currentTarget, words) })),
      h('div', { class: 'results' }, words.map(w => h('button', { class: 'chip', type: 'button', 'data-w': w, text: w })))));
    syncRibbon(); updateStatus();
  }
  function showMyList(name) {
    S.view = 'mylist';
    const ws = S.lists[name] || [];
    setView(h('article', { class: 'page paper' }, h('h1', { text: name }), h('div', { class: 'count' }, ws.length + ' words'),
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', text: 'Export text', onclick: () => download(name + '.txt', ws.join('\n') + '\n') }),
        h('button', { class: 'btn', type: 'button', text: 'Export JSON', onclick: () => download(name + '.json', JSON.stringify({ name, words: ws }, null, 1), 'application/json') })),
      ws.length ? h('div', { class: 'results' }, ws.map(w => h('button', { class: 'chip', type: 'button', 'data-w': w, text: w }))) : h('p', { class: 'empty', text: 'This list is empty. Use ☆ Save or "Add to list" on any word.' })));
    syncRibbon(); updateStatus();
  }
  function showData() {
    S.view = 'data';
    const cfg = store.get('backend', { kind: 'static', url: '' });
    const url = h('input', { type: 'text', value: cfg.url || '', placeholder: 'api/api.php (relative) or https://server/librarycraft/api.php', id: 'apiUrl', 'aria-label': 'API address' });
    const status = h('p', { class: 'empty', id: 'apiStatus' });
    const kind = h('select', { id: 'bkind' }, h('option', { value: 'static', text: 'Built-in files (offline, no setup)' }), h('option', { value: 'api', text: 'Server database (MariaDB / MySQL / SQLite through api.php)' }));
    kind.value = cfg.kind;
    const apply = h('button', { class: 'btn', type: 'button', text: 'Test and use', onclick: async () => {
      status.textContent = 'Testing…';
      const c = { kind: kind.value, url: url.value.trim() };
      try {
        if (c.kind === 'api') { const r = await LC.useApi(c.url); status.textContent = 'Connected: ' + r.db + ', ' + fmtN(r.words) + ' words.'; }
        else { await LC.useStatic(); status.textContent = 'Using the built-in files.'; }
        store.set('backend', c); linkCache.clear(); updateStatus(); toast('Data source changed');
      } catch (e) { status.textContent = 'Could not connect: ' + (e.message || e); }
    } });
    const st = LC.stats || {};
    setView(h('article', { class: 'page paper' }, h('h1', { text: 'Data source' }),
      h('p', { class: 'note', text: 'The word index always lives in the browser, so searching stays instant. The data source decides where the full entries come from.' }),
      h('div', { class: 'form' }, h('div', { class: 'row' }, h('label', null, 'Source', kind), h('label', null, 'API address (server only)', url), apply), status),
      h('h2', { text: 'Using a database' }),
      h('p', null, 'The easy way: open ', h('a', { href: 'setup.php', target: '_blank', rel: 'noopener', text: 'setup.php' }), ' (local network only). It creates the MariaDB / MySQL database, loads the dictionary, makes a read-only user and saves the connection. Run it again and choose Sync to bring the server up to date with a new build. Manual options are in docs/DATABASES.md.'),
      h('h2', { text: 'This build' }),
      h('table', { class: 't' }, h('tbody', null, [['Headwords', fmtN(LC.count())], ['Built', st.built || ''], ['Index loaded in', (LC.loadMs || 0) + ' ms'], ['Shards', st.shards || '']].map(r => h('tr', null, h('th', { text: r[0] }), h('td', { text: String(r[1]) })))))));
    syncRibbon(); updateStatus();
  }
  function showAbout() {
    S.view = 'about';
    const row = (n, d, l) => h('tr', null, h('td', null, h('i', { class: 'dots' }, ''), n), h('td', { text: d }), h('td', { text: l }));
    setView(h('article', { class: 'page paper' }, h('h1', { text: 'Sources and licences' }),
      h('p', { class: 'note' }, 'Also see the ', h('a', { href: '../_info/', target: '_blank', rel: 'noopener', text: 'cheat sheet of apps' }), ': who makes what, what it clones and where it runs.'),
      h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', { text: 'Source' }), h('th', { text: 'What it is' }), h('th', { text: 'Licence' }))),
        h('tbody', null,
          row("Webster's 1913", 'Unabridged dictionary, about 112,000 words, via English-Dictionary-SQLite', 'Public domain'),
          row('WordNet 3.0', 'Meanings and synonym sets (Princeton University), via the thesaurus extract', 'WordNet licence (free, keep the notice)'),
          row('Moby Thesaurus II', '30,000 root words with 2.5 million related words (Grady Ward)', 'Public domain'),
          row('Concise Oxford', 'Compact dictionary text you supplied', 'Copyright Oxford University Press: private use, not redistributed'),
          row('Modern & specialist terms', 'About 50,000 newer and technical terms from the Dictionary project', 'See that project'),
          row('Word lists', 'Oxford 3000 / 5000 (CEFR), Longman Communication 3000, OPAL academic lists', 'Copyright of their publishers: private use'))),
      h('p', { class: 'note', text: 'WordNet 3.0 Copyright 2006 by Princeton University. All rights reserved. WordNet is provided "as is" without warranty; see the WordNet licence for the full terms.' })));
    syncRibbon();
  }

  // ---------------------------------------------------------------- word of the day / random
  function pool() {
    const d = LC.listData || {};
    const out = [];
    ['B1', 'B2', 'C1'].forEach(l => { (d.ox5 && d.ox5[l] || []).forEach(w => out.push(w)); (d.ox3 && d.ox3[l] || []).forEach(w => out.push(w)); });
    return out.filter(w => LC.flagsOf(w) & (LC.F.O | LC.F.T));
  }
  function wordOfDay() {
    const p = pool(); if (!p.length) return null;
    const day = Math.floor(Date.now() / 86400000);
    return p[(day * 2654435761 >>> 0) % p.length];
  }
  function randomWord() {
    for (let i = 0; i < 40; i++) {
      const w = LC.wordAt(Math.floor(Math.random() * LC.count()));
      if ((LC.flagsOf(w) & (LC.F.O | LC.F.T)) && /^[a-z]{4,12}$/.test(w)) return w;
    }
    return 'serendipity';
  }

  // ---------------------------------------------------------------- export / copy
  function entryText(e, fmt) {
    const name = e.h || e.word, S_ = S.set.src, L = [];
    const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const hd = (t, lvl) => fmt === 'md' ? '#'.repeat(lvl) + ' ' + t : fmt === 'html' ? '<h' + lvl + '>' + esc(t) + '</h' + lvl + '>' : t.toUpperCase();
    const p = t => fmt === 'html' ? '<p>' + esc(t) + '</p>' : t;
    L.push(hd(name, 1));
    SRC_ORDER.forEach(k => {
      if (!S_[k] || !e[k] || !e[k].length) return;
      L.push('', hd(SRC[k].name, 2));
      if (k === 'o') e.o.forEach(([t, et]) => { L.push(p(t + (et ? ' [' + et + ']' : ''))); });
      else if (k === 't') {
        e.t.forEach(s => L.push(p(POS[s[0]] + ': ' + s[2].join('; ') + (s[1].length ? ' (synonyms: ' + s[1].join(', ') + ')' : ''))));
      } else if (k === 'w') e.w.forEach(([ty, t]) => L.push(p((WTYPE[ty] || ty) + (ty ? ': ' : '') + t)));
      else if (k === 'x') e.x.forEach(([pos, gl]) => L.push(p((XPOS[pos] || pos) + ': ' + gl.join('; '))));
      else if (k === 'u') e.u.forEach(r => L.push(p((r.pos ? r.pos + ': ' : '') + r.def)));
      else if (k === 'r') e.r.forEach(([pos, syn, ant]) => L.push(p((XPOS[pos] || pos) + ': ' + syn.join(', ') + (ant && ant.length ? ' (opposites: ' + ant.join(', ') + ')' : ''))));
      else if (k === 'm') L.push(p(e.m.join(', ')));
      else e.g.forEach(t => L.push(p(t)));
    });
    const body = L.join(fmt === 'html' ? '\n' : '\n');
    return fmt === 'html' ? '<!doctype html><meta charset="utf-8"><title>' + esc(name) + '</title><body style="font:16px Georgia,serif;max-width:46em;margin:2em auto">\n' + body + '\n</body>' : body + '\n';
  }
  function firstDef(e) {
    if (e.t && e.t[0] && e.t[0][2][0]) return (e.h || e.word) + ' (' + POS[e.t[0][0]] + '): ' + e.t[0][2].filter(x => !/^["\u201c]/.test(x)).join('; ');
    if (e.o && e.o[0]) return (e.h || e.word) + ' ' + e.o[0][0];
    if (e.w && e.w[0]) return (e.h || e.word) + ' (' + (WTYPE[e.w[0][0]] || e.w[0][0]) + '): ' + splitSenses(e.w[0][1])[0];
    return e.g && e.g[0] ? (e.h || e.word) + ': ' + e.g[0] : '';
  }

  // ---------------------------------------------------------------- ribbon
  const srcItem = k => ({ act: 'src', arg: k, label: SRC[k].name.replace('Specialist terms', 'Specialist').replace('Slang & modern usage', 'Slang').replace('Roget\u2019s thesaurus', 'Roget').replace('Moby thesaurus', 'Moby').replace('Concise Oxford', 'Oxford').replace("Webster's 1913", 'Webster 1913'), dot: k, tip: 'Show or hide ' + SRC[k].name, on: () => !!S.set.src[k] });
  const RIBBON = {
    home: [
      ['Look up', [{ act: 'back', icon: '◀', label: 'Back', tip: 'Back (Alt+Left)', dis: () => S.depth <= 0 }, { act: 'fwd', icon: '▶', label: 'Forward', tip: 'Forward (Alt+Right)', dis: () => S.depth >= S.maxDepth },
        { act: 'random', icon: '🎲', label: 'Random', tip: 'A random word' }, { act: 'wotd', icon: '📅', label: 'Word of the day' }]],
      ['Word', [{ act: 'save', icon: '☆', label: 'Save', tip: 'Save to your Saved list (Ctrl+D)', dis: noWord, iconFn: () => S.word && S.lists.Saved.includes(S.word) ? '★' : '☆', on: () => !!(S.word && S.lists.Saved.includes(S.word)) },
        { act: 'addList', icon: '➕', label: 'Add to list ▾', dis: noWord, menu: true }, { act: 'editRec', icon: '✎', label: 'Add details', tip: 'Add or edit your own definition, synonyms and notes for this word', dis: () => !S.word || S.view !== 'entry' }, { act: 'speak', icon: '🔊', label: 'Pronounce', tip: 'Say it aloud (your device voice)', dis: noWord }]],
      ['Share', [{ act: 'copyEntry', icon: '📋', label: 'Copy entry', dis: noWord }, { act: 'copyDef', icon: '💬', label: 'Copy meaning', dis: noWord }, { act: 'print', icon: '🖨', label: 'Print', dis: noWord }, { act: 'export', icon: '⬇', label: 'Export ▾', dis: noWord, menu: true }]],
      ['Sources', SRC_ORDER.map(srcItem)]
    ],
    language: [
      ['Dictionary & Browse', [
        { act: 'openBrowse', icon: 'AZ', label: 'Browse A–Z', tip: 'Browse words alphabetically by type and status', on: () => S.view === 'browse' },
        { act: 'openFind', icon: 'c?t', label: 'Find words', tip: 'Pattern, wildcard, starts/ends/contains and anagram search', on: () => S.view === 'find' },
        { act: 'toolView', arg: 'reverse', icon: '🔎', label: 'Reverse Dict', tip: 'Search inside definitions to find a word', on: () => S.view === 'tool-reverse' },
        { act: 'toolView', arg: 'compare', icon: '⇄', label: 'Compare', tip: 'Compare 2–3 words side by side', on: () => S.view === 'tool-compare' },
        { act: 'toolView', arg: 'rhymes', icon: '🎵', label: 'Rhymes', tip: 'Find rhyming words and count syllables', on: () => S.view === 'tool-rhymes' },
        { act: 'openFill', icon: '✎', label: 'Fill in', tip: 'Fill in missing definitions and mined matches', on: () => S.view === 'fill' }
      ]],
      ['Writing & Speech', [
        { act: 'openSpell', icon: '✔', label: 'Spell check', tip: 'Check a document for misspellings', on: () => S.view === 'spell' },
        { act: 'toolView', arg: 'analyze', icon: '📊', label: 'Analyzer', tip: 'Readability grade level, vocabulary profile and overused words', on: () => S.view === 'tool-analyze' },
        { act: 'openSpeech', icon: '🔊', label: 'Speech', tip: 'IPA, SAM, SSML and read aloud', on: () => S.view === 'speech' },
        { act: 'openConvert', icon: '🌐', label: 'Translate', tip: 'Translate, adjust tone/style and export', on: () => S.view === 'convert' }
      ]],
      ['Study & Lists', [
        { act: 'openLists', icon: '3K', label: 'Word lists', tip: 'Oxford 3000/5000, Longman 3000 and OPAL academic lists', on: () => S.view === 'lists' },
        { act: 'studyView', arg: 'study', icon: '🃏', label: 'Flashcards', tip: 'Study your lists or Oxford/Longman/OPAL vocabulary', on: () => S.view === 'study-study' },
        { act: 'studyView', arg: 'roots', icon: '🌿', label: 'Word Roots', tip: 'Explore Greek and Latin roots, prefixes and suffixes', on: () => S.view === 'study-roots' },
        { act: 'deskView', arg: 'grammar', icon: '⚖', label: 'Grammar', tip: 'Confusable words and punctuation guide', on: () => S.view === 'desk-grammar' }
      ]],
      ['Entry View', [
        { act: 'ety', icon: '🌱', label: 'Origins', tip: 'Word origins (etymology)', on: () => S.set.ety },
        { act: 'ex', icon: '❝', label: 'Examples', on: () => S.set.ex },
        { act: 'copySyn', icon: '📋', label: 'Copy synonyms', dis: noWord },
        { act: 'fontFace', icon: 'Aa', label: 'Serif / Sans', on: () => S.set.font === 'sans' }
      ]]
    ],
    math: [
      ['Calculators', [
        { act: 'mathMode', arg: 'calc', icon: '🧮', label: 'Calculator', tip: 'Android & Scientific touch calculator', on: () => S.view === 'math' && LC.math && LC.math.state.mode === 'calc' && (!LC.calc || LC.calc.state.mode !== 'sharp') },
        { act: 'calcSharp', icon: '📟', label: 'Sharp Calc', tip: 'Sharp-style procedural & programmable formula calculator', on: () => S.view === 'math' && LC.math && LC.math.state.mode === 'calc' && LC.calc && LC.calc.state.mode === 'sharp' }
      ]],
      ['Formulas & Graphing', [
        { act: 'mathMode', arg: 'studio', icon: '🧪', label: 'Formula Studio', tip: 'Create, visualize stacked fractions, test with sliders, and debug formulas', on: () => S.view === 'math' && LC.math && LC.math.state.mode === 'studio' },
        { act: 'mathMode', arg: 'graph', icon: '📈', label: '2D Grapher', tip: 'Interactive multi-curve function plotter with roots & intersections', on: () => S.view === 'math' && LC.math && LC.math.state.mode === 'graph' },
        { act: 'mathMode', arg: 'notebook', icon: '📑', label: 'Notebook', tip: 'Multi-page formula notebook and cross-page consistency inspector', on: () => S.view === 'math' && LC.math && LC.math.state.mode === 'notebook' },
        { act: 'mathMode', arg: 'algebra', icon: '𝑥', label: 'Algebra', tip: 'Step-by-step linear, quadratic, factoring and systems solver', on: () => S.view === 'math' && LC.math && LC.math.state.mode === 'algebra' },
        { act: 'mathMode', arg: 'formulas', icon: '📐', label: 'Formulas (38)', tip: 'Guided standard formula picker with step-by-step explanations', on: () => S.view === 'math' && LC.math && LC.math.state.mode === 'formulas' },
        { act: 'mathMode', arg: 'help', icon: '💡', label: 'Math Help', tip: 'Ask plain-English math questions offline or with optional AI tutor', on: () => S.view === 'math' && LC.math && LC.math.state.mode === 'help' }
      ]],
      ['Proofs & Numbers', [
        { act: 'mathMode', arg: 'lean', icon: '∀', label: 'Lean 4', tip: 'Lean 4 Proof Workbench, tactic cheat sheet and Formula-to-Lean exporter', on: () => S.view === 'math' && LC.math && LC.math.state.mode === 'lean' },
        { act: 'sciView', arg: 'pi', icon: 'π', label: 'Validated π', tip: '100,000 Chudnovsky-validated digits of Pi with search and checkpoints', on: () => S.view === 'sci-pi' },
        { act: 'sciView', arg: 'primes', icon: '🔢', label: 'Primes', tip: 'All 664,579 primes up to 10M, Twin/Mersenne primes and BigInt tester', on: () => S.view === 'sci-primes' }
      ]]
    ],
    science: [
      ['Chemistry & Physics', [
        { act: 'sciView', arg: 'periodic', icon: '⚛', label: 'Periodic Table', tip: 'Complete 118-element interactive Periodic Table with click-for-details', on: () => S.view === 'sci-periodic' },
        { act: 'sciView', arg: 'space', icon: '🪐', label: 'Solar System', tip: 'Solar System & Earth Almanac with weight-on-planet calculator', on: () => S.view === 'sci-space' },
        { act: 'sciView', arg: 'world', icon: '🔬', label: 'Constants', tip: 'Exact scientific & mathematical constants, world clocks and atlas', on: () => S.view === 'sci-world' },
        { act: 'deskView', arg: 'quick', icon: '📏', label: 'Weights & Units', tip: 'Weight/Mass, length, volume, temp, SI prefixes, Greek and symbols', on: () => S.view === 'desk-quick' },
        { act: 'deskView', arg: 'music', icon: '🎵', label: 'Music & Sound', tip: 'Pitch/tone player (A4=440Hz), chord/scale formulas and BPM tempos', on: () => S.view === 'desk-music' }
      ]],
      ['Applied Formulas', [
        { act: 'sciFormulas', arg: 'Physics', icon: '⚡', label: 'Physics & Elec', tip: 'Ohm’s law, parallel resistors, kinematics, energy, ideal gas, waves' },
        { act: 'sciFormulas', arg: 'Statistics', icon: '📊', label: 'Statistics', tip: 'Mean, median, std dev, Z-score, combinations & permutations' },
        { act: 'sciFormulas', arg: 'Lean / Ops', icon: '⚙', label: 'Lean / Ops', tip: 'Takt time, OEE, Little’s Law, Six Sigma DPMO, cycle time' }
      ]]
    ],
    computers: [
      ['BASIC Programming', [
        { act: 'basicDialect', arg: 'ms', icon: '10', label: 'MS BASIC', tip: 'Classic numbered Microsoft BASIC (GW-BASIC / MBASIC)', on: () => S.view === 'basic' && LC.basic && LC.basic.state.dialect === 'ms' },
        { act: 'basicDialect', arg: 'gfa', icon: '⚡', label: 'GFA-BASIC', tip: 'Structured GFA-BASIC (Atari / DOS / Windows)', on: () => S.view === 'basic' && LC.basic && LC.basic.state.dialect === 'gfa' },
        { act: 'basicDialect', arg: 'vb', icon: '🪟', label: 'Visual Basic', tip: 'Event-driven Visual Basic with live Forms & buttons', on: () => S.view === 'basic' && LC.basic && LC.basic.state.dialect === 'vb' }
      ]],
      ['Docs & Guides', [
        { act: 'techDoc', arg: 'python', icon: '🐍', label: 'Python', tip: 'Python syntax, venv, JSON, SQLite & stdlib reference', on: () => S.view === 'techdocs' && LC.techdocs && LC.techdocs.state.section === 'python' },
        { act: 'techDoc', arg: 'linux', icon: '🐧', label: 'Linux', tip: 'Linux & Bash commands, systemd, permissions, rsync & networking', on: () => S.view === 'techdocs' && LC.techdocs && LC.techdocs.state.section === 'linux' },
        { act: 'techDoc', arg: 'powershell', icon: 'PS', label: 'PowerShell', tip: 'Windows PowerShell 5.1 & 7+ cmdlets, pipelines & UNC shares', on: () => S.view === 'techdocs' && LC.techdocs && LC.techdocs.state.section === 'powershell' },
        { act: 'techDoc', arg: 'sql', icon: 'SQL', label: 'SQL', tip: 'MySQL, MariaDB & MS SQL Server (T-SQL) queries, upserts, users & backups', on: () => S.view === 'techdocs' && LC.techdocs && LC.techdocs.state.section === 'sql' },
        { act: 'techDoc', arg: 'agents', icon: '🤖', label: 'AI Agents', tip: 'Multi-agent workflows, MCP, prompting & local Ollama/OpenAI APIs', on: () => S.view === 'techdocs' && LC.techdocs && LC.techdocs.state.section === 'agents' },
        { act: 'techDoc', arg: 'devops', icon: '🛠', label: 'Git & Docker', tip: 'Git, GitHub CLI & Docker Compose reference', on: () => S.view === 'techdocs' && LC.techdocs && LC.techdocs.state.section === 'devops' }
      ]],
      ['Developer & Logic', [
        { act: 'calcProg', icon: '0x', label: 'Programmer', tip: 'DEC / HEX / OCT / BIN converter and bitwise operations', on: () => S.view === 'math' && LC.math && LC.math.state.mode === 'calc' && LC.calc && LC.calc.state.mode === 'prog' },
        { act: 'proView', arg: 'netlogic', icon: '🔌', label: 'Logic & Subnet', tip: 'Boolean Truth Table generator and IPv4/CIDR Subnet Calculator', on: () => S.view === 'pro-netlogic' },
        { act: 'sciView', arg: 'devref', icon: '🧰', label: 'Dev Ref', tip: 'Live Regex tester, Color/WCAG contrast, ASCII table, HTTP codes & ports', on: () => S.view === 'sci-devref' },
        { act: 'mathMode', arg: 'lean', icon: '∀', label: 'Lean 4', tip: 'Lean 4 Proof Assistant & formal verification workbench', on: () => S.view === 'math' && LC.math && LC.math.state.mode === 'lean' },
        { act: 'refCat', arg: 'tech', icon: '💻', label: 'Computing & AI', tip: 'Computing, programming and AI reference terms', on: () => S.view === 'ref' && S.ref.cat === 'tech' },
        { act: 'appsInfo', icon: '📋', label: 'Craft Apps', tip: 'Open the Craft apps cheat sheet' }
      ]]
    ],
    reference: [
      ['Library Desk', [
        { act: 'deskView', arg: 'reader', icon: '📖', label: 'Reading Room', tip: 'Open .txt/.md/.html books with click-to-define & clip to Notes/Flashcards', on: () => S.view === 'desk-reader' },
        { act: 'deskView', arg: 'biblio', icon: '🔖', label: 'Bibliography', tip: 'Format project sources in APA 7, MLA 9, Chicago & BibTeX', on: () => S.view === 'desk-biblio' },
        { act: 'deskView', arg: 'handbook', icon: '🛠', label: 'Handbook', tip: 'Kitchen/baking, oven temps, paper sizes, workshop fractions, AWG & shoe sizes', on: () => S.view === 'desk-handbook' },
        { act: 'deskView', arg: 'grammar', icon: '⚖', label: 'Grammar', tip: 'Confusable words and punctuation guide', on: () => S.view === 'desk-grammar' },
        { act: 'deskView', arg: 'idioms', icon: '❝', label: 'Idioms & Quotes', tip: 'Idioms, proverbs and quotations', on: () => S.view === 'desk-idioms' },
        { act: 'deskView', arg: 'fallacies', icon: '🧠', label: 'Fallacies', tip: 'Logical fallacies and cognitive biases guide', on: () => S.view === 'desk-fallacies' },
        { act: 'deskView', arg: 'timeline', icon: '⏳', label: 'Timeline', tip: 'World history, science, math & computing timeline', on: () => S.view === 'desk-timeline' },
        { act: 'deskView', arg: 'quick', icon: '📏', label: 'Quick Ref', tip: 'Unit converter, Roman numerals, symbols, Greek and NATO', on: () => S.view === 'desk-quick' },
        { act: 'sciView', arg: 'world', icon: '🌍', label: 'World & Time', tip: 'Countries, capitals, currencies, dialing codes & live world clocks', on: () => S.view === 'sci-world' },
        { act: 'deskView', arg: 'music', icon: '🎵', label: 'Music', tip: 'Pitch player, note frequencies, chords, scales & tempos', on: () => S.view === 'desk-music' },
        { act: 'deskView', arg: 'notes', icon: '📓', label: 'Notes Shelf', tip: 'Your personal reference notes and clippings', on: () => S.view === 'desk-notes' }
      ]],
      ['Modern Usage & Guides', REF_CATS.filter(([k]) => k !== 'tech').map(([k, l]) => ({ act: 'refCat', arg: k, icon: { chat: '\ud83d\udcac', slang: '\ud83d\udde3', email: '\u2709', social: '\ud83d\udc65', gaming: '\ud83c\udfae', emoticon: ':-)', emoji: '\ud83d\ude00', roget: 'R', urban: 'U' }[k], label: l.replace(' & texting', '').replace(' & work', '').replace(' media', '').replace(' concepts', '').replace(' slang', ''), tip: l, on: () => S.view === 'ref' && S.ref.cat === k }))],
      ['Tools', [{ act: 'refExplain', icon: '\ud83d\udd0e', label: 'Explain text', tip: 'Paste a message to explain its shorthand and emoji' }, { act: 'refExport', icon: '\u2b07', label: 'Export CSV', tip: 'Save this category as a CSV file' }]]
    ],
    learn: [
      ['Learning & Courses', [
        { act: 'learnMode', arg: 'courses', icon: '📚', label: 'Courses', tip: 'Create & follow multi-lesson courses with linked flashcards and tests', on: () => S.view === 'learn' && LC.learn && LC.learn.state.mode === 'courses' },
        { act: 'learnMode', arg: 'cards', icon: '🃏', label: 'Flashcards', tip: 'Create custom decks or auto-pull cards from Periodic Table, Math, Capitals & Words', on: () => S.view === 'learn' && LC.learn && LC.learn.state.mode === 'cards' },
        { act: 'deskView', arg: 'reader', icon: '📖', label: 'Reading Room', tip: 'Open .txt/.md/.html books with click-to-define & clip to Notes/Flashcards', on: () => S.view === 'desk-reader' },
        { act: 'openTyping', icon: '⌨', label: 'Typing', tip: 'Typing practice & WPM speed test (Oxford 3000, quotes, code & home-row drills)', on: () => S.view === 'typing' },
        { act: 'openSkills', icon: '🎯', label: 'Skills & Drills', tip: 'Math tables (US/Russian/Box), Print/Cursive handwriting & Schulte/Hand-Eye drills', on: () => S.view === 'skills' }
      ]],
      ['Testing & Scoring', [
        { act: 'learnTest', arg: 'edit', icon: '📝', label: 'Test Builder', tip: 'Author MC, True/False & Short Answer tests or auto-generate from system data', on: () => S.view === 'learn' && LC.learn && LC.learn.state.mode === 'tests' && LC.learn.state.testSub === 'edit' },
        { act: 'learnTest', arg: 'take', icon: '▶', label: 'Take Test', tip: 'Take a test interactively with instant auto-scoring', on: () => S.view === 'learn' && LC.learn && LC.learn.state.mode === 'tests' && LC.learn.state.testSub === 'take' },
        { act: 'learnTest', arg: 'key', icon: '🔑', label: 'Scoring Key', tip: 'View answer key and publish standalone Student Test HTML + Scoring Key', on: () => S.view === 'learn' && LC.learn && LC.learn.state.mode === 'tests' && LC.learn.state.testSub === 'key' },
        { act: 'proView', arg: 'grader', icon: '📊', label: 'Grader', tip: 'Batch-grade student answers against a Scoring Key and export CSV', on: () => S.view === 'pro-grader' },
        { act: 'proView', arg: 'packet', icon: '🖨', label: 'Study Packet', tip: 'Bundle Course, Flashcards, Formulas & Test into a printable handout', on: () => S.view === 'pro-packet' }
      ]]
    ],
    view: [
      ['Theme', [['auto', 'Auto', '◐'], ['light', 'Light', '☀'], ['dark', 'Dark', '☾']].map(([k, l, i]) => ({ act: 'theme', arg: k, icon: i, label: l, on: () => S.set.theme === k }))],
      ['Panes', [{ act: 'leftPane', icon: '☰', label: 'Navigation', on: () => S.set.left }, { act: 'rightPane', icon: '▤', label: 'Thesaurus', on: () => S.set.right }, { act: 'reading', icon: '📖', label: 'Reading' }]],
      ['Page width', [['narrow', 'Narrow', '▯'], ['normal', 'Normal', '▭'], ['wide', 'Wide', '▬']].map(([k, l, i]) => ({ act: 'width', arg: k, icon: i, label: l, on: () => S.set.width === k }))]
    ],
    data: [
      ['My records', [{ act: 'exportUser', icon: '⬇', label: 'Export JSON' }, { act: 'exportUserSql', icon: '🗎', label: 'Export SQL' }, { act: 'importUser', icon: '⬆', label: 'Import' }]],
      ['Backup', [
        { act: 'wsBackup', icon: '📦', label: 'Backup all', tip: 'One-click JSON backup of all Notes, Flashcards, Snippets, Bookmarks, Notebooks & Settings' },
        { act: 'wsRestore', icon: '📥', label: 'Restore all', tip: 'Restore a LibraryCraft workspace backup (.json)' },
        { act: 'exportPage', icon: '\ud83d\udcbe', label: 'Export & backup', tip: 'Back up or export your work, the library sections and the whole database' }
      ]],
      ['Server', [{ act: 'account', icon: '👤', label: 'Account & users', tip: 'Claim the admin account, sign in, manage users and save your records on the server' }]],
      ['Data', [{ act: 'dataView', icon: '🗄', label: 'Data source', tip: 'Built-in files or a server database' }, { act: 'about', icon: 'ℹ', label: 'Sources & licences' }]]
    ]
  };
  const TABS = [
    ['home', '🏠 Home'],
    ['language', '📖 Language'],
    ['math', '🧮 Math'],
    ['science', '⚛ Science'],
    ['computers', '💻 Computers'],
    ['reference', '📚 Reference'],
    ['learn', '🎓 Learn'],
    ['view', '👁 View'],
    ['data', '🗄 Data']
  ];
  function noWord() { return !S.word; }

  function modCtx() {
    return {
      h, lookup, toast, copyText, download, lists: S.lists, currentWord: S.word, onStore, syncRibbon,
      findWords(mode, q) { S.find = Object.assign(S.find, { mode, q }); setTab('find'); showFind(true); },
      openMathMode(mode) { setTab('math'); showMath(mode); }
    };
  }
  function showMath(mode) {
    if (!LC.math) return;
    if (mode) LC.math.state.mode = mode;
    S.view = 'math'; setSub(null);
    LC.math.render($('#view'), modCtx());
    $('#desk').scrollTop = 0; syncRibbon();
  }
  function showDesk(kind) {
    S.view = 'desk-' + kind; setSub(null);
    const fn = {
      grammar: LC.desk && LC.desk.renderGrammar,
      idioms: LC.desk && LC.desk.renderIdioms,
      quick: LC.desk && LC.desk.renderQuickRef,
      notes: LC.desk && LC.desk.renderNotes,
      handbook: LC.handbook && LC.handbook.renderHandbook,
      fallacies: LC.handbook && LC.handbook.renderFallacies,
      timeline: LC.handbook && LC.handbook.renderTimeline,
      music: LC.handbook && LC.handbook.renderMusic,
      reader: LC.reader && LC.reader.renderReader,
      biblio: LC.reader && LC.reader.renderBiblio
    }[kind];
    if (fn) fn($('#view'), modCtx());
    $('#desk').scrollTop = 0; syncRibbon();
  }
  function showPro(kind) {
    if (!LC.protools) return;
    S.view = 'pro-' + kind; setSub(null);
    const fn = { netlogic: LC.protools.renderNetLogic, packet: LC.protools.renderPacket, grader: LC.protools.renderGrader }[kind];
    if (fn) fn($('#view'), modCtx());
    $('#desk').scrollTop = 0; syncRibbon();
  }
  function showTechDocs(sec) {
    if (!LC.techdocs) return;
    S.view = 'techdocs'; setSub(null);
    LC.techdocs.render($('#view'), modCtx(), sec);
    $('#desk').scrollTop = 0; syncRibbon();
  }
  function showTool(kind) {
    if (!LC.tools) return;
    S.view = 'tool-' + kind; setSub(null);
    const fn = { compare: LC.tools.renderCompare, reverse: LC.tools.renderReverse, rhymes: LC.tools.renderRhymes, analyze: LC.tools.renderAnalyzer }[kind];
    if (fn) fn($('#view'), modCtx());
    $('#desk').scrollTop = 0; syncRibbon();
  }
  function showStudyTool(kind) {
    if (!LC.tools) return;
    S.view = 'study-' + kind; setSub(null);
    const fn = { study: LC.tools.renderStudy, roots: LC.tools.renderRoots }[kind];
    if (fn) fn($('#view'), modCtx());
    $('#desk').scrollTop = 0; syncRibbon();
  }
  function showScience(kind) {
    if (kind === 'world' && LC.world) {
      S.view = 'sci-world'; setSub(null);
      LC.world.render($('#view'), modCtx());
      $('#desk').scrollTop = 0; syncRibbon();
      return;
    }
    if ((kind === 'devref' || kind === 'space') && LC.devref) {
      S.view = 'sci-' + kind; setSub(null);
      (kind === 'devref' ? LC.devref.renderDevRef : LC.devref.renderSpace)($('#view'), modCtx());
      $('#desk').scrollTop = 0; syncRibbon();
      return;
    }
    if (!LC.science) return;
    S.view = 'sci-' + kind; setSub(null);
    const fn = { periodic: LC.science.renderPeriodic, pi: LC.science.renderPi, primes: LC.science.renderPrimes }[kind];
    if (fn) fn($('#view'), modCtx());
    $('#desk').scrollTop = 0; syncRibbon();
  }
  function showBasic(dialect) {
    if (!LC.basic) return;
    if (dialect && LC.basic.state.dialect !== dialect && LC.basic.setDialect) {
      LC.basic.setDialect(dialect);
    }
    S.view = 'basic'; setSub(null);
    LC.basic.render($('#view'), modCtx());
    $('#desk').scrollTop = 0; syncRibbon();
  }
  function showLearn(mode) {
    if (!LC.learn) return;
    S.view = 'learn'; setSub(null);
    LC.learn.render($('#view'), modCtx(), mode);
    $('#desk').scrollTop = 0; syncRibbon();
  }
  function showTyping() {
    if (!LC.typing) return;
    S.view = 'typing'; setSub(null);
    LC.typing.render($('#view'), modCtx());
    $('#desk').scrollTop = 0; syncRibbon();
  }
  function showSkills(sub) {
    if (!LC.skills) return;
    S.view = 'skills'; setSub(null);
    LC.skills.render($('#view'), modCtx(), sub);
    $('#desk').scrollTop = 0; syncRibbon();
  }

  function buildRibbon() {
    const tabs = $('#tabs'); tabs.replaceChildren();
    TABS.forEach(([k, label]) => tabs.append(h('button', { role: 'tab', type: 'button', 'aria-selected': String(S.set.tab === k), text: label, onclick: () => {
      setTab(k);
      if (k === 'math' && S.view !== 'math' && !S.view.startsWith('sci-')) showMath();
      else if (k === 'science' && S.view !== 'sci-periodic' && S.view !== 'sci-world') showScience('periodic');
      else if (k === 'computers' && S.view !== 'basic') showBasic();
      else if (k === 'reference' && S.view !== 'ref' && !S.view.startsWith('desk-') && S.view !== 'sci-world') showDesk('grammar');
      else if (k === 'learn' && S.view !== 'learn') showLearn();
    } })));
    const rp = h('div', { class: 'rp', role: 'tabpanel' });
    (RIBBON[S.set.tab] || []).forEach(([name, items]) => {
      const body = h('div', { class: 'grp-body' });
      items.forEach(it => {
        const b = h('button', { class: 'rb', type: 'button', 'data-act': it.act, 'data-arg': it.arg, title: it.tip || it.label, 'data-menu': it.menu ? '1' : false, onclick: ev => ACT[it.act](ev.currentTarget, it.arg) });
        b.append(it.dot ? h('i', null, h('span', { class: 'dot d-' + it.dot })) : h('i', { text: it.icon, class: it.icon && it.icon.length > 2 ? 'sm' : false }), h('span', { text: it.label }));
        b._it = it;
        body.append(b);
      });
      rp.append(h('div', { class: 'grp', 'data-g': name }, body, h('div', { class: 'grp-name', text: name })));
    });
    const arrow = (dir, glyph) => h('button', { class: 'rscroll ' + dir, type: 'button', tabindex: '-1', 'aria-label': 'Scroll ribbon ' + dir, text: glyph, hidden: true,
      onclick: () => rp.scrollBy({ left: (dir === 'left' ? -1 : 1) * Math.max(160, rp.clientWidth * 0.6), behavior: 'smooth' }) });
    const aL = arrow('left', '\u25c0'), aR = arrow('right', '\u25b6');
    const edges = () => { aL.hidden = rp.scrollLeft < 2; aR.hidden = rp.scrollLeft + rp.clientWidth >= rp.scrollWidth - 2; };
    rp.addEventListener('scroll', edges, { passive: true });
    $('#ribbon').replaceChildren(rp, aL, aR);
    ribbonEdges = edges; edges();
    syncRibbon();
  }
  let ribbonEdges = null;
  window.addEventListener('resize', () => { if (ribbonEdges) ribbonEdges(); });
  function syncRibbon() {
    $$('#ribbon .rb').forEach(b => {
      const it = b._it; if (!it) return;
      if (it.on) b.setAttribute('aria-pressed', String(!!it.on())); else b.removeAttribute('aria-pressed');
      b.disabled = !!(it.dis && it.dis());
      if (it.iconFn) b.firstChild.textContent = it.iconFn();
    });
  }

  // ---------------------------------------------------------------- actions
  const ACT = {
    back() { if (S.depth > 0) history.back(); },
    fwd() { history.forward(); },
    random() { lookup(randomWord()); },
    wotd() { const w = wordOfDay(); if (w) lookup(w); },
    save() {
      if (!S.word) return;
      const l = S.lists.Saved, i = l.indexOf(S.word);
      if (i < 0) { l.unshift(S.word); toast('Saved ' + S.word); } else { l.splice(i, 1); toast('Removed ' + S.word); }
      saveLists(); renderLeft(); syncRibbon();
    },
    addList(btn) {
      if (!S.word) return;
      const items = Object.keys(S.lists).map(n => ({ label: (S.lists[n].includes(S.word) ? '✓ ' : '   ') + n, run: () => { const l = S.lists[n], i = l.indexOf(S.word); if (i < 0) l.unshift(S.word); else l.splice(i, 1); saveLists(); renderLeft(); syncRibbon(); toast((i < 0 ? 'Added to ' : 'Removed from ') + n); } }));
      items.push('-', { label: 'New list…', run: () => ACT.newList(true) });
      openMenu(btn, items);
    },
    newList(addCurrent) {
      const n = (prompt('Name for the new list') || '').trim();
      if (!n) return;
      if (!S.lists[n]) S.lists[n] = [];
      if (addCurrent === true && S.word) S.lists[n].unshift(S.word);
      saveLists(); S.set.seg = 'saved'; saveSet(); renderLeft(); syncRibbon();
    },
    importList() { $('#fileIn').click(); },
    exportLists() { download('librarycraft-lists.json', JSON.stringify(S.lists, null, 1), 'application/json'); },
    speak() {
      if (!S.word || !window.speechSynthesis) return toast('Speech is not available here');
      const u = new SpeechSynthesisUtterance(S.word); u.lang = 'en-GB'; speechSynthesis.cancel(); speechSynthesis.speak(u);
    },
    copyEntry() { if (S.entry) copyText(entryText(S.entry, 'txt'), 'Entry copied'); },
    copyDef() { if (S.entry) copyText(firstDef(S.entry), 'Meaning copied'); },
    print() { window.print(); },
    export(btn) {
      if (!S.entry) return;
      const n = S.entry.word;
      const items = [
        { label: 'Text (.txt)', run: () => download(n + '.txt', entryText(S.entry, 'txt')) },
        { label: 'Markdown (.md)', run: () => download(n + '.md', entryText(S.entry, 'md')) },
        { label: 'Web page (.html)', run: () => download(n + '.html', entryText(S.entry, 'html'), 'text/html') }
      ];
      if (LC.tools && LC.tools.cite) {
        items.push('-',
          { label: 'Copy citation (APA)', run: () => copyText(LC.tools.cite(S.entry, 'apa'), 'APA citation copied') },
          { label: 'Copy citation (MLA)', run: () => copyText(LC.tools.cite(S.entry, 'mla'), 'MLA citation copied') },
          { label: 'Copy citation (Chicago)', run: () => copyText(LC.tools.cite(S.entry, 'chicago'), 'Chicago citation copied') }
        );
      }
      openMenu(btn, items);
    },
    src(btn, k) { S.set.src[k] = S.set.src[k] ? 0 : 1; saveSet(); syncRibbon(); if (S.entry && S.view === 'entry') renderEntry(S.entry); },
    ety() { S.set.ety = !S.set.ety; saveSet(); $('.page') && $('.page').classList.toggle('hide-ety', !S.set.ety); syncRibbon(); },
    ex() { S.set.ex = !S.set.ex; saveSet(); $('.page') && $('.page').classList.toggle('hide-ex', !S.set.ex); syncRibbon(); },
    gl() { S.set.gl = !S.set.gl; saveSet(); $('#rightBody > div') && $('#rightBody > div').classList.toggle('hide-gl', !S.set.gl); $('.page') && $('.page').classList.toggle('hide-gl', !S.set.gl); syncRibbon(); },
    expandAll() { S.closed = {}; $$('.src').forEach(s => { s.classList.remove('closed'); $('header', s).setAttribute('aria-expanded', 'true'); }); },
    collapseAll() { SRC_ORDER.forEach(k => { S.closed[k] = true; }); $$('.src').forEach(s => { s.classList.add('closed'); $('header', s).setAttribute('aria-expanded', 'false'); }); },
    fontDown() { setZoom(S.set.zoom - 10); },
    fontUp() { setZoom(S.set.zoom + 10); },
    fontFace() { S.set.font = S.set.font === 'sans' ? 'serif' : 'sans'; saveSet(); if (S.entry && S.view === 'entry') renderEntry(S.entry); syncRibbon(); },
    posf(btn, k) { S.set.posf = k; saveSet(); if (S.entry) renderThesaurus(S.entry); syncRibbon(); },
    layout(btn, k) { S.set.flat = k === 'flat'; saveSet(); if (S.entry) renderThesaurus(S.entry); syncRibbon(); },
    tsrc(btn, k) { S.set.tsrc[k] = S.set.tsrc[k] ? 0 : 1; saveSet(); if (S.entry) renderThesaurus(S.entry); syncRibbon(); },
    copySyn() {
      if (!S.entry) return;
      const all = synonymsOf(S.entry);
      if (!all.length) return toast('No synonyms');
      copyText(all.join(', '), all.length + ' words copied');
    },
    browseType(btn, k) { S.browse.t = k; S.browse.p = 0; showBrowse(); },
    browseStatus(btn, k) { S.browse.s = k; S.browse.t = 'all'; S.browse.p = 0; setTab('browse'); showBrowse(); },
    editRec() { if (!S.word || S.view !== 'entry') return; S.editing = S.word; renderEntry(S.entry); const f = $('.uform'); if (f) f.scrollIntoView({ block: 'center' }); },
    exportUserSql() { download('librarycraft-my-records.sql', userSql(), 'text/plain'); },
    wsBackup() { if (LC.power) LC.power.exportBackup(); },
    wsRestore() { if (LC.power) LC.power.importBackup(); },
    spellOpen() { if (S.view !== 'spell') showSpell(); const f = $('#view input[type=file]'); if (f) f.click(); },
    spellRun() { if (S.view !== 'spell') showSpell(); const t = $('#spellText'); if (t) SP.text = t.value; spellRun(); drawSpell(); },
    spellSave() { const t = $('#spellText'); download((SP.name ? SP.name.replace(/\.[^.]+$/, '') : 'document') + '-checked.txt', t ? t.value : SP.text, 'text/plain'); },
    spellCaps() { SP.opts.caps = !SP.opts.caps; store.set('spellopts', SP.opts); if (SP.res) { spellRun(true); drawSpell(); } syncRibbon(); },
    spellCap() { SP.opts.cap = !SP.opts.cap; store.set('spellopts', SP.opts); if (SP.res) { spellRun(true); drawSpell(); } syncRibbon(); },
    speechOut(btn, k) { SPK.out = k; if (!isViewSpeech()) showSpeech(); else { const sl = $('#view select'); if (sl) sl.value = k; } syncRibbon(); },
    speechBuild() { if (!isViewSpeech()) showSpeech(); buildSpeech(); },
    speechSay() { if (!isViewSpeech()) showSpeech(); speakDoc(); },
    speechSave() { speechExport(SPK.fmt); },
    speechPdf() { speechExport('html', true); },
    refCat(btn, k) { S.ref.cat = k; S.ref.letter = ''; S.ref.group = -1; S.ref.q = ''; S.ref.sel = null; setTab('reference'); openRef(); },
    refExplain() { if (S.view !== 'ref') openRef().then(() => ACT.refExplain()); else { const d = $('.rtrans'); if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); const t = d.querySelector('textarea'); if (t) t.focus(); } } },
    refExport() { if (S.ref.cat === 'urban') return toast('Urban slang is large; export it from the server in Export and backup'); exportReference(S.ref.cat, 'csv').catch(() => toast('Reference data not found')); },
    fillMode(btn, k) { S.fill.mode = k; showFill(); },
    account() { setTab('data'); showAccount(); },
    exportPage() { setTab('data'); showExport(); },
    exportUser() { download('librarycraft-my-records.json', JSON.stringify(S.user, null, 1), 'application/json'); },
    importUser() {
      const i = h('input', { type: 'file', accept: '.json', onchange: async () => {
        try { const j = JSON.parse(await i.files[0].text()); let n = 0; Object.keys(j).forEach(w => { const r = j[w]; if (r && typeof r === 'object') { S.user[LC.norm(w)] = r; n++; } }); saveUser(); toast(n + ' records imported'); } catch (err) { toast('That file is not a records export'); }
      } });
      i.click();
    },
    findMode(btn, k) { S.find.mode = k; showFind(false); },
    built(btn, k) { showBuiltIn(k); },
    theme(btn, k) { applyTheme(k); },
    leftPane() { S.set.left = !S.set.left; saveSet(); applyPanes(); syncRibbon(); },
    rightPane() { S.set.right = !S.set.right; saveSet(); applyPanes(); syncRibbon(); },
    reading() { const both = S.set.left || S.set.right; S.set.left = S.set.right = !both; saveSet(); applyPanes(); syncRibbon(); },
    width(btn, k) { S.set.width = k; saveSet(); applyLayout(); syncRibbon(); },
    dataView() { showData(); },
    about() { showAbout(); },
    appsInfo() { window.open('../_info/', '_blank', 'noopener'); },
    mathMode(btn, k) { setTab('math'); if (k === 'calc' && LC.calc && (LC.calc.state.mode === 'sharp' || LC.calc.state.mode === 'prog')) LC.calc.state.mode = 'sci'; showMath(k); },
    calcSharp() { setTab('math'); if (LC.calc) LC.calc.state.mode = 'sharp'; showMath('calc'); },
    calcProg() { setTab('computers'); if (LC.calc) LC.calc.state.mode = 'prog'; showMath('calc'); },
    sciFormulas(btn, cat) { setTab('science'); if (LC.math) { LC.math.state.fcat = cat; } showMath('formulas'); },
    openBrowse() { setTab('language'); showBrowse(); },
    openFind() { setTab('language'); showFind(false); },
    openFill() { setTab('language'); showFill(); },
    openSpell() { setTab('language'); showSpell(); },
    openSpeech() { setTab('language'); showSpeech('speech'); },
    openConvert() { setTab('language'); showSpeech('convert'); },
    openLists() { setTab('language'); showBuiltIn(builtKey); },
    deskView(btn, k) { showDesk(k); },
    toolView(btn, k) { setTab('language'); showTool(k); },
    studyView(btn, k) { setTab('language'); showStudyTool(k); },
    sciView(btn, k) { showScience(k); },
    basicDialect(btn, k) { setTab('computers'); showBasic(k); },
    learnMode(btn, k) { setTab('learn'); showLearn(k); },
    learnTest(btn, sub) { setTab('learn'); if (LC.learn) LC.learn.state.testSub = sub; showLearn('tests'); },
    openTyping() { setTab('learn'); showTyping(); },
    openSkills() { setTab('learn'); showSkills(); },
    proView(btn, k) { showPro(k); },
    techDoc(btn, sec) { setTab('computers'); showTechDocs(sec); }
  };
  function applyTheme(t) {
    S.set.theme = t; saveSet(); document.body.dataset.theme = t; document.documentElement.dataset.theme = t; syncRibbon();
  }
  function applyPanes() {
    document.body.classList.toggle('no-left', !S.set.left);
    document.body.classList.toggle('no-right', !S.set.right);
  }
  function applyLayout() {
    const root = document.documentElement.style;
    root.setProperty('--fs', (16 * S.set.zoom / 100) + 'px');
    root.setProperty('--pw', { narrow: '680px', normal: '860px', wide: '1120px' }[S.set.width] || '860px');
    $('#zoom').value = S.set.zoom; $('#zoomPct').textContent = S.set.zoom + '%';
  }
  function setZoom(z) { S.set.zoom = Math.max(80, Math.min(150, z)); saveSet(); applyLayout(); }
  function updateStatus() {
    $('#stWords').textContent = fmtN(LC.count()) + ' words · 5 sources · offline';
    const e = S.entry;
    if (e && S.view === 'entry') {
      const n = synonymsOf(e).length;
      $('#stEntry').textContent = (e.h || e.word) + ': ' + (e.t ? e.t.length + (e.t.length === 1 ? ' meaning, ' : ' meanings, ') : '') + n + ' related words';
    } else $('#stEntry').textContent = '';
    $('#stBackend').textContent = (LC.provider.label || '') + ' · index ' + (LC.loadMs || 0) + ' ms';
  }

  // ---------------------------------------------------------------- search box + suggestions
  const q = $('#q'), sugg = $('#sugg');
  $('#qClear').addEventListener('click', () => { q.value = ''; q.dispatchEvent(new Event('input')); q.focus(); });
  let sel = -1, suggTimer = 0;
  function universalMatches(raw) {
    const ql = raw.toLowerCase();
    if (ql.length < 2) return [];
    const hits = [];
    if (LC.science && LC.science.EL_DATA) {
      const el = LC.science.EL_DATA.find(e => e.name.toLowerCase() === ql || e.sym.toLowerCase() === ql || String(e.z) === ql);
      if (el) hits.push({ label: `${el.name} (${el.sym}, #${el.z})`, badge: '⚛ Element', run: () => { setTab('math'); showScience('periodic'); const btn = $(`.pt-cell[title^="${el.z} "]`); if (btn) btn.click(); } });
    }
    if (LC.math && LC.math.FORMULAS) {
      const f = LC.math.FORMULAS.find(x => x.name.toLowerCase().includes(ql) || x.cat.toLowerCase().includes(ql));
      if (f) hits.push({ label: f.name, badge: '📐 Formula', run: () => { LC.math.state.selFormula = f.id; setTab('math'); showMath('formulas'); } });
    }
    if (LC.world && LC.world.CONSTANTS) {
      const c = LC.world.CONSTANTS.find(x => x[1].toLowerCase().includes(ql) || x[0].toLowerCase() === ql);
      if (c) hits.push({ label: `${c[0]} — ${c[1]}`, badge: '🔬 Constant', run: () => { setTab('math'); showScience('world'); } });
    }
    if (LC.desk && LC.desk.CONFUSABLES) {
      const cf = LC.desk.CONFUSABLES.find(([ws]) => ws.some(w => w.toLowerCase() === ql));
      if (cf) hits.push({ label: cf[0].join(' / '), badge: '⚖ Grammar', run: () => { setTab('reference'); showDesk('grammar'); } });
    }
    return hits.slice(0, 3);
  }
  function showSugg() {
    const v = q.value.trim();
    if (!v || /[*?]/.test(v)) { hideSugg(); return; }
    const list = LC.complete(v, 7);
    const uni = universalMatches(v);
    if (!list.length && !uni.length) { hideSugg(); return; }
    const nodes = list.map((w, i) => h('li', { role: 'option', 'data-w': w, id: 'sg' + i, 'aria-selected': 'false' }, h('span', { text: w }), dots(LC.flagsOf(w))));
    uni.forEach((u, j) => {
      const li = h('li', { role: 'option', id: 'sg' + (list.length + j), 'aria-selected': 'false' }, h('span', { text: u.label }), h('span', { class: 'hint', style: 'margin-left:auto', text: u.badge }));
      li._run = u.run;
      nodes.push(li);
    });
    sugg.replaceChildren(...nodes);
    sugg.hidden = false; q.setAttribute('aria-expanded', 'true'); sel = -1;
  }
  function hideSugg() { sugg.hidden = true; q.setAttribute('aria-expanded', 'false'); sel = -1; }
  function moveSel(d) {
    const items = $$('li', sugg); if (!items.length) return;
    sel = (sel + d + items.length) % items.length;
    items.forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
    q.setAttribute('aria-activedescendant', items[sel].id);
  }
  q.addEventListener('input', () => { clearTimeout(suggTimer); suggTimer = setTimeout(showSugg, 40); });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (sugg.hidden) showSugg(); else moveSel(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(-1); }
    else if (e.key === 'Escape') { hideSugg(); q.blur(); }
  });
  $('#searchForm').addEventListener('submit', e => {
    e.preventDefault();
    const pick = sel >= 0 ? $$('li', sugg)[sel] : null;
    hideSugg();
    if (pick && pick._run) { pick._run(); return; }
    const v = pick ? pick.dataset.w : q.value;
    lookup(v);
  });
  sugg.addEventListener('mousedown', e => {
    const li = e.target.closest('li');
    if (li) {
      e.preventDefault(); hideSugg();
      if (li._run) li._run(); else lookup(li.dataset.w);
    }
  });
  q.addEventListener('blur', () => setTimeout(hideSugg, 120));
  q.addEventListener('focus', () => q.select());

  // ---------------------------------------------------------------- global events
  document.addEventListener('click', e => {
    const w = e.target.closest('[data-w]');
    if (w && !w.closest('#sugg')) {
      e.preventDefault();
      if (e.altKey) { copyText(w.dataset.w, 'Copied ' + w.dataset.w); return; }
      lookup(w.dataset.w);
      if (window.innerWidth <= 1100) document.body.classList.remove('show-left', 'show-right');
    }
  });
  document.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('a.w, .wl li')) { e.preventDefault(); lookup(e.target.dataset.w); }
    if (e.key === 'Escape') closeMenu();
    if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); q.focus(); }
    else if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); ACT.back(); }
    else if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); ACT.fwd(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && S.word) { e.preventDefault(); ACT.save(); }
  });
  $$('#leftSeg button').forEach(b => b.addEventListener('click', () => { S.set.seg = b.dataset.l; saveSet(); renderLeft(); }));
  $('#rightClose').addEventListener('click', () => { S.set.right = false; saveSet(); applyPanes(); document.body.classList.remove('show-right'); syncRibbon(); });
  $('#themeBtn').addEventListener('click', () => { const dark = document.body.dataset.theme === 'dark' || (document.body.dataset.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); applyTheme(dark ? 'light' : 'dark'); });
  $('#brand').addEventListener('click', e => { e.preventDefault(); showStart(true); });
  $('#zoom').addEventListener('input', e => setZoom(+e.target.value));
  $('#zoomIn').addEventListener('click', () => setZoom(S.set.zoom + 5));
  $('#zoomOut').addEventListener('click', () => setZoom(S.set.zoom - 5));
  $('#fileIn').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const text = await f.text();
    let name = f.name.replace(/\.[^.]+$/, ''), ws = [];
    try {
      const j = JSON.parse(text);
      if (Array.isArray(j.words)) { name = j.name || name; ws = j.words; }
      else if (Array.isArray(j)) ws = j;
      else { Object.keys(j).forEach(k => { if (Array.isArray(j[k])) { S.lists[k] = Array.from(new Set((S.lists[k] || []).concat(j[k].map(x => LC.norm(String(x)))))); } }); saveLists(); renderLeft(); return toast('Lists imported'); }
    } catch (er) { ws = text.split(/[\r\n,;\t]+/); }
    ws = ws.map(x => LC.norm(String(x))).filter(Boolean);
    S.lists[name] = Array.from(new Set((S.lists[name] || []).concat(ws)));
    saveLists(); S.set.seg = 'saved'; saveSet(); renderLeft(); toast(ws.length + ' words imported into ' + name);
  });
  // titlebar pane buttons for narrow screens
  (function () {
    const mk = (id, text, title, cls, fn) => { const b = h('button', { id, type: 'button', class: 'icon narrow ' + cls, title, 'aria-label': title, text, onclick: fn }); $('#titlebar').insertBefore(b, $('#themeBtn')); };
    mk('navBtn', '☰', 'Navigation pane', 'only-small', () => document.body.classList.toggle('show-left'));
    mk('thesBtn', '▤', 'Thesaurus pane', 'only-mid', () => document.body.classList.toggle('show-right'));
  })();

  // ---------------------------------------------------------------- API provider hooks (api.js adds LC.useApi)
  LC.useStatic = async () => { LC.provider = LC.providers.static; };

  // ---------------------------------------------------------------- start
  async function boot() {
    document.body.dataset.theme = S.set.theme; document.documentElement.dataset.theme = S.set.theme;
    applyPanes(); applyLayout(); buildRibbon();
    try {
      const cfg = store.get('backend', { kind: 'static' });
      if (cfg.kind === 'api' && LC.useApi) { try { await LC.useApi(cfg.url); } catch (e) { LC.provider = LC.providers.static; } }
      await LC.init();
    } catch (err) {
      $('#bootMsg').innerHTML = '';
      $('#bootMsg').append(h('b', { text: 'The dictionary data could not be loaded. ' }), h('br'), String(err.message || err), h('br'), 'Run build/build_data.py to create the data folder.');
      return;
    }
    buildRibbon();
    const m = /^#\/w\/(.+)$/.exec(location.hash);
    if (m) { history.replaceState({ i: 0, w: decodeURIComponent(m[1]) }, '', location.hash); await lookup(decodeURIComponent(m[1]), { nav: false }); }
    else { history.replaceState({ i: 0 }, '', location.pathname + location.search); showStart(false); }
    $('#boot').hidden = true;
    window.LCApp = { S, lookup, showFind, ACT };
    $('#q').focus();
  }
  boot();
})();
