/* LibraryCraft Interactive Reading Room & Research Bibliography Builder:
 * 1. Reading Room: Open .txt/.md/.html or paste text, click any word for instant inline dictionary lookup,
 *    highlight-to-clip to Notes Shelf or Flashcard Studio, and save reading bookmarks.
 * 2. Research & Bibliography Builder: Manage Book/Website/Paper/Dictionary sources, auto-format in
 *    APA 7, MLA 9, Chicago, or BibTeX, and copy/export cleanly.
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  const loadLS = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const saveLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  const SAMPLE_DOC = {
    title: 'Sample Reading: The Architecture of Knowledge',
    body: 'A great reference library bridges curiosity and precision. Whether you are exploring etymology, verifying a mathematical theorem, or studying the periodic table of elements, rapid lookup transforms passive reading into active inquiry.\n\nClick any word in this Reading Room to inspect its definition inline without losing your place. Highlight any sentence or key concept and clip it straight to your Notes Shelf or Flashcard Studio for later review.\n\nYou can also open any .txt, .md, or .html book, manual, or study guide from your computer and save bookmarks as you read.'
  };

  // ---------------------------------------------------------------- 1. INTERACTIVE READING ROOM
  const RSTATE = {
    doc: loadLS('lc.reader.doc', SAMPLE_DOC),
    marks: loadLS('lc.reader.marks', []),
    fontSize: 17
  };

  function renderReader(host, ctx) {
    const { h, lookup, toast } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page basic-page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Interactive Reading Room' }),
        h('p', { class: 'sub', text: 'Open .txt, .md, or .html books & manuals. Click any word for an instant inline definition, or highlight text to clip to Notes or Flashcards.' })
      )
    );

    const fileIn = h('input', {
      type: 'file', accept: '.txt,.md,.html,.htm', hidden: true,
      onchange: async () => {
        if (!fileIn.files[0]) return;
        let txt = await fileIn.files[0].text();
        if (/\.html?$/i.test(fileIn.files[0].name)) {
          const tmp = document.createElement('div');
          tmp.innerHTML = txt.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '');
          txt = tmp.textContent || tmp.innerText || '';
        }
        RSTATE.doc = { title: fileIn.files[0].name, body: txt.trim() };
        saveLS('lc.reader.doc', RSTATE.doc);
        toast('Opened ' + fileIn.files[0].name);
        renderReader(host, ctx);
      }
    });

    const glance = h('div', { class: 'card', style: 'margin:8px 0;padding:10px 14px;display:none' });
    const textHost = h('div', { class: 'card', style: `padding:18px 22px;line-height:1.75;font-size:${RSTATE.fontSize}px` });

    async function showQuickWord(rawWord) {
      const w = LC.norm(rawWord);
      if (!w) return;
      glance.style.display = 'block';
      glance.replaceChildren(h('span', { class: 'dim', text: `Looking up "${w}"…` }));
      const e = await LC.entry(w).catch(() => null);
      const def = (e && e.o && e.o[0] && e.o[0][0]) || (e && e.t && e.t[0] && e.t[0][2] && e.t[0][2][0]) || (e && e.w && e.w[0] && e.w[0][1].slice(0, 220)) || 'No definition found in core sources.';
      glance.replaceChildren(
        h('div', { class: 'f-head' },
          h('strong', { text: (e && e.h) || w }),
          e && e.p && e.p[0] ? h('span', { class: 'dim', text: '/' + e.p[0] + '/' }) : null,
          h('button', { type: 'button', class: 'btn sm pri', style: 'margin-left:auto', text: 'Open Full Entry', onclick: () => lookup(w) }),
          h('button', { type: 'button', class: 'btn sm', text: '✕', onclick: () => { glance.style.display = 'none'; } })
        ),
        h('p', { style: 'margin:4px 0 0', text: def })
      );
    }

    function drawText() {
      textHost.replaceChildren(h('h2', { style: 'margin-top:0', text: RSTATE.doc.title }));
      const paras = String(RSTATE.doc.body || '').split(/\n\s*\n/).slice(0, 400);
      paras.forEach((p, pIdx) => {
        const pEl = h('p', { id: 'rp_' + pIdx, style: 'margin:0 0 14px' });
        const re = /[A-Za-z][A-Za-z'\u2019-]*/g;
        let last = 0, m;
        while ((m = re.exec(p))) {
          if (m.index > last) pEl.append(p.slice(last, m.index));
          const word = m[0];
          pEl.append(h('span', {
            class: 'rw', style: 'cursor:pointer;border-bottom:1px dotted transparent',
            onmouseenter: ev => { ev.currentTarget.style.borderBottomColor = 'var(--amber-d)'; },
            onmouseleave: ev => { ev.currentTarget.style.borderBottomColor = 'transparent'; },
            onclick: () => showQuickWord(word),
            text: word
          }));
          last = m.index + word.length;
        }
        if (last < p.length) pEl.append(p.slice(last));
        textHost.append(pEl);
      });
    }

    function getSelected() {
      const s = String(window.getSelection ? window.getSelection() : '').trim();
      return s;
    }

    const bar = h('div', { class: 'math-row' },
      h('button', { type: 'button', class: 'btn pri sm', text: '📂 Open Book / File', onclick: () => fileIn.click() }),
      h('button', { type: 'button', class: 'btn sm', text: '✎ Paste Text', onclick: () => {
        const txt = window.prompt('Paste text to read:', RSTATE.doc.body.slice(0, 200));
        if (txt && txt.trim()) { RSTATE.doc = { title: 'Pasted Reading', body: txt.trim() }; saveLS('lc.reader.doc', RSTATE.doc); renderReader(host, ctx); }
      } }),
      h('button', { type: 'button', class: 'btn sm', text: '📓 Clip Selection to Notes', onclick: () => {
        const s = getSelected();
        if (!s) { toast('Highlight some text first'); return; }
        const notes = loadLS('lc.notes', []);
        notes.unshift({ id: 'n' + Date.now(), title: 'Clip from ' + RSTATE.doc.title, tags: 'reading-clip', body: s, pinned: false, updated: Date.now() });
        saveLS('lc.notes', notes);
        toast('Clipped to Notes Shelf!');
      } }),
      h('button', { type: 'button', class: 'btn sm', text: '🃏 Clip to Flashcards', onclick: () => {
        const s = getSelected();
        if (!s) { toast('Highlight some text first'); return; }
        const front = window.prompt('Flashcard Front (question or term):', s.slice(0, 60));
        if (!front) return;
        const decks = loadLS('lc.learn.decks', []);
        if (!decks.length) decks.push({ id: 'd' + Date.now(), name: 'Reading Clips', subject: 'Reading', cards: [] });
        decks[0].cards.unshift({ front: front.trim(), back: s, hint: RSTATE.doc.title });
        saveLS('lc.learn.decks', decks);
        if (LC.learn) LC.learn.state.decks = decks;
        toast('Added card to "' + decks[0].name + '"');
      } }),
      h('button', { type: 'button', class: 'btn sm', text: '🔖 Bookmark', onclick: () => {
        const s = getSelected() || RSTATE.doc.title;
        RSTATE.marks.unshift({ title: RSTATE.doc.title, snippet: s.slice(0, 80), at: new Date().toLocaleString() });
        saveLS('lc.reader.marks', RSTATE.marks.slice(0, 20));
        toast('Bookmark saved');
        renderReader(host, ctx);
      } }),
      h('button', { type: 'button', class: 'btn sm', text: 'A−', onclick: () => { RSTATE.fontSize = Math.max(13, RSTATE.fontSize - 2); textHost.style.fontSize = RSTATE.fontSize + 'px'; } }),
      h('button', { type: 'button', class: 'btn sm', text: 'A+', onclick: () => { RSTATE.fontSize = Math.min(26, RSTATE.fontSize + 2); textHost.style.fontSize = RSTATE.fontSize + 'px'; } }),
      fileIn
    );

    const marksCard = h('div', { class: 'card', style: 'margin-top:12px' }, h('h3', { text: `Saved Bookmarks (${RSTATE.marks.length})` }));
    if (!RSTATE.marks.length) marksCard.append(h('p', { class: 'dim', text: 'No bookmarks yet.' }));
    else RSTATE.marks.slice(0, 10).forEach((b, i) => {
      marksCard.append(h('div', { class: 'math-row', style: 'border-bottom:1px solid var(--line);padding:4px 0' },
        h('span', { text: `🔖 ${b.title}: “${b.snippet}” (${b.at})` }),
        h('button', { type: 'button', class: 'btn sm', style: 'margin-left:auto', text: '✕', onclick: () => { RSTATE.marks.splice(i, 1); saveLS('lc.reader.marks', RSTATE.marks); renderReader(host, ctx); } })
      ));
    });

    drawText();
    page.append(bar, glance, textHost, marksCard);
    host.append(page);
  }

  // ---------------------------------------------------------------- 2. RESEARCH & BIBLIOGRAPHY BUILDER
  const DEFAULT_BIB = [
    { id: 's1', type: 'book', author: 'Knuth, Donald E.', year: '1997', title: 'The Art of Computer Programming, Vol. 1', pub: 'Addison-Wesley', url: '' },
    { id: 's2', type: 'web', author: 'LibraryCraft', year: '2026', title: 'LibraryCraft Reference & Math Suite', pub: 'Craft Apps', url: 'https://github.com/xoxide101/librarycraft' }
  ];
  const BSTATE = { items: loadLS('lc.biblio', DEFAULT_BIB), style: 'apa' };

  function formatBib(it, style) {
    const a = it.author || 'Anonymous', y = it.year || 'n.d.', t = it.title || 'Untitled', p = it.pub || '', u = it.url || '';
    if (style === 'mla') return `${a}. ${t}.${p ? ' ' + p + ',' : ''} ${y}.${u ? ' ' + u + '.' : ''}`;
    if (style === 'chicago') return `${a}. ${t}.${p ? ' ' + p + ',' : ''} ${y}.${u ? ' ' + u + '.' : ''}`;
    if (style === 'bibtex') {
      const key = (a.split(/[,\s]+/)[0] || 'ref').toLowerCase().replace(/[^a-z]/g, '') + y;
      const kind = it.type === 'book' ? 'book' : it.type === 'paper' ? 'article' : 'misc';
      return `@${kind}{${key},\n  author = {${a}},\n  title = {${t}},\n  year = {${y}},${p ? `\n  publisher = {${p}},` : ''}${u ? `\n  url = {${u}}` : ''}\n}`;
    }
    return `${a} (${y}). ${t}.${p ? ' ' + p + '.' : ''}${u ? ' ' + u : ''}`;
  }

  function renderBiblio(host, ctx) {
    const { h, copyText, download } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Research & Bibliography Builder' }),
        h('p', { class: 'sub', text: 'Collect sources and format your bibliography in APA 7, MLA 9, Chicago, or BibTeX.' })
      )
    );
    const persist = () => saveLS('lc.biblio', BSTATE.items);

    const sType = h('select', null, [['book', 'Book'], ['web', 'Website'], ['paper', 'Article / Paper'], ['dict', 'Dictionary / Reference']].map(([v, t]) => h('option', { value: v, text: t })));
    const sAuth = h('input', { type: 'text', class: 'math-in', placeholder: 'Author (e.g. Smith, Jane)' });
    const sYear = h('input', { type: 'text', value: String(new Date().getFullYear()), style: 'width:80px', placeholder: 'Year' });
    const sTitle = h('input', { type: 'text', class: 'math-in', placeholder: 'Title' });
    const sPub = h('input', { type: 'text', class: 'math-in', placeholder: 'Publisher / Journal / Website name' });
    const sUrl = h('input', { type: 'text', class: 'math-in', placeholder: 'URL or DOI (optional)' });

    const addForm = h('form', {
      class: 'card', style: 'margin-bottom:12px',
      onsubmit: e => {
        e.preventDefault();
        if (!sTitle.value.trim()) return;
        BSTATE.items.unshift({ id: 's' + Date.now(), type: sType.value, author: sAuth.value.trim(), year: sYear.value.trim(), title: sTitle.value.trim(), pub: sPub.value.trim(), url: sUrl.value.trim() });
        persist(); renderBiblio(host, ctx);
      }
    },
      h('h3', { text: 'Add Source' }),
      h('div', { class: 'math-row' }, sType, sAuth, sYear),
      h('div', { class: 'math-row' }, sTitle, sPub, sUrl, h('button', { type: 'submit', class: 'btn pri sm', text: '+ Add Source' }))
    );

    const styleBar = h('div', { class: 'math-row' },
      [['apa', 'APA 7'], ['mla', 'MLA 9'], ['chicago', 'Chicago'], ['bibtex', 'BibTeX']].map(([k, l]) =>
        h('button', { type: 'button', class: 'btn sm' + (BSTATE.style === k ? ' pri' : ''), text: l, onclick: () => { BSTATE.style = k; renderBiblio(host, ctx); } })
      ),
      h('button', { type: 'button', class: 'btn sm', style: 'margin-left:auto', text: '📋 Copy All', onclick: () => copyText(BSTATE.items.map(i => formatBib(i, BSTATE.style)).join('\n\n'), 'Bibliography copied') }),
      h('button', { type: 'button', class: 'btn sm', text: '⬇ Export .bib', onclick: () => download('librarycraft-refs.bib', BSTATE.items.map(i => formatBib(i, 'bibtex')).join('\n\n') + '\n', 'text/plain') })
    );

    const outBox = h('div', { class: 'ref-list' });
    BSTATE.items.forEach((it, idx) => {
      outBox.append(h('div', { class: 'card cf-card' },
        h('div', { class: 'f-head' },
          h('span', { class: 'pill', text: it.type.toUpperCase() }),
          h('button', { type: 'button', class: 'btn sm', style: 'margin-left:auto', text: 'Copy', onclick: () => copyText(formatBib(it, BSTATE.style), 'Citation copied') }),
          h('button', { type: 'button', class: 'btn sm', text: '✕', onclick: () => { BSTATE.items.splice(idx, 1); persist(); renderBiblio(host, ctx); } })
        ),
        h('pre', { class: 'st-m', style: 'margin-top:6px', text: formatBib(it, BSTATE.style) })
      ));
    });

    page.append(addForm, styleBar, outBox);
    host.append(page);
  }

  LC.reader = { renderReader, renderBiblio };
})();
