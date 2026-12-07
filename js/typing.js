/* LibraryCraft Typing Practice & Speed Test Studio:
 * - Modes: Oxford 3000 Common Words, Quotes & Literature, Code & Symbols, Home Row & Finger Drills, Custom Text
 * - Live WPM, Accuracy %, Timer (untimed or 30s/60s test), character-by-character highlighting
 * - Toggleable Visual On-Screen Keyboard highlighting the next key
 * - Problem-key diagnostics + Personal Best & Run History stored in localStorage
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  const DRILLS = [
    'asdf jkl; asdf jkl; dad sad lad fall flask ask all glad half dash shall',
    'qwer uiop qwer uiop power quite write quiet equip upper outer wire pure',
    'zxcv nm,. zxcv nm,. zoom cave move name come main zone exam voice moon',
    'the quick brown fox jumps over the lazy dog 12345 67890 pack my box with five dozen liquor jugs'
  ];
  const CODE_SNIPPETS = [
    'FOR I = 1 TO 10: PRINT I * I: NEXT I',
    'function sum(a, b) { return (a + b) / 2; }',
    'theorem two_plus_two : 2 + 2 = 4 := by rfl',
    'total = (price * qty) * (1 + tax_pct / 100);',
    'SELECT word, def FROM oxford WHERE word LIKE "lib%" LIMIT 20;'
  ];
  const FALLBACK_WORDS = 'time year people way day man thing woman life child world school state family student group country problem hand part place case week company system program question work number night point home water room mother area money story fact month lot right study book eye job word business issue side kind head house service friend father power hour game line end member law car city community name president team minute idea kid body information back parent face others level office door health person art war history party result change morning reason research girl guy moment air teacher force education'.split(' ');

  const KB_ROWS = [
    ['1','2','3','4','5','6','7','8','9','0','-','='],
    ['q','w','e','r','t','y','u','i','o','p','[',']'],
    ['a','s','d','f','g','h','j','k','l',';',"'"],
    ['z','x','c','v','b','n','m',',','.','/'],
    [' ']
  ];

  function loadHist() { try { return JSON.parse(localStorage.getItem('lc.typing.hist') || '[]'); } catch (e) { return []; } }
  function saveHist(h) { try { localStorage.setItem('lc.typing.hist', JSON.stringify(h.slice(0, 30))); } catch (e) {} }

  const TS = {
    mode: 'words',    // 'words' | 'quotes' | 'code' | 'drills' | 'custom'
    wordCount: 30,
    limitSec: 0,      // 0 = untimed, 30, 60
    showKb: true,
    customText: 'LibraryCraft is an offline reference library with dictionary, math, science, and programming tools.',
    target: '',
    typed: '',
    startedAt: 0,
    finished: false,
    timerId: 0,
    missed: {},
    hist: loadHist()
  };

  function buildTarget() {
    if (TS.mode === 'custom') return (TS.customText || '').replace(/\s+/g, ' ').trim() || DRILLS[3];
    if (TS.mode === 'drills') return DRILLS[Math.floor(Math.random() * DRILLS.length)];
    if (TS.mode === 'code') return CODE_SNIPPETS[Math.floor(Math.random() * CODE_SNIPPETS.length)];
    if (TS.mode === 'quotes' && LC.desk && LC.desk.IDIOMS_QUOTES) {
      const qs = LC.desk.IDIOMS_QUOTES.filter(x => x.kind === 'Quotation' || x.kind === 'Proverb');
      if (qs.length) {
        const pick = qs[Math.floor(Math.random() * qs.length)];
        return pick.text.replace(/[“”]/g, '"').replace(/’/g, "'");
      }
    }
    // Common words (Oxford 3000 or fallback)
    let pool = FALLBACK_WORDS;
    if (LC.listSet) {
      const s = LC.listSet('ox3');
      if (s && s.size > 100) pool = Array.from(s).filter(w => /^[a-z]{3,10}$/.test(w));
    }
    const out = [];
    for (let i = 0; i < TS.wordCount; i++) out.push(pool[Math.floor(Math.random() * pool.length)]);
    return out.join(' ');
  }

  function renderTyping(host, ctx) {
    const { h } = ctx;
    clearInterval(TS.timerId);
    host.replaceChildren();
    if (!TS.target) TS.target = buildTarget();

    const page = h('div', { class: 'page basic-page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Typing Practice & Speed Test' }),
        h('p', { class: 'sub', text: 'Build typing speed and accuracy with Oxford 3000 words, quotes, code snippets, or home-row drills.' })
      )
    );

    // Mode & options bar
    const mSel = h('select', {
      'aria-label': 'Typing practice mode',
      onchange: () => { TS.mode = mSel.value; resetRun(true); }
    }, [
      ['words', '📖 Common Words (Oxford 3000)'],
      ['quotes', '❝ Quotes & Proverbs'],
      ['code', '💻 Code & Symbols'],
      ['drills', '⌨ Home Row & Finger Drills'],
      ['custom', '✎ Custom Text']
    ].map(([v, t]) => h('option', { value: v, selected: TS.mode === v, text: t })));

    const tSel = h('select', {
      'aria-label': 'Time limit',
      onchange: () => { TS.limitSec = Number(tSel.value); resetRun(false); }
    }, [['0', 'Untimed'], ['30', '30 sec test'], ['60', '60 sec test']].map(([v, t]) => h('option', { value: v, selected: String(TS.limitSec) === v, text: t })));

    const kbChk = h('input', { type: 'checkbox', checked: TS.showKb, onchange: () => { TS.showKb = kbChk.checked; kbBox.hidden = !TS.showKb; } });

    const topBar = h('div', { class: 'math-row' },
      mSel, tSel,
      h('button', { type: 'button', class: 'btn pri sm', text: '↻ New Text', onclick: () => resetRun(true) }),
      h('button', { type: 'button', class: 'btn sm', text: 'Restart', onclick: () => resetRun(false) }),
      h('label', { class: 'chk' }, kbChk, ' Visual Keyboard')
    );

    const customWrap = h('div', { hidden: TS.mode !== 'custom', style: 'margin:6px 0' });
    const customTa = h('textarea', { class: 'math-ta', rows: 2, placeholder: 'Paste your own practice text here…' });
    customTa.value = TS.customText;
    customTa.addEventListener('input', () => { TS.customText = customTa.value; resetRun(true); });
    customWrap.append(customTa);

    // Live Stats Bar
    const stWpm = h('b', { text: '0' });
    const stAcc = h('b', { text: '100%' });
    const stTime = h('b', { text: TS.limitSec ? TS.limitSec + 's' : '0s' });
    const stBest = h('b', { text: (TS.hist.length ? Math.max(...TS.hist.map(x => x.wpm)) : 0) + ' WPM' });
    const statsGrid = h('div', { class: 'stat-grid' },
      h('div', { class: 'card stat' }, stWpm, h('span', { text: 'WPM' })),
      h('div', { class: 'card stat' }, stAcc, h('span', { text: 'Accuracy' })),
      h('div', { class: 'card stat' }, stTime, h('span', { text: TS.limitSec ? 'Time Left' : 'Elapsed' })),
      h('div', { class: 'card stat' }, stBest, h('span', { text: 'Personal Best' }))
    );

    // Character display + input box
    const display = h('div', { class: 'card typ-box', tabindex: '0', onclick: () => inp.focus() });
    const inp = h('input', {
      type: 'text', class: 'math-in typ-in', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false',
      placeholder: 'Click here and start typing the text above…', 'aria-label': 'Typing input'
    });
    const resBox = h('div');

    // Visual Keyboard
    const kbBox = h('div', { class: 'card typ-kb', hidden: !TS.showKb });
    const keyEls = new Map();
    KB_ROWS.forEach(row => {
      const rEl = h('div', { class: 'kb-row' });
      row.forEach(k => {
        const el = h('span', { class: 'kb-key' + (k === ' ' ? ' kb-space' : ''), text: k === ' ' ? 'SPACE' : k.toUpperCase() });
        keyEls.set(k, el);
        rEl.append(el);
      });
      kbBox.append(rEl);
    });

    const histBox = h('div', { class: 'card', style: 'margin-top:10px' });

    function computeStats() {
      const elapsedSec = TS.startedAt ? Math.max(0.5, (Date.now() - TS.startedAt) / 1000) : 0;
      let correct = 0;
      for (let i = 0; i < TS.typed.length; i++) {
        if (TS.typed[i] === TS.target[i]) correct++;
      }
      const acc = TS.typed.length ? Math.round((correct / TS.typed.length) * 100) : 100;
      const wpm = elapsedSec > 0 ? Math.round((correct / 5) / (elapsedSec / 60)) : 0;
      return { wpm, acc, correct, errors: TS.typed.length - correct, elapsedSec };
    }

    function drawDisplay() {
      display.replaceChildren();
      const t = TS.target, u = TS.typed;
      for (let i = 0; i < t.length; i++) {
        let cls = 'tc';
        if (i < u.length) cls += u[i] === t[i] ? ' ok' : ' bad';
        else if (i === u.length) cls += ' cur';
        display.append(h('span', { class: cls, text: t[i] }));
      }
      // Highlight next key on visual keyboard
      keyEls.forEach(el => el.classList.remove('next'));
      const nextCh = (t[u.length] || '').toLowerCase();
      if (keyEls.has(nextCh)) keyEls.get(nextCh).classList.add('next');

      const st = computeStats();
      stWpm.textContent = String(st.wpm);
      stAcc.textContent = st.acc + '%';
      if (TS.limitSec) {
        const rem = Math.max(0, Math.ceil(TS.limitSec - st.elapsedSec));
        stTime.textContent = rem + 's';
      } else {
        stTime.textContent = Math.floor(st.elapsedSec) + 's';
      }
    }

    function finishRun() {
      if (TS.finished) return;
      TS.finished = true;
      clearInterval(TS.timerId);
      inp.disabled = true;
      const st = computeStats();
      TS.hist.unshift({ wpm: st.wpm, acc: st.acc, mode: TS.mode, date: new Date().toLocaleTimeString() });
      saveHist(TS.hist);
      stBest.textContent = Math.max(...TS.hist.map(x => x.wpm)) + ' WPM';
      const topMiss = Object.entries(TS.missed).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, c]) => `"${k === ' ' ? 'SPACE' : k}" (×${c})`).join(', ');
      resBox.replaceChildren(
        h('div', { class: 'mf-balance ok', style: 'margin:10px 0' },
          h('strong', { text: `✔ Finished! ${st.wpm} WPM · ${st.acc}% Accuracy · ${st.errors} error(s) in ${st.elapsedSec.toFixed(1)}s` }),
          topMiss ? h('span', { class: 'dim', text: 'Most missed keys: ' + topMiss }) : h('span', { class: 'dim', text: 'Flawless keystrokes!' })
        )
      );
      drawHist();
    }

    function drawHist() {
      histBox.replaceChildren(h('h3', { text: 'Recent Typing Runs' }));
      if (!TS.hist.length) { histBox.append(h('p', { class: 'dim', text: 'Complete a run to track your WPM and accuracy history.' })); return; }
      const tbl = h('table', { class: 'sweep-tbl' }, h('tr', null, h('th', { text: 'Time' }), h('th', { text: 'Mode' }), h('th', { text: 'Speed' }), h('th', { text: 'Accuracy' })));
      TS.hist.slice(0, 8).forEach(r => tbl.append(h('tr', null, h('td', { text: r.date }), h('td', { text: r.mode }), h('td', { style: 'font-weight:700', text: r.wpm + ' WPM' }), h('td', { text: r.acc + '%' }))));
      histBox.append(tbl);
    }

    function resetRun(newText) {
      clearInterval(TS.timerId);
      if (newText) TS.target = buildTarget();
      TS.typed = ''; TS.startedAt = 0; TS.finished = false; TS.missed = {};
      inp.disabled = false; inp.value = '';
      customWrap.hidden = TS.mode !== 'custom';
      resBox.replaceChildren();
      drawDisplay();
      inp.focus();
    }

    inp.addEventListener('input', () => {
      if (TS.finished) return;
      if (!TS.startedAt && inp.value.length > 0) {
        TS.startedAt = Date.now();
        TS.timerId = setInterval(() => {
          if (!document.body.contains(display)) { clearInterval(TS.timerId); return; }
          const st = computeStats();
          stWpm.textContent = String(st.wpm);
          if (TS.limitSec) {
            const rem = Math.max(0, Math.ceil(TS.limitSec - st.elapsedSec));
            stTime.textContent = rem + 's';
            if (rem <= 0) finishRun();
          } else stTime.textContent = Math.floor(st.elapsedSec) + 's';
        }, 250);
      }
      const prevLen = TS.typed.length;
      TS.typed = inp.value;
      if (TS.typed.length > prevLen) {
        const idx = TS.typed.length - 1;
        if (TS.typed[idx] !== TS.target[idx] && TS.target[idx]) {
          const exp = TS.target[idx];
          TS.missed[exp] = (TS.missed[exp] || 0) + 1;
        }
      }
      drawDisplay();
      if (TS.typed.length >= TS.target.length) finishRun();
    });

    page.append(topBar, customWrap, statsGrid, display, h('div', { class: 'math-row' }, inp), resBox, kbBox, histBox);
    host.append(page);
    drawDisplay();
    drawHist();
  }

  LC.typing = { state: TS, render: renderTyping };
})();
