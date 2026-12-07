/* LibraryCraft Learning, Flashcard Studio & Test Publishing Suite:
 * 1. Universal Flashcard Creator — create custom decks OR auto-pull cards from LibraryCraft data
 *    (Periodic Table, Math Formulas, CODATA Constants, World Capitals, Fallacies, HTTP/Ports, Solar System, Oxford/Saved Words)
 * 2. Test Builder, Runner & Publisher — create MC / True-False / Short-Answer tests, auto-generate questions from system data,
 *    take & auto-score live, Save/Open JSON, Publish standalone Student Test HTML + separate Answer/Scoring Key
 * 3. Course & Learning Module Builder — multi-lesson courses with readings ([[word]] links), linked decks & quizzes, progress bar, Save/Open/Publish
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  // ---------------------------------------------------------------- Storage helpers
  const loadLS = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const saveLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------------------------------------------------------------- Pull cards / questions from LibraryCraft system data
  const SYSTEM_SOURCES = [
    ['elements', '⚛ Science: Periodic Table (118 Elements)'],
    ['space', '🪐 Science: Solar System Worlds'],
    ['constants', '🔬 Science: CODATA Constants'],
    ['formulas', '📐 Math: Standard Formulas (38)'],
    ['http', '💻 Computers: HTTP Status Codes'],
    ['ports', '💻 Computers: Network Ports'],
    ['fallacies', '🧠 Reference: Logical Fallacies & Biases'],
    ['capitals', '🌍 Reference: World Countries & Capitals'],
    ['confusables', '⚖ Language: Confusable Words'],
    ['idioms', '❝ Language: Idioms & Proverbs'],
    ['ox3', '📖 Language: Oxford 3000 Words (random sample)']
  ];

  async function pullCardsFromSystem(srcKey, count = 15) {
    const pickN = (arr, n) => arr.slice().sort(() => Math.random() - 0.5).slice(0, n);
    if (srcKey === 'elements' && LC.science && LC.science.EL_DATA) {
      return pickN(LC.science.EL_DATA, count).map(e => ({
        front: `${e.sym} (Atomic #${e.z})`,
        back: `${e.name} — Mass: ${e.mass} u · ${e.phase}. ${e.summary}`,
        hint: `Period ${e.period}, Group ${e.group}`,
        answer: e.name
      }));
    }
    if (srcKey === 'space' && LC.devref && LC.devref.BODIES) {
      return pickN(LC.devref.BODIES, count).map(b => ({
        front: `${b[0]} (${b[1]})`,
        back: `Diameter: ${b[3].toLocaleString()} km · Gravity: ${b[4]} m/s² · Moons: ${b[7]}. ${b[9]}`,
        hint: b[2] ? `${b[2]} AU from Sun` : 'Center of Solar System',
        answer: b[1]
      }));
    }
    if (srcKey === 'constants' && LC.world && LC.world.CONSTANTS) {
      return pickN(LC.world.CONSTANTS, count).map(c => ({
        front: `${c[0]} — ${c[1]}`,
        back: `${c[2]} ${c[3]} (${c[4]})`,
        hint: c[3],
        answer: c[2]
      }));
    }
    if (srcKey === 'formulas' && LC.math && LC.math.FORMULAS) {
      return pickN(LC.math.FORMULAS, count).map(f => ({
        front: `${f.name} (${f.cat})`,
        back: `${f.eq} — ${f.desc}`,
        hint: f.cat,
        answer: f.eq
      }));
    }
    if (srcKey === 'http' && LC.devref && LC.devref.HTTP_CODES) {
      return pickN(LC.devref.HTTP_CODES, count).map(r => ({
        front: `HTTP ${r[0]}`,
        back: `${r[1]} — ${r[2]}`,
        hint: 'HTTP Status Code',
        answer: r[1]
      }));
    }
    if (srcKey === 'ports' && LC.devref && LC.devref.PORTS) {
      return pickN(LC.devref.PORTS, count).map(r => ({
        front: `Port ${r[0]}`,
        back: `${r[1]} — ${r[2]}`,
        hint: 'Network Port',
        answer: r[1]
      }));
    }
    if (srcKey === 'fallacies' && LC.handbook && LC.handbook.FALLACIES) {
      return pickN(LC.handbook.FALLACIES, count).map(r => ({
        front: r[0],
        back: `${r[2]} Example: ${r[3]}`,
        hint: r[1],
        answer: r[0]
      }));
    }
    if (srcKey === 'capitals' && LC.world && LC.world.COUNTRIES) {
      return pickN(LC.world.COUNTRIES, count).map(r => ({
        front: `Capital of ${r[0]}`,
        back: `${r[1]} (${r[2]} · Currency: ${r[4]} · Dial: ${r[5]})`,
        hint: r[2],
        answer: r[1]
      }));
    }
    if (srcKey === 'confusables' && LC.desk && LC.desk.CONFUSABLES) {
      return pickN(LC.desk.CONFUSABLES, count).map(([ws, d]) => ({
        front: ws.join(' / '),
        back: d,
        hint: 'Confusable Words',
        answer: ws[0]
      }));
    }
    if (srcKey === 'idioms' && LC.desk && LC.desk.IDIOMS_QUOTES) {
      return pickN(LC.desk.IDIOMS_QUOTES.filter(x => x.kind !== 'Quotation'), count).map(it => ({
        front: it.text,
        back: it.meaning,
        hint: it.kind,
        answer: it.text
      }));
    }
    if (srcKey === 'ox3' && LC.listSet) {
      const set = LC.listSet('ox3');
      if (set) {
        const ws = pickN(Array.from(set), count);
        const cards = [];
        for (const w of ws) {
          const e = await LC.entry(w).catch(() => null);
          const def = (e && e.o && e.o[0] && e.o[0][0]) || (e && e.t && e.t[0] && e.t[0][2] && e.t[0][2][0]) || (e && e.w && e.w[0] && e.w[0][1].slice(0, 140)) || 'Look up in dictionary';
          cards.push({ front: w, back: def, hint: 'Oxford 3000', answer: w });
        }
        return cards;
      }
    }
    return [];
  }

  // Generate MC questions from any system source
  async function generateQuestionsFromSystem(srcKey, count = 8) {
    const cards = await pullCardsFromSystem(srcKey, Math.max(count, 10));
    if (cards.length < 4) return [];
    const qs = [];
    for (let i = 0; i < Math.min(count, cards.length); i++) {
      const c = cards[i];
      const correct = c.answer || c.back.slice(0, 80);
      const pool = cards.filter((_, j) => j !== i).map(x => x.answer || x.back.slice(0, 80)).filter(x => x !== correct);
      const distractors = pool.sort(() => Math.random() - 0.5).slice(0, 3);
      const choices = [correct, ...distractors].sort(() => Math.random() - 0.5);
      qs.push({
        id: 'q' + Date.now() + '_' + i,
        type: 'mc',
        prompt: srcKey === 'elements' ? `Which element has symbol & atomic number: ${c.front}?`
          : srcKey === 'capitals' ? `What is the ${c.front}?`
          : srcKey === 'http' ? `What does ${c.front} mean?`
          : srcKey === 'ports' ? `Which service uses ${c.front}?`
          : `Identify: ${c.front}`,
        choices,
        answer: correct,
        points: 1,
        explain: c.back
      });
    }
    return qs;
  }

  // ---------------------------------------------------------------- Default Starter Data
  const DEFAULT_DECKS = [
    {
      id: 'd_chem', name: 'Essential Elements Starter', subject: 'Science',
      cards: [
        { front: 'Au (Atomic #79)', back: 'Gold — Malleable, non-tarnishing noble metal (196.97 u).', hint: 'Transition metal' },
        { front: 'Fe (Atomic #26)', back: 'Iron — Backbone of steel and hemoglobin (55.845 u).', hint: 'Period 4, Group 8' },
        { front: 'Si (Atomic #14)', back: 'Silicon — Foundation of microchips and solar cells (28.085 u).', hint: 'Metalloid' },
        { front: 'O (Atomic #8)', back: 'Oxygen — 21% of Earth’s atmosphere (15.999 u).', hint: 'Reactive nonmetal' }
      ]
    }
  ];

  const DEFAULT_TESTS = [
    {
      id: 't_gen', title: 'General Science & Math Quick Check', subject: 'STEM', author: 'LibraryCraft', keyCode: 'LC-KEY-101',
      questions: [
        { id: 'q1', type: 'mc', prompt: 'Which chemical element has the symbol Au?', choices: ['Silver', 'Gold', 'Argon', 'Aluminum'], answer: 'Gold', points: 2, explain: 'Au comes from the Latin "aurum" (Gold, atomic #79).' },
        { id: 'q2', type: 'tf', prompt: 'True or False: In a right triangle with legs 3 and 4, the hypotenuse is 5.', choices: ['True', 'False'], answer: 'True', points: 2, explain: 'By the Pythagorean Theorem: √(3² + 4²) = √25 = 5.' },
        { id: 'q3', type: 'short', prompt: 'What HTTP status code means "Not Found"?', choices: [], answer: '404', points: 2, explain: 'HTTP 404 indicates the requested resource does not exist.' }
      ]
    }
  ];

  const DEFAULT_COURSES = [
    {
      id: 'c_chem', title: 'Intro to Chemistry & the Periodic Table', subject: 'Science',
      desc: 'A bite-sized self-paced course covering atomic structure, element families, and key chemical symbols.',
      lessons: [
        { id: 'l1', title: '1. Atoms, Protons & Atomic Number', done: false, deckId: 'd_chem', testId: '', body: 'Every element is defined by its atomic number (Z)—the number of protons in its nucleus. Look up [[atom]], [[proton]], and [[isotope]] in LibraryCraft’s dictionary, then open the Periodic Table under Science to inspect [[carbon]] (#6) and [[oxygen]] (#8).' },
        { id: 'l2', title: '2. Metals, Metalloids & Noble Gases', done: false, deckId: 'd_chem', testId: 't_gen', body: 'Elements on the left are reactive metals (like [[sodium]] and [[iron]]); elements along the staircase are metalloids (like [[silicon]]); and Group 18 holds the inert [[noble gas]] family (Helium, Neon, Argon). Practice with the linked Flashcard deck and Quick Check test!' }
      ]
    },
    {
      id: 'c_math', title: 'Practical Algebra & Everyday Formulas', subject: 'Math',
      desc: 'Master linear equations, ratios (a/b = c/d), percentages, and compound interest using Formula Studio.',
      lessons: [
        { id: 'l3', title: '1. Ratios & Proportions', done: false, deckId: '', testId: 't_gen', body: 'A proportion states that two ratios are equal: a / b = c / d. Try opening Math -> Formula Studio and dragging the sliders on Proportion (a/b = c/d) to see how cross-multiplication keeps both sides balanced.' },
        { id: 'l4', title: '2. Compound Growth & Percentages', done: false, deckId: '', testId: 't_gen', body: 'Compound interest grows exponentially via A = P(1 + r/n)^(nt). Test different rates and years in Math -> Formulas -> Compound Interest or use the Rule of 72 (72 / rate%) to estimate doubling time.' }
      ]
    }
  ];

  const LSTATE = {
    mode: 'courses', // 'courses' | 'cards' | 'tests'
    decks: loadLS('lc.learn.decks', DEFAULT_DECKS),
    tests: loadLS('lc.learn.tests', DEFAULT_TESTS),
    courses: loadLS('lc.learn.courses', DEFAULT_COURSES),
    selDeck: null,
    selTest: null,
    selCourse: null,
    selLesson: null,
    testSub: 'edit',  // 'edit' | 'take' | 'key'
    cardSub: 'edit',  // 'edit' | 'study'
    studyIdx: 0,
    studyFlip: false
  };

  // ---------------------------------------------------------------- Standalone HTML Publishers (Test + Scoring Key)
  function buildPublishedTestHtml(test, includeKey) {
    const qHtml = test.questions.map((q, i) => {
      const pts = `(${q.points || 1} pt${(q.points || 1) === 1 ? '' : 's'})`;
      let body = '';
      if (q.type === 'mc' || q.type === 'tf') {
        body = (q.choices || []).map((c, j) => `<label style="display:block;margin:4px 0"><input type="radio" name="q${i}" value="${esc(c)}"> ${String.fromCharCode(65 + j)}. ${esc(c)}</label>`).join('');
      } else {
        body = `<input type="text" name="q${i}" style="width:100%;max-width:420px;padding:6px;border:1px solid #999;border-radius:4px" placeholder="Type your answer…">`;
      }
      const keyBlock = includeKey ? `<div style="margin-top:6px;padding:6px 10px;background:#fff3bf;border-left:3px solid #b78700"><b>Answer:</b> ${esc(q.answer)}${q.explain ? `<br><i>${esc(q.explain)}</i>` : ''}</div>` : '';
      return `<div style="margin:14px 0;padding:12px;border:1px solid #ddd;border-radius:8px"><p><b>${i + 1}. ${esc(q.prompt)}</b> <span style="color:#666">${pts}</span></p>${body}${keyBlock}</div>`;
    }).join('\n');
    const title = includeKey ? `${test.title} — SCORING KEY (${test.keyCode || ''})` : test.title;
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title></head><body style="font:15px/1.5 Segoe UI,system-ui,sans-serif;max-width:780px;margin:24px auto;padding:0 16px;color:#222"><h1>${esc(title)}</h1><p style="color:#555">Subject: ${esc(test.subject || 'General')} · Key ID: ${esc(test.keyCode || 'N/A')} · Questions: ${test.questions.length}</p>${includeKey ? '' : '<p>Name: ______________________________ &nbsp;&nbsp; Date: ______________</p>'}${qHtml}</body></html>`;
  }

  // ---------------------------------------------------------------- Main Renderer
  function renderLearn(host, ctx, mode) {
    if (mode) LSTATE.mode = mode;
    const { h } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page basic-page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Learning, Flashcards & Test Studio' }),
        h('p', { class: 'sub', text: 'Build courses, create or auto-pull flashcards from LibraryCraft’s datasets, and author, publish, and score tests.' })
      )
    );
    const bar = h('div', { class: 'seg-inline' });
    [['courses', '📚 Courses'], ['cards', '🃏 Flashcard Studio'], ['tests', '📝 Test Builder & Scorer']].forEach(([k, lbl]) => {
      bar.append(h('button', { type: 'button', class: LSTATE.mode === k ? 'on' : '', text: lbl, onclick: () => { LSTATE.mode = k; renderLearn(host, ctx); if (ctx.syncRibbon) ctx.syncRibbon(); } }));
    });
    const body = h('div');
    page.append(bar, body);
    host.append(page);

    if (LSTATE.mode === 'courses') renderCourses(body, host, ctx);
    else if (LSTATE.mode === 'cards') renderFlashcards(body, host, ctx);
    else renderTests(body, host, ctx);
  }

  // ---------------------------------------------------------------- 1. COURSES BUILDER
  function renderCourses(body, host, ctx) {
    const { h, lookup, toast, download } = ctx;
    if (!LSTATE.courses.length) LSTATE.courses = DEFAULT_COURSES.slice();
    const cur = LSTATE.courses.find(c => c.id === LSTATE.selCourse) || LSTATE.courses[0];
    LSTATE.selCourse = cur.id;
    const lesson = cur.lessons.find(l => l.id === LSTATE.selLesson) || cur.lessons[0] || null;
    if (lesson) LSTATE.selLesson = lesson.id;

    const persist = () => saveLS('lc.learn.courses', LSTATE.courses);

    const fileIn = h('input', {
      type: 'file', accept: '.json', hidden: true,
      onchange: async () => {
        try {
          const obj = JSON.parse(await fileIn.files[0].text());
          if (obj && obj.title && Array.isArray(obj.lessons)) {
            obj.id = 'c' + Date.now();
            LSTATE.courses.unshift(obj);
            LSTATE.selCourse = obj.id;
            persist(); toast('Opened course "' + obj.title + '"'); renderLearn(host, ctx);
          } else toast('Not a valid course JSON file');
        } catch (e) { toast('Could not read course file'); }
      }
    });

    const cSel = h('select', { onchange: () => { LSTATE.selCourse = cSel.value; LSTATE.selLesson = null; renderLearn(host, ctx); } },
      LSTATE.courses.map(c => h('option', { value: c.id, selected: c.id === cur.id, text: `${c.title} (${c.subject})` }))
    );

    const doneCount = cur.lessons.filter(l => l.done).length;
    const pct = cur.lessons.length ? Math.round((doneCount / cur.lessons.length) * 100) : 0;

    const topBar = h('div', { class: 'math-row' },
      cSel,
      h('button', { type: 'button', class: 'btn pri sm', text: '+ New Course', onclick: () => {
        const nc = { id: 'c' + Date.now(), title: 'New Course', subject: 'General', desc: 'Course description…', lessons: [{ id: 'l' + Date.now(), title: '1. First Lesson', done: false, deckId: '', testId: '', body: 'Write lesson notes here. Wrap any word in [[brackets]] to link to the dictionary.' }] };
        LSTATE.courses.unshift(nc); LSTATE.selCourse = nc.id; LSTATE.selLesson = nc.lessons[0].id; persist(); renderLearn(host, ctx);
      } }),
      h('button', { type: 'button', class: 'btn sm', text: '📂 Open .json', onclick: () => fileIn.click() }),
      h('button', { type: 'button', class: 'btn sm', text: '⬇ Save .json', onclick: () => download(cur.title.replace(/[^\w-]+/g, '_') + '.course.json', JSON.stringify(cur, null, 2), 'application/json') }),
      fileIn
    );

    const progBar = h('div', { class: 'mf-balance ' + (pct === 100 ? 'ok' : 'off'), style: 'margin:8px 0' },
      h('strong', { text: `${cur.title} — Progress: ${doneCount} / ${cur.lessons.length} lessons (${pct}%)` }),
      h('span', { class: 'dim', text: cur.desc })
    );

    const split = h('div', { class: 'notes-split' });
    const leftCol = h('div', { class: 'notes-list' });
    cur.lessons.forEach(l => {
      leftCol.append(h('button', {
        type: 'button', class: 'note-item' + (lesson && l.id === lesson.id ? ' on' : ''),
        onclick: () => { LSTATE.selLesson = l.id; renderLearn(host, ctx); }
      }, h('strong', { text: (l.done ? '✔ ' : '○ ') + l.title })));
    });
    leftCol.append(h('button', {
      type: 'button', class: 'btn sm', text: '+ Add Lesson',
      onclick: () => {
        const nl = { id: 'l' + Date.now(), title: `${cur.lessons.length + 1}. New Lesson`, done: false, deckId: '', testId: '', body: '' };
        cur.lessons.push(nl); LSTATE.selLesson = nl.id; persist(); renderLearn(host, ctx);
      }
    }));

    const rightCol = h('div', { class: 'notes-edit' });
    if (lesson) {
      const cTitle = h('input', { type: 'text', class: 'math-in', value: cur.title, placeholder: 'Course title', oninput: () => { cur.title = cTitle.value; persist(); } });
      const lTitle = h('input', { type: 'text', class: 'math-in', value: lesson.title, placeholder: 'Lesson title', oninput: () => { lesson.title = lTitle.value; persist(); } });
      const lBody = h('textarea', { class: 'math-ta', rows: 6, placeholder: 'Lesson content… use [[word]] to link dictionary entries.' });
      lBody.value = lesson.body || '';

      const dSel = h('select', { onchange: () => { lesson.deckId = dSel.value; persist(); renderLearn(host, ctx); } },
        h('option', { value: '', text: 'Link flashcard deck (none)' }),
        LSTATE.decks.map(d => h('option', { value: d.id, selected: lesson.deckId === d.id, text: 'Deck: ' + d.name }))
      );
      const tSel = h('select', { onchange: () => { lesson.testId = tSel.value; persist(); renderLearn(host, ctx); } },
        h('option', { value: '', text: 'Link test/quiz (none)' }),
        LSTATE.tests.map(t => h('option', { value: t.id, selected: lesson.testId === t.id, text: 'Test: ' + t.title }))
      );

      const preview = h('div', { class: 'card' });
      const renderPrev = () => {
        const frag = document.createDocumentFragment();
        const re = /\[\[([^\]]+)\]\]/g;
        let last = 0, m;
        while ((m = re.exec(lBody.value))) {
          if (m.index > last) frag.append(lBody.value.slice(last, m.index));
          const w = m[1].trim();
          frag.append(h('a', { class: 'w', href: '#/w/' + encodeURIComponent(w), text: w, onclick: e => { e.preventDefault(); lookup(w); } }));
          last = m.index + m[0].length;
        }
        if (last < lBody.value.length) frag.append(lBody.value.slice(last));
        preview.replaceChildren(h('div', { class: 'dim', style: 'font-size:.8rem;margin-bottom:4px', text: 'Lesson Reading View:' }), h('div', { style: 'white-space:pre-wrap;line-height:1.55' }, frag));
      };
      lBody.addEventListener('input', () => { lesson.body = lBody.value; persist(); renderPrev(); });
      renderPrev();

      const actRow = h('div', { class: 'math-row' },
        h('button', { type: 'button', class: 'btn pri sm', text: lesson.done ? '✔ Completed (click to undo)' : 'Mark Lesson Complete', onclick: () => { lesson.done = !lesson.done; persist(); renderLearn(host, ctx); } }),
        lesson.deckId ? h('button', { type: 'button', class: 'btn sm', text: '🃏 Study Linked Flashcards', onclick: () => { LSTATE.selDeck = lesson.deckId; LSTATE.cardSub = 'study'; LSTATE.studyIdx = 0; LSTATE.studyFlip = false; LSTATE.mode = 'cards'; renderLearn(host, ctx); } }) : null,
        lesson.testId ? h('button', { type: 'button', class: 'btn sm', text: '📝 Take Linked Test', onclick: () => { LSTATE.selTest = lesson.testId; LSTATE.testSub = 'take'; LSTATE.mode = 'tests'; renderLearn(host, ctx); } }) : null
      );
      rightCol.append(
        h('div', { class: 'math-row' }, h('span', { class: 'dim', text: 'Course:' }), cTitle),
        h('div', { class: 'math-row' }, h('span', { class: 'dim', text: 'Lesson:' }), lTitle),
        preview, lBody,
        h('div', { class: 'math-row' }, dSel, tSel),
        actRow
      );
    }
    split.append(leftCol, rightCol);
    body.append(topBar, progBar, split);
  }

  // ---------------------------------------------------------------- 2. UNIVERSAL FLASHCARD STUDIO
  function renderFlashcards(body, host, ctx) {
    const { h, toast, download } = ctx;
    if (!LSTATE.decks.length) LSTATE.decks = DEFAULT_DECKS.slice();
    const deck = LSTATE.decks.find(d => d.id === LSTATE.selDeck) || LSTATE.decks[0];
    LSTATE.selDeck = deck.id;
    const persist = () => saveLS('lc.learn.decks', LSTATE.decks);

    const fileIn = h('input', {
      type: 'file', accept: '.json', hidden: true,
      onchange: async () => {
        try {
          const obj = JSON.parse(await fileIn.files[0].text());
          if (obj && obj.name && Array.isArray(obj.cards)) {
            obj.id = 'd' + Date.now(); LSTATE.decks.unshift(obj); LSTATE.selDeck = obj.id;
            persist(); toast('Loaded deck "' + obj.name + '"'); renderLearn(host, ctx);
          } else toast('Not a valid deck JSON file');
        } catch (e) { toast('Could not read deck file'); }
      }
    });

    const dSel = h('select', { onchange: () => { LSTATE.selDeck = dSel.value; LSTATE.studyIdx = 0; LSTATE.studyFlip = false; renderLearn(host, ctx); } },
      LSTATE.decks.map(d => h('option', { value: d.id, selected: d.id === deck.id, text: `${d.name} (${d.cards.length} cards)` }))
    );

    const topBar = h('div', { class: 'math-row' },
      dSel,
      h('button', { type: 'button', class: 'btn sm' + (LSTATE.cardSub === 'edit' ? ' pri' : ''), text: '✎ Edit & Pull Data', onclick: () => { LSTATE.cardSub = 'edit'; renderLearn(host, ctx); } }),
      h('button', { type: 'button', class: 'btn sm' + (LSTATE.cardSub === 'study' ? ' pri' : ''), text: '▶ Study Deck', onclick: () => { LSTATE.cardSub = 'study'; LSTATE.studyIdx = 0; LSTATE.studyFlip = false; renderLearn(host, ctx); } }),
      h('button', { type: 'button', class: 'btn sm', text: '+ New Deck', onclick: () => {
        const nd = { id: 'd' + Date.now(), name: 'New Flashcard Deck', subject: 'Custom', cards: [] };
        LSTATE.decks.unshift(nd); LSTATE.selDeck = nd.id; LSTATE.cardSub = 'edit'; persist(); renderLearn(host, ctx);
      } }),
      h('button', { type: 'button', class: 'btn sm', text: '📂 Open', onclick: () => fileIn.click() }),
      h('button', { type: 'button', class: 'btn sm', text: '⬇ Save .json', onclick: () => download(deck.name.replace(/[^\w-]+/g, '_') + '.deck.json', JSON.stringify(deck, null, 2), 'application/json') }),
      fileIn
    );
    body.append(topBar);

    if (LSTATE.cardSub === 'study') {
      if (!deck.cards.length) { body.append(h('p', { class: 'empty', text: 'This deck has no cards yet. Switch to Edit & Pull Data to add cards.' })); return; }
      const c = deck.cards[LSTATE.studyIdx % deck.cards.length];
      const fc = h('div', { class: 'card flash-card' },
        h('div', { class: 'dim', text: `${deck.name} · Card ${(LSTATE.studyIdx % deck.cards.length) + 1} of ${deck.cards.length}` }),
        h('h2', { class: 'flash-word', text: c.front }),
        c.hint ? h('div', { class: 'dim', text: 'Hint: ' + c.hint }) : null
      );
      if (LSTATE.studyFlip) {
        fc.append(
          h('p', { class: 'flash-def', text: c.back }),
          h('div', { class: 'math-row', style: 'justify-content:center' },
            h('button', { type: 'button', class: 'btn pri', text: '✔ Next Card →', onclick: () => { LSTATE.studyIdx++; LSTATE.studyFlip = false; renderLearn(host, ctx); } }),
            h('button', { type: 'button', class: 'btn', text: '🔀 Shuffle', onclick: () => { deck.cards.sort(() => Math.random() - 0.5); LSTATE.studyIdx = 0; LSTATE.studyFlip = false; renderLearn(host, ctx); } })
          )
        );
      } else {
        fc.append(h('div', { class: 'math-row', style: 'justify-content:center;margin-top:12px' },
          h('button', { type: 'button', class: 'btn pri', text: 'Flip Card', onclick: () => { LSTATE.studyFlip = true; renderLearn(host, ctx); } })
        ));
      }
      body.append(fc);
      return;
    }

    // Edit & Pull from System Data
    const nameIn = h('input', { type: 'text', class: 'math-in', value: deck.name, placeholder: 'Deck name', oninput: () => { deck.name = nameIn.value; persist(); } });
    const srcSel = h('select', null, SYSTEM_SOURCES.map(([k, lbl]) => h('option', { value: k, text: lbl })));
    const cntIn = h('input', { type: 'number', value: '10', min: 1, max: 50, style: 'width:68px' });
    const pullCard = h('div', { class: 'card', style: 'margin:10px 0' },
      h('h3', { text: 'Auto-Pull Cards from LibraryCraft Data' }),
      h('div', { class: 'math-row' },
        srcSel, cntIn,
        h('button', { type: 'button', class: 'btn pri sm', text: '⚡ Pull into Deck', onclick: async () => {
          const pulled = await pullCardsFromSystem(srcSel.value, Number(cntIn.value) || 10);
          if (!pulled.length) { toast('No items found in that source'); return; }
          deck.cards.push(...pulled);
          persist(); toast(`Added ${pulled.length} cards to "${deck.name}"`); renderLearn(host, ctx);
        } })
      )
    );

    const fIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Front (term, question, symbol)…' });
    const bIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Back (definition, answer, formula)…' });
    const hIn = h('input', { type: 'text', class: 'math-vars', placeholder: 'Optional hint' });
    const addForm = h('form', {
      class: 'card', style: 'margin-bottom:10px',
      onsubmit: e => {
        e.preventDefault();
        if (!fIn.value.trim() || !bIn.value.trim()) return;
        deck.cards.unshift({ front: fIn.value.trim(), back: bIn.value.trim(), hint: hIn.value.trim() });
        persist(); renderLearn(host, ctx);
      }
    }, h('h3', { text: 'Add Custom Card' }), h('div', { class: 'math-row' }, fIn, bIn, hIn, h('button', { type: 'submit', class: 'btn pri sm', text: '+ Add' })));

    const tbl = h('table', { class: 'sweep-tbl' }, h('tr', null, h('th', { text: 'Front' }), h('th', { text: 'Back' }), h('th', { text: '' })));
    deck.cards.forEach((c, idx) => {
      tbl.append(h('tr', null,
        h('td', { style: 'font-weight:600;font-family:inherit', text: c.front }),
        h('td', { style: 'font-family:inherit', text: c.back }),
        h('td', null, h('button', { type: 'button', class: 'btn sm', text: '✕', onclick: () => { deck.cards.splice(idx, 1); persist(); renderLearn(host, ctx); } }))
      ));
    });

    body.append(h('div', { class: 'math-row' }, h('span', { class: 'dim', text: 'Deck Name:' }), nameIn), pullCard, addForm, h('div', { class: 'card' }, tbl));
  }

  // ---------------------------------------------------------------- 3. TEST BUILDER, RUNNER & SCORING KEY
  function renderTests(body, host, ctx) {
    const { h, toast, download } = ctx;
    if (!LSTATE.tests.length) LSTATE.tests = DEFAULT_TESTS.slice();
    const test = LSTATE.tests.find(t => t.id === LSTATE.selTest) || LSTATE.tests[0];
    LSTATE.selTest = test.id;
    const persist = () => saveLS('lc.learn.tests', LSTATE.tests);

    const fileIn = h('input', {
      type: 'file', accept: '.json', hidden: true,
      onchange: async () => {
        try {
          const obj = JSON.parse(await fileIn.files[0].text());
          if (obj && obj.title && Array.isArray(obj.questions)) {
            obj.id = 't' + Date.now(); LSTATE.tests.unshift(obj); LSTATE.selTest = obj.id;
            persist(); toast('Opened test "' + obj.title + '"'); renderLearn(host, ctx);
          } else toast('Not a valid test JSON file');
        } catch (e) { toast('Could not read test file'); }
      }
    });

    const tSel = h('select', { onchange: () => { LSTATE.selTest = tSel.value; renderLearn(host, ctx); } },
      LSTATE.tests.map(t => h('option', { value: t.id, selected: t.id === test.id, text: `${t.title} (${t.questions.length} Qs)` }))
    );

    const topBar = h('div', { class: 'math-row' },
      tSel,
      h('button', { type: 'button', class: 'btn sm' + (LSTATE.testSub === 'edit' ? ' pri' : ''), text: '✎ Edit Test', onclick: () => { LSTATE.testSub = 'edit'; renderLearn(host, ctx); } }),
      h('button', { type: 'button', class: 'btn sm' + (LSTATE.testSub === 'take' ? ' pri' : ''), text: '▶ Take & Auto-Score', onclick: () => { LSTATE.testSub = 'take'; renderLearn(host, ctx); } }),
      h('button', { type: 'button', class: 'btn sm' + (LSTATE.testSub === 'key' ? ' pri' : ''), text: '🔑 Scoring Key & Publish', onclick: () => { LSTATE.testSub = 'key'; renderLearn(host, ctx); } }),
      h('button', { type: 'button', class: 'btn sm', text: '+ New Test', onclick: () => {
        const nt = { id: 't' + Date.now(), title: 'New Test', subject: 'General', author: 'LibraryCraft', keyCode: 'KEY-' + Math.floor(100 + Math.random() * 900), questions: [] };
        LSTATE.tests.unshift(nt); LSTATE.selTest = nt.id; LSTATE.testSub = 'edit'; persist(); renderLearn(host, ctx);
      } }),
      h('button', { type: 'button', class: 'btn sm', text: '📂 Open .json', onclick: () => fileIn.click() }),
      h('button', { type: 'button', class: 'btn sm', text: '⬇ Save .json', onclick: () => download(test.title.replace(/[^\w-]+/g, '_') + '.test.json', JSON.stringify(test, null, 2), 'application/json') }),
      fileIn
    );
    body.append(topBar);

    if (LSTATE.testSub === 'take') {
      if (!test.questions.length) { body.append(h('p', { class: 'empty', text: 'Add questions in Edit Test first.' })); return; }
      const answers = {};
      const resBox = h('div');
      const form = h('form', {
        onsubmit: e => {
          e.preventDefault();
          let earned = 0, possible = 0;
          const rows = [];
          test.questions.forEach((q, i) => {
            const pts = Number(q.points) || 1;
            possible += pts;
            const given = String(answers[i] ?? '').trim();
            const ok = given.toLowerCase() === String(q.answer ?? '').trim().toLowerCase();
            if (ok) earned += pts;
            rows.push(h('div', { class: 'card cf-card' },
              h('strong', { text: `${ok ? '✔' : '✘'} Q${i + 1}: ${q.prompt}` }),
              h('p', { text: `Your answer: ${given || '(blank)'}  ·  Correct answer: ${q.answer}${q.explain ? '  — ' + q.explain : ''}` })
            ));
          });
          const pct = possible ? Math.round((earned / possible) * 100) : 0;
          const grade = pct >= 90 ? 'A' : pct >= 80 ? 'B' : pct >= 70 ? 'C' : pct >= 60 ? 'D' : 'F';
          resBox.replaceChildren(
            h('div', { class: 'mf-balance ' + (pct >= 70 ? 'ok' : 'off'), style: 'margin:10px 0' },
              h('strong', { text: `Score: ${earned} / ${possible} (${pct}% · Grade ${grade})` }),
              h('span', { class: 'dim', text: `Scored against Key ID: ${test.keyCode || 'N/A'}` })
            ),
            ...rows
          );
        }
      });
      test.questions.forEach((q, i) => {
        const card = h('div', { class: 'card', style: 'margin:8px 0' }, h('strong', { text: `${i + 1}. ${q.prompt} (${q.points || 1} pt)` }));
        if (q.type === 'mc' || q.type === 'tf') {
          (q.choices || []).forEach(ch => {
            const r = h('input', { type: 'radio', name: 'tq_' + i, value: ch, onchange: () => { answers[i] = ch; } });
            card.append(h('label', { style: 'display:block;margin:4px 0;cursor:pointer' }, r, ' ' + ch));
          });
        } else {
          const inp = h('input', { type: 'text', class: 'math-in', style: 'margin-top:6px', placeholder: 'Type answer…', oninput: () => { answers[i] = inp.value; } });
          card.append(inp);
        }
        form.append(card);
      });
      form.append(h('button', { type: 'submit', class: 'btn pri', text: '✔ Submit & Score Test' }));
      body.append(form, resBox);
      return;
    }

    if (LSTATE.testSub === 'key') {
      const totalPts = test.questions.reduce((s, q) => s + (Number(q.points) || 1), 0);
      const keyJson = { testTitle: test.title, keyCode: test.keyCode, totalPoints: totalPts, answers: test.questions.map((q, i) => ({ num: i + 1, answer: q.answer, points: q.points || 1, explain: q.explain || '' })) };
      const pubCard = h('div', { class: 'card', style: 'margin:10px 0' },
        h('h3', { text: `Publish Test & Scoring Key (${test.keyCode || 'No Key ID'})` }),
        h('p', { class: 'dim', text: 'Publish a clean Student Test HTML (answers hidden) and a separate Answer / Scoring Key HTML or JSON for grading.' }),
        h('div', { class: 'math-row' },
          h('button', { type: 'button', class: 'btn pri', text: '⬇ Publish Student Test (.html)', onclick: () => download(test.title.replace(/[^\w-]+/g, '_') + '-student.html', buildPublishedTestHtml(test, false), 'text/html') }),
          h('button', { type: 'button', class: 'btn', text: '🔑 Download Scoring Key (.html)', onclick: () => download(test.title.replace(/[^\w-]+/g, '_') + '-key.html', buildPublishedTestHtml(test, true), 'text/html') }),
          h('button', { type: 'button', class: 'btn sm', text: '🔑 Scoring Key (.json)', onclick: () => download(test.title.replace(/[^\w-]+/g, '_') + '-key.json', JSON.stringify(keyJson, null, 2), 'application/json') })
        )
      );
      const tbl = h('table', { class: 'sweep-tbl' }, h('tr', null, h('th', { text: '#' }), h('th', { text: 'Question' }), h('th', { text: 'Correct Answer' }), h('th', { text: 'Pts' })));
      test.questions.forEach((q, i) => tbl.append(h('tr', null, h('td', { text: String(i + 1) }), h('td', { style: 'font-family:inherit', text: q.prompt }), h('td', { style: 'font-weight:700', text: q.answer }), h('td', { text: String(q.points || 1) }))));
      body.append(pubCard, h('div', { class: 'card' }, h('h3', { text: `Answer Key (${totalPts} total points)` }), tbl));
      return;
    }

    // Edit Test + Auto-Generate from System Data
    const tTitle = h('input', { type: 'text', class: 'math-in', value: test.title, placeholder: 'Test title', oninput: () => { test.title = tTitle.value; persist(); } });
    const tKey = h('input', { type: 'text', value: test.keyCode || '', style: 'width:130px', placeholder: 'Key ID', oninput: () => { test.keyCode = tKey.value; persist(); } });

    const srcSel = h('select', null, SYSTEM_SOURCES.map(([k, lbl]) => h('option', { value: k, text: lbl })));
    const cntIn = h('input', { type: 'number', value: '5', min: 1, max: 30, style: 'width:68px' });
    const genCard = h('div', { class: 'card', style: 'margin:10px 0' },
      h('h3', { text: 'Auto-Generate Multiple-Choice Questions from LibraryCraft Data' }),
      h('div', { class: 'math-row' },
        srcSel, cntIn,
        h('button', { type: 'button', class: 'btn pri sm', text: '⚡ Generate Questions', onclick: async () => {
          const qs = await generateQuestionsFromSystem(srcSel.value, Number(cntIn.value) || 5);
          if (!qs.length) { toast('Not enough items in that source'); return; }
          test.questions.push(...qs); persist(); toast(`Generated ${qs.length} questions`); renderLearn(host, ctx);
        } })
      )
    );

    const qType = h('select', null, [['mc', 'Multiple Choice'], ['tf', 'True / False'], ['short', 'Short Answer']].map(([v, t]) => h('option', { value: v, text: t })));
    const qPrompt = h('input', { type: 'text', class: 'math-in', placeholder: 'Question prompt…' });
    const qChoices = h('input', { type: 'text', class: 'math-in', placeholder: 'Choices separated by | (for MC, e.g. Gold | Silver | Iron | Copper)' });
    const qAns = h('input', { type: 'text', class: 'math-vars', placeholder: 'Correct answer (exact match)' });
    const qPts = h('input', { type: 'number', value: '1', min: 1, style: 'width:64px' });
    const addQ = h('form', {
      class: 'card', style: 'margin-bottom:10px',
      onsubmit: e => {
        e.preventDefault();
        if (!qPrompt.value.trim() || !qAns.value.trim()) return;
        const tp = qType.value;
        const ch = tp === 'tf' ? ['True', 'False'] : tp === 'mc' ? qChoices.value.split('|').map(x => x.trim()).filter(Boolean) : [];
        test.questions.push({ id: 'q' + Date.now(), type: tp, prompt: qPrompt.value.trim(), choices: ch, answer: qAns.value.trim(), points: Number(qPts.value) || 1, explain: '' });
        persist(); renderLearn(host, ctx);
      }
    },
      h('h3', { text: 'Add Question' }),
      h('div', { class: 'math-row' }, qType, qPrompt, qPts),
      h('div', { class: 'math-row' }, qChoices, qAns, h('button', { type: 'submit', class: 'btn pri sm', text: '+ Add Question' }))
    );

    const qList = h('div', { class: 'ref-list' });
    test.questions.forEach((q, idx) => {
      qList.append(h('div', { class: 'card cf-card' },
        h('div', { class: 'f-head' },
          h('strong', { text: `Q${idx + 1}. ${q.prompt}` }),
          h('span', { class: 'pill', text: `${q.type.toUpperCase()} · ${q.points || 1} pt` }),
          h('button', { type: 'button', class: 'btn sm', style: 'margin-left:auto', text: '✕', onclick: () => { test.questions.splice(idx, 1); persist(); renderLearn(host, ctx); } })
        ),
        h('p', { class: 'dim', text: `Answer: ${q.answer}${q.choices && q.choices.length ? '  ·  Choices: ' + q.choices.join(' | ') : ''}` })
      ));
    });

    body.append(h('div', { class: 'math-row' }, h('span', { class: 'dim', text: 'Test Title:' }), tTitle, h('span', { class: 'dim', text: 'Key ID:' }), tKey), genCard, addQ, qList);
  }

  LC.learn = { state: LSTATE, render: renderLearn, pullCardsFromSystem, generateQuestionsFromSystem };
})();
