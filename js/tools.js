/* LibraryCraft Advanced Word, Writing & Study Tools:
 * - Side-by-Side Word Compare
 * - Reverse Dictionary (search inside definitions — API + offline fallback)
 * - Rhyme & Syllable Finder
 * - Readability & Vocabulary Text Analyzer
 * - Flashcards & Multiple-Choice Quiz (My lists & Oxford/Longman/OPAL)
 * - Word Roots, Prefixes & Suffixes Explorer
 * - Citation generator (APA / MLA / Chicago)
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  // ---------------------------------------------------------------- shared helpers
  function countSyllables(word) {
    const w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (w.length <= 3) return 1;
    let s = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const m = s.match(/[aeiouy]{1,2}/g);
    return Math.max(1, m ? m.length : 1);
  }

  function extractSyns(e) {
    const out = new Set();
    if (!e) return out;
    if (e.t) e.t.forEach(s => (s[1] || []).forEach(w => out.add(w)));
    if (e.r) e.r.forEach(s => (s[1] || []).forEach(w => out.add(w)));
    if (e.x) e.x.forEach(s => (s[2] || []).forEach(w => out.add(w)));
    if (e.m) e.m.slice(0, 40).forEach(w => out.add(w));
    return out;
  }
  function extractAnts(e) {
    const out = new Set();
    if (!e) return out;
    if (e.t) e.t.forEach(s => (s[3] || []).forEach(w => out.add(w)));
    if (e.r) e.r.forEach(s => (s[2] || []).forEach(w => out.add(w)));
    if (e.x) e.x.forEach(s => (s[3] || []).forEach(w => out.add(w)));
    return out;
  }
  function shortDef(e) {
    if (!e) return '(no definition)';
    if (e.o && e.o[0]) return e.o[0][0];
    if (e.t && e.t[0] && e.t[0][2] && e.t[0][2][0]) return e.t[0][2][0];
    if (e.w && e.w[0]) return e.w[0][1].slice(0, 220);
    if (e.x && e.x[0] && e.x[0][1] && e.x[0][1][0]) return e.x[0][1][0];
    if (e.g && e.g[0]) return e.g[0];
    if (e.u && e.u[0]) return e.u[0].def;
    return '(word in index, no definition yet)';
  }

  function cite(entry, style) {
    const w = (entry && (entry.h || entry.word)) || '';
    const d = new Date();
    const yr = d.getFullYear();
    const mNames = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
    const mFull = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const url = location.href.split('#')[0] + '#/w/' + encodeURIComponent(entry.word || w);
    if (style === 'mla') return `“${w}.” LibraryCraft Dictionary & Thesaurus, ${d.getDate()} ${mNames[d.getMonth()]} ${yr}, ${url}.`;
    if (style === 'chicago') return `LibraryCraft Dictionary & Thesaurus, s.v. “${w},” accessed ${mFull[d.getMonth()]} ${d.getDate()}, ${yr}, ${url}.`;
    return `${w}. (${yr}). In LibraryCraft Dictionary & Thesaurus. Retrieved ${mFull[d.getMonth()]} ${d.getDate()}, ${yr}, from ${url}`;
  }

  // ---------------------------------------------------------------- 1. Word Compare
  function renderCompare(host, ctx) {
    const { h, lookup } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Side-by-Side Word Compare' }),
        h('p', { class: 'sub', text: 'Compare definitions, pronunciation, word-list levels, and overlapping vs. unique synonyms for 2 or 3 words.' })
      )
    );
    const w1 = h('input', { type: 'text', class: 'math-in', placeholder: 'Word 1 (e.g. affect)', value: ctx.currentWord || 'affect' });
    const w2 = h('input', { type: 'text', class: 'math-in', placeholder: 'Word 2 (e.g. effect)', value: ctx.currentWord ? '' : 'effect' });
    const w3 = h('input', { type: 'text', class: 'math-in', placeholder: 'Word 3 (optional)' });
    const out = h('div', { class: 'cmp-out' });

    async function run() {
      const ws = [w1.value, w2.value, w3.value].map(s => LC.norm(s)).filter(Boolean);
      if (ws.length < 2) { out.replaceChildren(h('p', { class: 'empty', text: 'Enter at least two words to compare.' })); return; }
      out.replaceChildren(h('p', { class: 'dim', text: 'Loading entries…' }));
      const entries = await Promise.all(ws.map(async w => {
        try { return (await LC.entry(w)) || { word: w, missing: true }; } catch (e) { return { word: w, missing: true }; }
      }));
      out.replaceChildren();
      const grid = h('div', { class: 'cmp-grid', style: `grid-template-columns:repeat(${entries.length},minmax(0,1fr))` });
      const synSets = entries.map(extractSyns);
      const shared = new Set();
      if (synSets.length >= 2) {
        synSets[0].forEach(s => { if (synSets.slice(1).every(set => set.has(s))) shared.add(s); });
      }
      entries.forEach((e, idx) => {
        const col = h('div', { class: 'card cmp-col' });
        col.append(h('h2', null, h('a', { class: 'w', href: '#/w/' + encodeURIComponent(e.word), text: e.h || e.word, onclick: ev => { ev.preventDefault(); lookup(e.word); } })));
        if (e.p && e.p[0]) col.append(h('div', { class: 'dim', text: '/' + e.p[0] + '/  ·  ' + countSyllables(e.word) + ' syl.' }));
        else col.append(h('div', { class: 'dim', text: countSyllables(e.word) + ' syllable(s)' }));
        if (e.l) {
          const badges = h('div', { class: 'chip-wrap', style: 'margin:6px 0' });
          for (const k in e.l) badges.append(h('span', { class: 'pill', text: `${k.toUpperCase()}: ${Array.isArray(e.l[k]) ? e.l[k].join(' ') : e.l[k]}` }));
          col.append(badges);
        }
        col.append(h('p', { text: shortDef(e) }));
        const uniq = Array.from(synSets[idx]).filter(s => !shared.has(s)).slice(0, 18);
        if (uniq.length) {
          const box = h('div', { class: 'chip-wrap' }, h('strong', { text: 'Distinct synonyms: ', style: 'font-size:.82rem' }));
          uniq.forEach(s => box.append(h('button', { type: 'button', class: 'chip', text: s, onclick: () => lookup(s) })));
          col.append(box);
        }
        const ants = Array.from(extractAnts(e)).slice(0, 10);
        if (ants.length) {
          const box = h('div', { class: 'chip-wrap', style: 'margin-top:6px' }, h('strong', { text: 'Antonyms: ', style: 'font-size:.82rem' }));
          ants.forEach(s => box.append(h('button', { type: 'button', class: 'chip', text: s, onclick: () => lookup(s) })));
          col.append(box);
        }
        grid.append(col);
      });
      out.append(grid);
      if (shared.size) {
        const sBox = h('div', { class: 'card', style: 'margin-top:12px' }, h('h3', { text: `Shared synonyms (${shared.size})` }));
        const wrap = h('div', { class: 'chip-wrap' });
        Array.from(shared).slice(0, 40).forEach(s => wrap.append(h('button', { type: 'button', class: 'chip', text: s, onclick: () => lookup(s) })));
        sBox.append(wrap);
        out.append(sBox);
      }
    }

    const form = h('form', { class: 'math-row', onsubmit: e => { e.preventDefault(); run(); } }, w1, w2, w3, h('button', { type: 'submit', class: 'btn pri', text: 'Compare' }));
    const samples = h('div', { class: 'math-pad' }, h('span', { class: 'dim', text: 'Try: ' }));
    [['affect', 'effect'], ['big', 'large', 'massive'], ['imply', 'infer'], ['historic', 'historical']].forEach(pair => {
      samples.append(h('button', { type: 'button', class: 'chip', text: pair.join(' vs '), onclick: () => { w1.value = pair[0]; w2.value = pair[1]; w3.value = pair[2] || ''; run(); } }));
    });
    page.append(form, samples, out);
    host.append(page);
    if (w1.value && w2.value) run();
  }

  // ---------------------------------------------------------------- 2. Reverse Dictionary
  function renderReverse(host, ctx) {
    const { h, lookup } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Reverse Dictionary (Search Definitions)' }),
        h('p', { class: 'sub', text: 'Describe what a word means (e.g. "fear of heights", "short-lived", "study of stars") to find matching words.' })
      )
    );
    const qIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Describe a meaning or concept…' });
    const status = h('p', { class: 'dim' });
    const out = h('div', { class: 'ref-list' });
    let abort = 0;

    async function run() {
      const q = qIn.value.trim();
      if (q.length < 2) { status.textContent = 'Enter at least 2 characters.'; return; }
      const mySeq = ++abort;
      out.replaceChildren();
      status.textContent = 'Searching database…';

      // 1. Try server PHP API first (works when served from PHP + MariaDB/SQLite)
      try {
        const apiUrl = (LC.apiUrl ? LC.apiUrl() : 'api/api.php') + '?action=searchdef&q=' + encodeURIComponent(q);
        const resp = await fetch(apiUrl);
        if (resp.ok) {
          const data = await resp.json();
          if (mySeq !== abort) return;
          if (data && Array.isArray(data.results)) {
            status.textContent = `Found ${data.results.length} matching entries from the server database.`;
            drawResults(data.results);
            return;
          }
        }
      } catch (e) { /* fall through to offline search */ }

      // 2. Offline fallback: search idioms/confusables + scan Oxford 3000/5000 core vocabulary
      const terms = q.toLowerCase().split(/\s+/).filter(t => t.length >= 2);
      const hits = [];
      if (LC.desk && LC.desk.IDIOMS_QUOTES) {
        LC.desk.IDIOMS_QUOTES.forEach(it => {
          const hay = (it.text + ' ' + it.meaning).toLowerCase();
          if (terms.every(t => hay.includes(t))) hits.push({ word: it.text, def: it.meaning, src: it.kind });
        });
      }
      const core = [];
      ['ox3', 'ox5'].forEach(k => {
        const set = LC.listSet && LC.listSet(k);
        if (set) set.forEach(w => core.push(w));
      });
      const uniqCore = Array.from(new Set(core));
      status.textContent = `Searching offline core library (${uniqCore.length} words)…`;
      for (let i = 0; i < uniqCore.length; i += 60) {
        if (mySeq !== abort) return;
        const chunk = uniqCore.slice(i, i + 60);
        const es = await Promise.all(chunk.map(w => LC.entry(w).catch(() => null)));
        es.forEach(e => {
          if (!e) return;
          const d = shortDef(e);
          const hay = d.toLowerCase();
          if (terms.every(t => hay.includes(t))) hits.push({ word: e.word, def: d, src: 'Core' });
        });
        if (hits.length >= 60) break;
        if (i % 300 === 0) {
          status.textContent = `Searching offline… ${Math.min(100, Math.round((i / uniqCore.length) * 100))}% (${hits.length} matches)`;
          drawResults(hits);
        }
      }
      if (mySeq !== abort) return;
      status.textContent = `Found ${hits.length} match${hits.length === 1 ? '' : 'es'} offline.`;
      drawResults(hits);
    }

    function drawResults(list) {
      out.replaceChildren();
      if (!list.length) { out.append(h('p', { class: 'empty', text: 'No definitions matched. Try fewer or simpler keywords.' })); return; }
      list.slice(0, 80).forEach(r => {
        out.append(
          h('div', { class: 'card cf-card' },
            h('div', { class: 'f-head' },
              h('a', { class: 'w', href: '#/w/' + encodeURIComponent(r.word), text: r.word, onclick: e => { e.preventDefault(); lookup(r.word); } }),
              r.src ? h('span', { class: 'pill', text: r.src }) : null
            ),
            h('p', { text: r.def })
          )
        );
      });
    }

    const form = h('form', { class: 'math-row', onsubmit: e => { e.preventDefault(); run(); } }, qIn, h('button', { type: 'submit', class: 'btn pri', text: 'Search definitions' }));
    const ex = h('div', { class: 'math-pad' }, h('span', { class: 'dim', text: 'Try: ' }));
    ['fear of heights', 'short-lived', 'study of stars', 'speak softly', 'make better'].forEach(s => {
      ex.append(h('button', { type: 'button', class: 'chip', text: s, onclick: () => { qIn.value = s; run(); } }));
    });
    page.append(form, ex, status, out);
    host.append(page);
  }

  // ---------------------------------------------------------------- 3. Rhyme & Syllable Finder
  const RHYME_FAMILIES = [
    ['ight', 'ite', 'yte'], ['tion', 'sion', 'cian'], ['eam', 'eem', 'eme'], ['ain', 'ane', 'eign'],
    ['ay', 'ey', 'eigh'], ['oo', 'ue', 'ew', 'ough'], ['ow', 'ough', 'oe'], ['ear', 'eer', 'ere'],
    ['air', 'are', 'ear'], ['ore', 'oar', 'our', 'oor'], ['ake', 'ache', 'eak'], ['all', 'awl', 'aul']
  ];
  function renderRhymes(host, ctx) {
    const { h, lookup } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Rhyme & Syllable Finder' }),
        h('p', { class: 'sub', text: 'Find rhyming words and filter by syllable count across the 1.57M word index.' })
      )
    );
    const qIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Enter a word (e.g. light, dream, nation)…', value: ctx.currentWord || '' });
    const sylSel = h('select', null, [['0', 'Any syllables'], ['1', '1 syllable'], ['2', '2 syllables'], ['3', '3 syllables'], ['4', '4+ syllables']].map(([v, t]) => h('option', { value: v, text: t })));
    const commonChk = h('input', { type: 'checkbox', checked: true });
    const out = h('div', { class: 'rhyme-out' });

    function run() {
      const w = LC.norm(qIn.value).replace(/[^a-z]/g, '');
      if (w.length < 2) { out.replaceChildren(h('p', { class: 'empty', text: 'Enter a word of at least 2 letters.' })); return; }
      const sylTarget = Number(sylSel.value);
      const commonOnly = commonChk.checked;
      // derive rhyme suffixes: last vowel group + trailing consonants
      const m = w.match(/[aeiouy]+[^aeiouy]*$/);
      const tail = m ? m[0] : w.slice(-3);
      const endings = new Set([tail]);
      RHYME_FAMILIES.forEach(fam => { if (fam.some(e => w.endsWith(e))) fam.forEach(e => endings.add(e)); });

      const mask = commonOnly ? (LC.F.O | LC.F.T | LC.F.L) : 0;
      const found = new Map(); // syl -> words[]
      const total = LC.count();
      for (let i = 0; i < total; i++) {
        const cand = LC.wordAt(i);
        if (cand === w || cand.includes(' ') || cand.includes('-')) continue;
        if (mask && !(LC.flagsAt(i) & mask)) continue;
        let ok = false;
        for (const e of endings) { if (cand.length > e.length && cand.endsWith(e)) { ok = true; break; } }
        if (!ok) continue;
        const sc = countSyllables(cand);
        if (sylTarget && (sylTarget < 4 ? sc !== sylTarget : sc < 4)) continue;
        if (!found.has(sc)) found.set(sc, []);
        if (found.get(sc).length < 80) found.get(sc).push(cand);
      }
      out.replaceChildren();
      out.append(h('p', { class: 'dim', text: `"${w}" has ${countSyllables(w)} syllable(s). Matching endings: ${Array.from(endings).map(e => '-' + e).join(', ')}` }));
      const keys = Array.from(found.keys()).sort((a, b) => a - b);
      if (!keys.length) { out.append(h('p', { class: 'empty', text: 'No rhymes found. Try unchecking "Common words only".' })); return; }
      keys.forEach(sc => {
        const card = h('div', { class: 'card' }, h('h3', { text: `${sc} syllable${sc === 1 ? '' : 's'} (${found.get(sc).length})` }));
        const wrap = h('div', { class: 'chip-wrap' });
        found.get(sc).forEach(rw => wrap.append(h('button', { type: 'button', class: 'chip', text: rw, onclick: () => lookup(rw) })));
        card.append(wrap);
        out.append(card);
      });
    }

    const form = h('form', { class: 'math-row', onsubmit: e => { e.preventDefault(); run(); } },
      qIn, sylSel, h('label', { class: 'chk' }, commonChk, ' Common words only'), h('button', { type: 'submit', class: 'btn pri', text: 'Find rhymes' })
    );
    page.append(form, out);
    host.append(page);
    if (qIn.value) run();
  }

  // ---------------------------------------------------------------- 4. Readability & Text Analyzer
  const STOP_WORDS = new Set('the and for with that this from are was were has have had not but you all any can her his she him its our out who how why too use used into onto upon than then them they their there these those been being also such some more most very over under each other which while when where what will would could should may might shall must one two about just like make made back even only well'.split(' '));
  function renderAnalyzer(host, ctx) {
    const { h, lookup } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Readability & Vocabulary Analyzer' }),
        h('p', { class: 'sub', text: 'Paste any text to check reading level, speaking time, Oxford/Academic vocabulary level, and overused words.' })
      )
    );
    const ta = h('textarea', { class: 'math-ta', rows: 8, placeholder: 'Paste or type a paragraph, essay, or article here…' });
    const out = h('div', { class: 'an-out' });

    function analyze() {
      const txt = ta.value.trim();
      if (!txt) { out.replaceChildren(h('p', { class: 'empty', text: 'Paste some text above to analyze it.' })); return; }
      const words = (txt.match(/[A-Za-z][A-Za-z'\u2019-]*/g) || []).map(w => w.toLowerCase());
      const sents = txt.split(/[.!?]+/).filter(s => s.trim().length > 0);
      const nWords = words.length, nSents = Math.max(1, sents.length);
      const nSyl = words.reduce((a, w) => a + countSyllables(w), 0);
      const uniq = new Set(words);
      const fre = nWords ? 206.835 - 1.015 * (nWords / nSents) - 84.6 * (nSyl / nWords) : 0;
      const fk = nWords ? 0.39 * (nWords / nSents) + 11.8 * (nSyl / nWords) - 15.59 : 0;
      const freLabel = fre >= 80 ? 'Very easy' : fre >= 65 ? 'Plain English' : fre >= 50 ? 'Fairly difficult' : fre >= 30 ? 'Difficult / College' : 'Very complex';

      const ox3 = (LC.listSet && LC.listSet('ox3')) || new Set();
      const ox5 = (LC.listSet && LC.listSet('ox5')) || new Set();
      const opw = (LC.listSet && LC.listSet('opw')) || new Set();
      let cOx3 = 0, cOx5 = 0, cOpw = 0, cAdv = 0;
      const freq = new Map();
      words.forEach(w => {
        if (ox3.has(w)) cOx3++;
        else if (ox5.has(w)) cOx5++;
        else if (opw.has(w)) cOpw++;
        else if (w.length > 3) cAdv++;
        if (w.length >= 4 && !STOP_WORDS.has(w)) freq.set(w, (freq.get(w) || 0) + 1);
      });
      const top = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]).slice(0, 15);

      out.replaceChildren(
        h('div', { class: 'stat-grid' },
          h('div', { class: 'card stat' }, h('b', { text: String(nWords) }), h('span', { text: 'Words' })),
          h('div', { class: 'card stat' }, h('b', { text: String(uniq.size) }), h('span', { text: 'Unique words' })),
          h('div', { class: 'card stat' }, h('b', { text: String(nSents) }), h('span', { text: 'Sentences' })),
          h('div', { class: 'card stat' }, h('b', { text: Math.max(0, Math.round(fre)) + ' (' + freLabel + ')' }), h('span', { text: 'Flesch Reading Ease' })),
          h('div', { class: 'card stat' }, h('b', { text: 'Grade ' + Math.max(1, fk).toFixed(1) }), h('span', { text: 'Flesch-Kincaid Level' })),
          h('div', { class: 'card stat' }, h('b', { text: Math.max(1, Math.ceil(nWords / 220)) + ' min' }), h('span', { text: 'Est. reading time' }))
        ),
        h('div', { class: 'card' },
          h('h3', { text: 'Vocabulary Profile' }),
          h('p', { text: `Oxford 3000 (core): ${cOx3}  ·  Oxford 5000 (upper): ${cOx5}  ·  OPAL Academic: ${cOpw}  ·  Advanced / Specialist: ${cAdv}` })
        )
      );
      if (top.length) {
        const card = h('div', { class: 'card' }, h('h3', { text: 'Most Frequent Content Words (click to find synonyms)' }));
        const wrap = h('div', { class: 'chip-wrap' });
        top.forEach(([w, c]) => wrap.append(h('button', { type: 'button', class: 'chip', text: `${w} (×${c})`, onclick: () => lookup(w) })));
        card.append(wrap);
        out.append(card);
      }
    }

    ta.addEventListener('input', analyze);
    page.append(ta, out);
    host.append(page);
  }

  // ---------------------------------------------------------------- 5. Flashcards & Quiz
  const STUDY = { list: 'ox3', mode: 'flash', idx: 0, flipped: false, score: 0, asked: 0, deck: [] };
  function loadKnown() { try { return new Set(JSON.parse(localStorage.getItem('lc.study.known') || '[]')); } catch (e) { return new Set(); } }
  function saveKnown(set) { try { localStorage.setItem('lc.study.known', JSON.stringify(Array.from(set))); } catch (e) {} }

  function renderStudy(host, ctx) {
    const { h, lookup, lists } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Vocabulary Flashcards & Quiz' }),
        h('p', { class: 'sub', text: 'Study words from your personal lists or the built-in Oxford, Longman, and OPAL lists.' })
      )
    );
    const known = loadKnown();
    const opts = [
      ['ox3', 'Oxford 3000'], ['ox5', 'Oxford 5000'], ['lm', 'Longman 3000'], ['opw', 'OPAL Written'], ['ops', 'OPAL Spoken'],
      ...Object.keys(lists || {}).map(n => ['my:' + n, 'My list: ' + n + ' (' + lists[n].length + ')'])
    ];
    const sel = h('select', { onchange: () => { STUDY.list = sel.value; buildDeck(); drawCard(); } }, opts.map(([v, t]) => h('option', { value: v, selected: STUDY.list === v, text: t })));
    const mFlash = h('button', { type: 'button', class: 'btn ' + (STUDY.mode === 'flash' ? 'pri' : ''), text: '🃏 Flashcards', onclick: () => { STUDY.mode = 'flash'; renderStudy(host, ctx); } });
    const mQuiz = h('button', { type: 'button', class: 'btn ' + (STUDY.mode === 'quiz' ? 'pri' : ''), text: '✅ Multiple-Choice Quiz', onclick: () => { STUDY.mode = 'quiz'; renderStudy(host, ctx); } });
    const cardHost = h('div', { class: 'study-host' });

    function buildDeck() {
      let arr = [];
      if (STUDY.list.startsWith('my:')) arr = (lists[STUDY.list.slice(3)] || []).slice();
      else { const set = LC.listSet && LC.listSet(STUDY.list); if (set) arr = Array.from(set); }
      // shuffle
      for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
      STUDY.deck = arr; STUDY.idx = 0; STUDY.flipped = false;
    }

    async function drawCard() {
      cardHost.replaceChildren();
      if (!STUDY.deck.length) { cardHost.append(h('p', { class: 'empty', text: 'This list is empty. Add words to it or pick another list.' })); return; }
      const w = STUDY.deck[STUDY.idx % STUDY.deck.length];
      const e = (await LC.entry(w).catch(() => null)) || { word: w };

      if (STUDY.mode === 'flash') {
        const card = h('div', { class: 'card flash-card' });
        card.append(
          h('div', { class: 'dim', text: `Card ${(STUDY.idx % STUDY.deck.length) + 1} of ${STUDY.deck.length}  ·  Mastered: ${known.size}` }),
          h('h2', { class: 'flash-word', text: e.h || w }),
          e.p && e.p[0] ? h('div', { class: 'dim', text: '/' + e.p[0] + '/' }) : null
        );
        if (STUDY.flipped) {
          const syns = Array.from(extractSyns(e)).slice(0, 8);
          card.append(
            h('p', { class: 'flash-def', text: shortDef(e) }),
            syns.length ? h('p', { class: 'dim', text: 'Synonyms: ' + syns.join(', ') }) : null,
            h('div', { class: 'math-row', style: 'justify-content:center;margin-top:12px' },
              h('button', { type: 'button', class: 'btn pri', text: '✔ Got it', onclick: () => { known.add(w); saveKnown(known); STUDY.idx++; STUDY.flipped = false; drawCard(); } }),
              h('button', { type: 'button', class: 'btn', text: '↻ Review again', onclick: () => { known.delete(w); saveKnown(known); STUDY.deck.push(w); STUDY.idx++; STUDY.flipped = false; drawCard(); } }),
              h('button', { type: 'button', class: 'btn sm', text: 'Open full entry', onclick: () => lookup(w) })
            )
          );
        } else {
          card.append(
            h('div', { class: 'math-row', style: 'justify-content:center;margin-top:14px' },
              h('button', { type: 'button', class: 'btn pri', text: 'Flip to reveal meaning', onclick: () => { STUDY.flipped = true; drawCard(); } }),
              h('button', { type: 'button', class: 'btn', text: 'Skip →', onclick: () => { STUDY.idx++; STUDY.flipped = false; drawCard(); } })
            )
          );
        }
        cardHost.append(card);
      } else {
        // Quiz mode: 4 choices
        const choices = [w];
        while (choices.length < Math.min(4, STUDY.deck.length)) {
          const pick = STUDY.deck[Math.floor(Math.random() * STUDY.deck.length)];
          if (!choices.includes(pick)) choices.push(pick);
        }
        choices.sort(() => Math.random() - 0.5);
        const card = h('div', { class: 'card flash-card' });
        const feedback = h('p', { class: 'dim' });
        card.append(
          h('div', { class: 'dim', text: `Score: ${STUDY.score} / ${STUDY.asked}` }),
          h('p', { class: 'flash-def', text: shortDef(e) })
        );
        const grid = h('div', { class: 'quiz-grid' });
        choices.forEach(ch => {
          const b = h('button', { type: 'button', class: 'btn', text: ch, onclick: () => {
            if (b.disabled) return;
            STUDY.asked++;
            grid.querySelectorAll('button').forEach(x => { x.disabled = true; });
            if (ch === w) { STUDY.score++; feedback.textContent = `✔ Correct! "${w}"`; }
            else { feedback.textContent = `✘ The answer was "${w}".`; }
            card.append(h('div', { class: 'math-row', style: 'justify-content:center;margin-top:10px' },
              h('button', { type: 'button', class: 'btn pri', text: 'Next question →', onclick: () => { STUDY.idx++; drawCard(); } }),
              h('button', { type: 'button', class: 'btn sm', text: 'Look up ' + w, onclick: () => lookup(w) })
            ));
          } });
          grid.append(b);
        });
        card.append(grid, feedback);
        cardHost.append(card);
      }
    }

    page.append(h('div', { class: 'math-row' }, sel, mFlash, mQuiz), cardHost);
    host.append(page);
    if (!STUDY.deck.length) buildDeck();
    drawCard();
  }

  // ---------------------------------------------------------------- 6. Word Roots, Prefixes & Suffixes
  const ROOTS = [
    ['anti-', 'Prefix (Greek)', 'against, opposite', 'antibiotic, antidote, antipathy', 'starts', 'anti'],
    ['auto-', 'Prefix (Greek)', 'self', 'autobiography, autonomy, automatic', 'starts', 'auto'],
    ['bene-', 'Prefix (Latin)', 'good, well', 'benefit, benevolent, benediction', 'starts', 'bene'],
    ['bio-', 'Root (Greek)', 'life', 'biology, biography, biosphere', 'contains', 'bio'],
    ['chron-', 'Root (Greek)', 'time', 'chronology, chronic, synchronize', 'contains', 'chron'],
    ['circum-', 'Prefix (Latin)', 'around', 'circumference, circumvent, circumstance', 'starts', 'circum'],
    ['contra-', 'Prefix (Latin)', 'against', 'contradict, contrast, contrary', 'starts', 'contra'],
    ['dict-', 'Root (Latin)', 'say, speak', 'dictionary, predict, verdict', 'contains', 'dict'],
    ['geo-', 'Root (Greek)', 'earth', 'geography, geology, geometry', 'starts', 'geo'],
    ['graph / gram', 'Root (Greek)', 'write, draw', 'autograph, telegram, graphic', 'contains', 'graph'],
    ['hydro-', 'Root (Greek)', 'water', 'hydrate, hydroelectric, hydrogen', 'starts', 'hydro'],
    ['log / ology', 'Root (Greek)', 'word, study, reason', 'logic, biology, dialogue', 'ends', 'ology'],
    ['mal-', 'Prefix (Latin)', 'bad, ill', 'malfunction, malice, dismal', 'starts', 'mal'],
    ['micro-', 'Prefix (Greek)', 'small', 'microscope, microchip, microbe', 'starts', 'micro'],
    ['morph-', 'Root (Greek)', 'form, shape', 'metamorphosis, amorphous, morphology', 'contains', 'morph'],
    ['multi-', 'Prefix (Latin)', 'many', 'multiply, multitude, multimedia', 'starts', 'multi'],
    ['omni-', 'Prefix (Latin)', 'all', 'omnipotent, omnivore, omnipresent', 'starts', 'omni'],
    ['path-', 'Root (Greek)', 'feeling, disease', 'empathy, sympathy, pathology', 'contains', 'path'],
    ['phil-', 'Root (Greek)', 'love', 'philosophy, philanthropy, bibliophile', 'contains', 'phil'],
    ['phon-', 'Root (Greek)', 'sound, voice', 'telephone, symphony, phonics', 'contains', 'phon'],
    ['photo-', 'Root (Greek)', 'light', 'photograph, photosynthesis, photon', 'starts', 'photo'],
    ['poly-', 'Prefix (Greek)', 'many', 'polygon, polyglot, polymer', 'starts', 'poly'],
    ['port-', 'Root (Latin)', 'carry', 'transport, portable, export', 'contains', 'port'],
    ['psych-', 'Root (Greek)', 'mind, soul', 'psychology, psyche, psychic', 'starts', 'psych'],
    ['scope', 'Suffix (Greek)', 'look, see', 'telescope, microscope, kaleidoscope', 'ends', 'scope'],
    ['scrib / script', 'Root (Latin)', 'write', 'describe, manuscript, prescription', 'contains', 'script'],
    ['spect-', 'Root (Latin)', 'look, watch', 'inspect, spectacle, perspective', 'contains', 'spect'],
    ['sub-', 'Prefix (Latin)', 'under, below', 'submarine, subtle, substitute', 'starts', 'sub'],
    ['tele-', 'Prefix (Greek)', 'far, distant', 'telescope, television, teleport', 'starts', 'tele'],
    ['therm-', 'Root (Greek)', 'heat', 'thermometer, thermal, thermostat', 'contains', 'therm'],
    ['trans-', 'Prefix (Latin)', 'across, beyond', 'transport, translate, transform', 'starts', 'trans'],
    ['-phobia', 'Suffix (Greek)', 'fear of', 'acrophobia, claustrophobia, xenophobia', 'ends', 'phobia'],
    ['-cide', 'Suffix (Latin)', 'kill, cut', 'pesticide, herbicide, decide', 'ends', 'cide']
  ];

  function renderRoots(host, ctx) {
    const { h, findWords } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Word Roots, Prefixes & Suffixes' }),
        h('p', { class: 'sub', text: 'Explore common Latin and Greek building blocks and search matching words in the 1.57M word dictionary.' })
      )
    );
    const qIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Filter roots or meanings (e.g. time, write, fear, bio)…' });
    const listBox = h('div', { class: 'ref-list' });

    function draw() {
      listBox.replaceChildren();
      const q = qIn.value.trim().toLowerCase();
      const items = ROOTS.filter(r => !q || r.slice(0, 4).join(' ').toLowerCase().includes(q));
      items.forEach(([root, kind, meaning, ex, fmode, fval]) => {
        listBox.append(
          h('div', { class: 'card cf-card' },
            h('div', { class: 'f-head' },
              h('strong', { text: root }),
              h('span', { class: 'pill', text: kind }),
              h('button', { type: 'button', class: 'btn sm', text: 'Find in dictionary →', onclick: () => findWords(fmode, fval) })
            ),
            h('p', { text: `Meaning: ${meaning}  ·  Examples: ${ex}` })
          )
        );
      });
    }
    qIn.addEventListener('input', draw);
    page.append(h('div', { class: 'math-row' }, qIn), listBox);
    host.append(page);
    draw();
  }

  LC.tools = {
    countSyllables, cite,
    renderCompare, renderReverse, renderRhymes, renderAnalyzer, renderStudy, renderRoots
  };
})();
