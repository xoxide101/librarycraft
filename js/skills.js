/* LibraryCraft Skills & Drills Studio:
 * 1. Math Tables & Multi-Method Arithmetic (Interactive 12x12 Times Table + Quick Drill + Side-by-Side US Standard, Russian Peasant, and Box/Area Model)
 * 2. Handwriting & Penmanship Canvas (Ruled guidelines, Print vs. Cursive ghost tracing, mouse/touch/stylus drawing, PNG & Print sheet)
 * 3. Perception & Hand-Eye Drills (5x5 Schulte Table, Hand-Eye Reaction Targets, Visual Memory Flash)
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  const SK = {
    tab: 'tables', // 'tables' | 'write' | 'percept'
    a: 47, b: 23,
    drillA: 7, drillB: 8, drillScore: 0, drillAsked: 0,
    // Handwriting
    style: 'print', // 'print' | 'cursive'
    traceText: 'Aa Bb Cc 123',
    penSize: 4,
    penColor: '#2a2000',
    // Schulte
    schulteBest: Number(localStorage.getItem('lc.skills.schulte') || '0')
  };

  // ---------------------------------------------------------------- Multi-Method Multiplication Helpers
  function usStandard(a, b) {
    a = Math.abs(Math.floor(a)); b = Math.abs(Math.floor(b));
    const bDigits = String(b).split('').reverse().map(Number);
    const lines = [];
    const prod = a * b;
    const width = Math.max(String(prod).length, String(a).length, String(b).length + 2) + 1;
    const pad = s => String(s).padStart(width, ' ');
    lines.push(pad(a));
    lines.push(pad('× ' + b));
    lines.push('─'.repeat(width));
    if (bDigits.length > 1) {
      bDigits.forEach((d, idx) => {
        const part = a * d;
        lines.push(pad(String(part) + '0'.repeat(idx)) + `   (${a} × ${d * Math.pow(10, idx)})`);
      });
      lines.push('─'.repeat(width));
    }
    lines.push(pad(prod));
    return lines.join('\n');
  }

  function russianPeasant(a, b) {
    let left = Math.abs(Math.floor(a)), right = Math.abs(Math.floor(b));
    const rows = [];
    let sum = 0;
    while (left >= 1) {
      const odd = (left % 2 === 1);
      if (odd) sum += right;
      rows.push(`${String(left).padStart(6, ' ')}  |  ${String(right).padStart(8, ' ')}   ${odd ? '✔ keep (odd)' : '✘ cross out (even)'}`);
      left = Math.floor(left / 2);
      right *= 2;
    }
    rows.push('─'.repeat(42));
    rows.push(`Sum of kept right values = ${sum}`);
    return rows.join('\n');
  }

  function boxAreaModel(a, b) {
    const splitPlace = n => {
      const s = String(Math.abs(Math.floor(n)));
      const parts = [];
      for (let i = 0; i < s.length; i++) {
        const d = Number(s[i]) * Math.pow(10, s.length - 1 - i);
        if (d > 0) parts.push(d);
      }
      return parts.length ? parts : [0];
    };
    const pa = splitPlace(a), pb = splitPlace(b);
    const terms = [];
    let total = 0;
    pa.forEach(x => pb.forEach(y => { terms.push(`${x}×${y} = ${x * y}`); total += x * y; }));
    return `Split: (${pa.join(' + ')}) × (${pb.join(' + ')})\nBoxes: ${terms.join('   |   ')}\nTotal: ${total}`;
  }

  // ---------------------------------------------------------------- Main Renderer
  function renderSkills(host, ctx, sub) {
    if (sub) SK.tab = sub;
    const { h } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page basic-page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Skills & Drills Studio' }),
        h('p', { class: 'sub', text: 'Practice multiplication tables (US, Russian Peasant & Box methods), Print & Cursive handwriting, and visual perception / hand-eye drills.' })
      )
    );
    const bar = h('div', { class: 'seg-inline' });
    [
      ['tables', '✖ Math Tables & US/Russian'],
      ['write', '✍ Handwriting (Print & Cursive)'],
      ['percept', '👁 Perception & Hand-Eye']
    ].forEach(([k, lbl]) => {
      bar.append(h('button', { type: 'button', class: SK.tab === k ? 'on' : '', text: lbl, onclick: () => { SK.tab = k; renderSkills(host, ctx); } }));
    });
    const body = h('div');
    page.append(bar, body);
    host.append(page);

    if (SK.tab === 'tables') renderTables(body, ctx);
    else if (SK.tab === 'write') renderHandwriting(body, ctx);
    else renderPerception(body, ctx);
  }

  // ---------------------------------------------------------------- 1. MATH TABLES & US/RUSSIAN METHODS
  function renderTables(body, ctx) {
    const { h } = ctx;

    // Multi-Method Side-by-Side Comparison
    const aIn = h('input', { type: 'number', value: String(SK.a), min: 1, max: 9999, style: 'width:90px' });
    const bIn = h('input', { type: 'number', value: String(SK.b), min: 1, max: 9999, style: 'width:90px' });
    const cmpGrid = h('div', { class: 'cmp-grid', style: 'grid-template-columns:repeat(3,minmax(0,1fr))' });

    function drawMethods() {
      SK.a = Math.max(1, Math.floor(Number(aIn.value) || 1));
      SK.b = Math.max(1, Math.floor(Number(bIn.value) || 1));
      cmpGrid.replaceChildren(
        h('div', { class: 'card' }, h('h3', { text: 'US Standard Algorithm' }), h('p', { class: 'dim', style: 'font-size:.82rem', text: 'Multiply by each place value and stack partial products.' }), h('pre', { class: 'st-m', text: usStandard(SK.a, SK.b) })),
        h('div', { class: 'card' }, h('h3', { text: 'Russian Peasant Method' }), h('p', { class: 'dim', style: 'font-size:.82rem', text: 'Halve left, double right, cross out even left rows, add the rest.' }), h('pre', { class: 'st-m', text: russianPeasant(SK.a, SK.b) })),
        h('div', { class: 'card' }, h('h3', { text: 'Box / Area Model' }), h('p', { class: 'dim', style: 'font-size:.82rem', text: 'Break into tens & ones, multiply each box, then sum.' }), h('pre', { class: 'st-m', text: boxAreaModel(SK.a, SK.b) }))
      );
    }
    aIn.addEventListener('input', drawMethods); bIn.addEventListener('input', drawMethods);
    drawMethods();

    // Quick Speed Drill
    const drillQ = h('strong', { style: 'font-size:1.3rem' });
    const drillAns = h('input', { type: 'number', style: 'width:100px', placeholder: 'Answer' });
    const drillMsg = h('span', { class: 'dim' });
    function nextDrill() {
      SK.drillA = 2 + Math.floor(Math.random() * 11);
      SK.drillB = 2 + Math.floor(Math.random() * 11);
      drillQ.textContent = `${SK.drillA} × ${SK.drillB} = `;
      drillAns.value = '';
    }
    const drillForm = h('form', {
      class: 'card', style: 'margin:12px 0',
      onsubmit: e => {
        e.preventDefault();
        const v = Number(drillAns.value);
        SK.drillAsked++;
        if (v === SK.drillA * SK.drillB) { SK.drillScore++; drillMsg.textContent = `✔ Correct! Score: ${SK.drillScore}/${SK.drillAsked}`; }
        else drillMsg.textContent = `✘ ${SK.drillA} × ${SK.drillB} = ${SK.drillA * SK.drillB} · Score: ${SK.drillScore}/${SK.drillAsked}`;
        nextDrill();
        drillAns.focus();
      }
    }, h('h3', { text: 'Times Table Speed Drill' }), h('div', { class: 'math-row' }, drillQ, drillAns, h('button', { type: 'submit', class: 'btn pri sm', text: 'Check' }), drillMsg));
    nextDrill();

    // Interactive 12x12 Multiplication Table
    const tCard = h('div', { class: 'card', style: 'overflow-x:auto' }, h('h3', { text: 'Interactive 12 × 12 Multiplication Table (click any cell to inspect)' }));
    const infoBar = h('p', { class: 'dim', text: 'Click any number in the grid.' });
    const tbl = h('table', { class: 'sweep-tbl' });
    const hdr = h('tr', null, h('th', { text: '×' }));
    for (let j = 1; j <= 12; j++) hdr.append(h('th', { text: String(j) }));
    tbl.append(hdr);
    for (let i = 1; i <= 12; i++) {
      const tr = h('tr', null, h('th', { text: String(i) }));
      for (let j = 1; j <= 12; j++) {
        tr.append(h('td', {
          style: 'cursor:pointer;text-align:center',
          text: String(i * j),
          onclick: () => { infoBar.textContent = `${i} × ${j} = ${i * j}   (and ${i * j} ÷ ${i} = ${j}, ${i * j} ÷ ${j} = ${i})`; aIn.value = String(i); bIn.value = String(j); drawMethods(); }
        }));
      }
      tbl.append(tr);
    }
    tCard.append(infoBar, tbl);

    body.append(
      h('div', { class: 'math-row' }, h('strong', { text: 'Compare Methods:' }), aIn, h('span', { text: '×' }), bIn),
      cmpGrid, drillForm, tCard
    );
  }

  // ---------------------------------------------------------------- 2. HANDWRITING & PENMANSHIP CANVAS
  function renderHandwriting(body, ctx) {
    const { h, toast } = ctx;
    const canvas = h('canvas', { width: 760, height: 240, style: 'width:100%;max-width:760px;height:auto;border:1px solid var(--line2);border-radius:10px;background:#fffdf6;cursor:crosshair;touch-action:none;display:block' });
    const g = canvas.getContext('2d');

    function drawPaper() {
      const W = canvas.width, H = canvas.height;
      g.fillStyle = '#fffdf6';
      g.fillRect(0, 0, W, H);
      // Ruled writing guidelines (ascender, dashed midline, baseline, descender)
      const top = 46, mid = 104, base = 162, desc = 205;
      g.lineWidth = 1.2;
      g.strokeStyle = '#90caf9';
      g.beginPath(); g.moveTo(20, top); g.lineTo(W - 20, top); g.stroke();
      g.beginPath(); g.moveTo(20, desc); g.lineTo(W - 20, desc); g.stroke();
      g.strokeStyle = '#ef9a9a';
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(20, base); g.lineTo(W - 20, base); g.stroke();
      g.strokeStyle = '#b0bec5';
      g.setLineDash([7, 6]);
      g.beginPath(); g.moveTo(20, mid); g.lineTo(W - 20, mid); g.stroke();
      g.setLineDash([]);

      // Ghost trace guide
      if (SK.traceText.trim()) {
        g.save();
        g.fillStyle = 'rgba(130, 115, 70, 0.22)';
        g.font = SK.style === 'cursive'
          ? 'italic 92px "Brush Script MT", "Segoe Script", "Comic Sans MS", cursive'
          : '400 84px "Segoe UI", Arial, sans-serif';
        g.fillText(SK.traceText, 36, base - 2);
        g.restore();
      }
    }

    let drawing = false, lx = 0, ly = 0;
    function getPt(e) {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) * (canvas.width / r.width), (e.clientY - r.top) * (canvas.height / r.height)];
    }
    canvas.addEventListener('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId);
      drawing = true;
      [lx, ly] = getPt(e);
    });
    canvas.addEventListener('pointermove', e => {
      if (!drawing) return;
      const [x, y] = getPt(e);
      g.strokeStyle = SK.penColor;
      g.lineWidth = SK.penSize;
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke();
      lx = x; ly = y;
    });
    canvas.addEventListener('pointerup', () => { drawing = false; });
    canvas.addEventListener('pointercancel', () => { drawing = false; });

    const txtIn = h('input', { type: 'text', class: 'math-in', value: SK.traceText, placeholder: 'Type letters or words to trace…', oninput: () => { SK.traceText = txtIn.value; drawPaper(); } });
    const stSel = h('select', { onchange: () => { SK.style = stSel.value; drawPaper(); } },
      [['print', 'Print (Non-Cursive)'], ['cursive', 'Cursive']].map(([v, t]) => h('option', { value: v, selected: SK.style === v, text: t }))
    );
    const szIn = h('input', { type: 'range', min: 2, max: 12, value: String(SK.penSize), oninput: () => { SK.penSize = Number(szIn.value); } });

    const chips = h('div', { class: 'math-pad' }, h('span', { class: 'dim', text: 'Practice sets: ' }));
    ['Aa Bb Cc', 'Dd Ee Ff', 'Gg Hh Ii', '0 1 2 3 4 5 6 7 8 9', 'The quick brown fox', 'LibraryCraft'].forEach(s => {
      chips.append(h('button', { type: 'button', class: 'chip', text: s, onclick: () => { SK.traceText = s; txtIn.value = s; drawPaper(); } }));
    });

    const bar = h('div', { class: 'math-row' },
      stSel, txtIn,
      h('span', { class: 'dim', text: 'Pen:' }), szIn,
      h('button', { type: 'button', class: 'btn sm', text: 'Clear', onclick: drawPaper }),
      h('button', { type: 'button', class: 'btn pri sm', text: '⬇ Save PNG', onclick: () => { const a = h('a', { href: canvas.toDataURL('image/png'), download: 'handwriting-practice.png' }); a.click(); toast('Saved practice sheet PNG'); } })
    );

    drawPaper();
    body.append(bar, chips, canvas, h('p', { class: 'dim', style: 'margin-top:6px', text: 'Works with mouse, touchscreen finger, or tablet stylus. Trace along the faint guide between the blue top line, dashed midline, and red baseline.' }));
  }

  // ---------------------------------------------------------------- 3. PERCEPTION & HAND-EYE DRILLS
  function renderPerception(body, ctx) {
    const { h } = ctx;

    // A. 5x5 Schulte Table (Peripheral Vision & Speed Reading)
    const sCard = h('div', { class: 'card', style: 'margin-bottom:14px' }, h('h2', { text: 'Schulte Table (5×5 Visual Perception & Speed Reading)' }));
    const sStatus = h('p', { class: 'dim', text: 'Tap numbers 1 through 25 in order as fast as possible while keeping your gaze near the center.' });
    const sGrid = h('div', { style: 'display:grid;grid-template-columns:repeat(5,minmax(44px,64px));gap:6px;margin:10px 0' });
    let nextNum = 1, sStart = 0;

    function startSchulte() {
      nextNum = 1; sStart = 0;
      const nums = Array.from({ length: 25 }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
      sGrid.replaceChildren();
      sStatus.textContent = `Next: 1${SK.schulteBest ? `  ·  Personal Best: ${SK.schulteBest.toFixed(1)}s` : ''}`;
      nums.forEach(n => {
        const b = h('button', {
          type: 'button', class: 'btn', style: 'height:50px;font-size:1.15rem', text: String(n),
          onclick: () => {
            if (n !== nextNum) return;
            if (n === 1) sStart = performance.now();
            b.disabled = true; b.style.opacity = '0.35';
            nextNum++;
            if (nextNum > 25) {
              const sec = (performance.now() - sStart) / 1000;
              if (!SK.schulteBest || sec < SK.schulteBest) { SK.schulteBest = sec; localStorage.setItem('lc.skills.schulte', String(sec)); }
              sStatus.textContent = `✔ Completed 1–25 in ${sec.toFixed(2)}s!  Best: ${SK.schulteBest.toFixed(2)}s`;
            } else sStatus.textContent = `Next: ${nextNum}`;
          }
        });
        sGrid.append(b);
      });
    }
    sCard.append(sStatus, sGrid, h('button', { type: 'button', class: 'btn pri sm', text: '↻ New Schulte Grid', onclick: startSchulte }));
    startSchulte();

    // B. Hand-Eye Reaction & Precision Target
    const rCard = h('div', { class: 'card', style: 'margin-bottom:14px' }, h('h2', { text: 'Hand-Eye Reaction Target Drill' }));
    const rField = h('div', { style: 'position:relative;height:180px;border:1px solid var(--line2);border-radius:10px;background:var(--bg);overflow:hidden;margin:8px 0' });
    const rMsg = h('p', { class: 'dim', text: 'Click Start, then tap each gold target as quickly as you can (5 targets).' });
    let rTimes = [], rAt = 0;
    function spawnTarget() {
      rField.replaceChildren();
      if (rTimes.length >= 5) {
        const avg = Math.round(rTimes.reduce((a, b) => a + b, 0) / rTimes.length);
        rMsg.textContent = `✔ Done! Average reaction: ${avg} ms  (best: ${Math.min(...rTimes)} ms)`;
        return;
      }
      const x = 10 + Math.random() * 78, y = 12 + Math.random() * 68;
      rAt = performance.now();
      rField.append(h('button', {
        type: 'button', class: 'btn pri',
        style: `position:absolute;left:${x}%;top:${y}%;width:40px;height:40px;border-radius:50%;padding:0`,
        text: String(rTimes.length + 1),
        onclick: () => {
          rTimes.push(Math.round(performance.now() - rAt));
          rMsg.textContent = `Target ${rTimes.length}/5: ${rTimes[rTimes.length - 1]} ms`;
          spawnTarget();
        }
      }));
    }
    rCard.append(rMsg, rField, h('button', { type: 'button', class: 'btn pri sm', text: '▶ Start Target Drill', onclick: () => { rTimes = []; spawnTarget(); } }));

    // C. Visual Number Memory Flash
    const mCard = h('div', { class: 'card' }, h('h2', { text: 'Visual Number Memory Flash' }));
    let mLen = 4, mSeq = '';
    const mShow = h('div', { class: 'math-ans', style: 'justify-content:center;font-family:ui-monospace,Consolas,monospace;font-size:1.5rem;letter-spacing:.15em', text: 'Click Flash to begin' });
    const mIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Type the digits you saw…', disabled: true });
    const mMsg = h('span', { class: 'dim' });
    function flashNow() {
      mSeq = Array.from({ length: mLen }, () => Math.floor(Math.random() * 10)).join('');
      mShow.textContent = mSeq;
      mIn.value = ''; mIn.disabled = true; mMsg.textContent = `Memorize (${mLen} digits)…`;
      setTimeout(() => { mShow.textContent = '•'.repeat(mLen); mIn.disabled = false; mIn.focus(); mMsg.textContent = 'Type it now!'; }, 1800);
    }
    const mForm = h('form', {
      class: 'math-row',
      onsubmit: e => {
        e.preventDefault();
        if (mIn.value.trim() === mSeq) { mLen++; mMsg.textContent = `✔ Exact! Moving up to ${mLen} digits.`; }
        else { mMsg.textContent = `✘ Was ${mSeq}. Try ${mLen} digits again.`; }
        mIn.disabled = true;
      }
    }, h('button', { type: 'button', class: 'btn pri sm', text: '⚡ Flash', onclick: flashNow }), mIn, h('button', { type: 'submit', class: 'btn sm', text: 'Check' }), mMsg);
    mCard.append(mShow, mForm);

    body.append(sCard, rCard, mCard);
  }

  LC.skills = { state: SK, render: renderSkills, usStandard, russianPeasant, boxAreaModel };
})();
