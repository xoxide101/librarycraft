/* LibraryCraft Visual Calculator:
 * - Android-style touch-friendly calculator (phone/tablet/desktop) in LibraryCraft Fabric/Fluent style
 * - Standard, Scientific (with INV / 2ndF & Memory), Sharp Procedural / Programmable (registers A-F + multi-step programs), and Programmer (DEC/HEX/BIN/OCT) modes
 * - Reuses LC.math.evaluate (safe parser, zero eval)
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  const DEFAULT_PROGS = [
    {
      id: 'heron',
      name: 'Heron Triangle Area',
      vars: ['A', 'B', 'C'],
      code: 'S = (A + B + C) / 2\nAREA = sqrt(S * (S - A) * (S - B) * (S - C))',
      defaults: { A: 3, B: 4, C: 5 }
    },
    {
      id: 'quad',
      name: 'Quadratic Roots',
      vars: ['A', 'B', 'C'],
      code: 'D = B^2 - 4 * A * C\nX1 = (-B + sqrt(D)) / (2 * A)\nX2 = (-B - sqrt(D)) / (2 * A)',
      defaults: { A: 1, B: -5, C: 6 }
    },
    {
      id: 'compound',
      name: 'Compound Interest',
      vars: ['P', 'R', 'N', 'T'],
      code: 'RATE = R / 100\nTOTAL = P * (1 + RATE / N)^(N * T)\nGAIN = TOTAL - P',
      defaults: { P: 1000, R: 5, N: 12, T: 10 }
    },
    {
      id: 'ohms',
      name: 'Ohm’s Law & Power',
      vars: ['V', 'R'],
      code: 'I = V / R\nW = V * I',
      defaults: { V: 12, R: 4 }
    },
    {
      id: 'cyl',
      name: 'Cylinder Vol & Area',
      vars: ['R', 'H'],
      code: 'VOL = pi * R^2 * H\nSURF = 2 * pi * R * (R + H)',
      defaults: { R: 3, H: 10 }
    }
  ];

  function loadProgs() {
    try {
      const saved = JSON.parse(localStorage.getItem('lc.calc.progs') || 'null');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch (e) {}
    return DEFAULT_PROGS.map(p => Object.assign({}, p, { defaults: Object.assign({}, p.defaults) }));
  }
  function saveProgs(progs) {
    try { localStorage.setItem('lc.calc.progs', JSON.stringify(progs)); } catch (e) {}
  }

  function loadState() {
    try {
      const s = JSON.parse(localStorage.getItem('lc.calc.state') || 'null');
      return s && typeof s === 'object' ? s : {};
    } catch (e) { return {}; }
  }
  const savedSt = loadState();

  function haptic() {
    try {
      if (window.LCAndroid && typeof window.LCAndroid.haptic === 'function') window.LCAndroid.haptic();
      else if (navigator.vibrate) navigator.vibrate(8);
    } catch (e) {}
  }

  const CS = {
    mode: 'sci',        // 'std' | 'sci' | 'sharp' | 'prog'
    expr: '',
    preview: '',
    err: '',
    deg: savedSt.deg !== undefined ? !!savedSt.deg : true,
    inv: false,
    mem: Number(savedSt.mem) || 0,
    hasMem: !!savedSt.hasMem,
    ans: Number(savedSt.ans) || 0,
    hist: Array.isArray(savedSt.hist) ? savedSt.hist.slice(0, 30) : [],
    showHist: false,
    // Sharp procedural state
    regs: Object.assign({ A: 3, B: 4, C: 5, D: 0, X: 0, Y: 0 }, savedSt.regs || {}),
    progs: loadProgs(),
    selProg: 'heron',
    stepOut: [],
    // Programmer mode state
    base: 10,
    progVal: 255
  };

  function saveState() {
    try {
      localStorage.setItem('lc.calc.state', JSON.stringify({
        deg: CS.deg, mem: CS.mem, hasMem: CS.hasMem, ans: CS.ans,
        hist: CS.hist.slice(0, 30), regs: CS.regs
      }));
    } catch (e) {}
  }

  function fmt(x) {
    if (typeof x !== 'number' || !Number.isFinite(x)) return String(x);
    if (Math.abs(x) < 1e-12) return '0';
    const r = Math.round(x);
    if (Math.abs(x - r) < 1e-9 && Math.abs(r) < 1e15) return String(r);
    return Number(x.toPrecision(10)).toString();
  }

  function evalSafe(expr, extraVars) {
    const vars = Object.assign({ ans: CS.ans, Ans: CS.ans, M: CS.mem }, CS.regs, extraVars || {});
    return LC.math.evaluate(expr, vars, CS.deg);
  }

  function autoCloseParens(s) {
    let open = 0;
    for (const ch of s) { if (ch === '(') open++; else if (ch === ')') open--; }
    return open > 0 ? s + ')'.repeat(open) : s;
  }

  function smartParen(s) {
    let open = 0;
    for (const ch of s) { if (ch === '(') open++; else if (ch === ')') open--; }
    const last = s.trim().slice(-1);
    if (open > 0 && /[0-9)a-zA-Zπ!]$/.test(last)) return ')';
    return '(';
  }

  function runProcedure(code, baseVars) {
    const vars = Object.assign({ ans: CS.ans, M: CS.mem }, CS.regs, baseVars || {});
    const lines = String(code || '').split(/\r?\n|;/).map(l => l.trim()).filter(Boolean);
    const trace = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const m = line.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
      if (m) {
        const name = m[1], rhs = m[2];
        const val = LC.math.evaluate(rhs, vars, CS.deg);
        vars[name] = val;
        vars[name.toLowerCase()] = val;
        if (Object.prototype.hasOwnProperty.call(CS.regs, name.toUpperCase())) CS.regs[name.toUpperCase()] = val;
        trace.push({ step: i + 1, line, name, val: fmt(val) });
      } else {
        const val = LC.math.evaluate(line, vars, CS.deg);
        vars.ans = val;
        trace.push({ step: i + 1, line, name: 'ANS', val: fmt(val) });
      }
    }
    return { trace, vars };
  }

  // ---------------------------------------------------------------- UI Renderer
  function renderCalc(host, ctx) {
    const { h, copyText, toast } = ctx;
    host.replaceChildren();

    const wrap = h('div', { class: 'calc-shell' });

    // Top mode bar (Fabric segmented control)
    const modeBar = h('div', { class: 'calc-modes', role: 'tablist', 'aria-label': 'Calculator mode' });
    [
      ['std', 'Standard'],
      ['sci', 'Scientific'],
      ['sharp', 'Sharp Procedural'],
      ['prog', 'Programmer']
    ].forEach(([k, lbl]) => {
      modeBar.append(h('button', {
        type: 'button', role: 'tab', 'aria-selected': String(CS.mode === k),
        class: 'cm-btn' + (CS.mode === k ? ' on' : ''), text: lbl,
        onclick: () => { CS.mode = k; renderCalc(host, ctx); }
      }));
    });
    wrap.append(modeBar);

    if (CS.mode === 'prog') {
      renderProgrammer(wrap, ctx);
      host.append(wrap);
      return;
    }

    // Main Android / Sharp Fabric device frame
    const layout = h('div', { class: 'calc-layout' + (CS.mode === 'sharp' ? ' is-sharp' : '') });
    const device = h('div', { class: 'calc-device' + (CS.mode === 'sharp' ? ' sharp-frame' : '') });

    // Status strip (DEG/RAD, 2ndF/INV, M, History toggle)
    const status = h('div', { class: 'calc-status' });
    const degTag = h('button', {
      type: 'button', class: 'cs-pill on', text: CS.deg ? 'DEG' : 'RAD',
      title: 'Switch degrees / radians',
      onclick: () => { haptic(); CS.deg = !CS.deg; saveState(); updateDisplay(); degTag.textContent = CS.deg ? 'DEG' : 'RAD'; }
    });
    const invTag = h('span', { class: 'cs-pill' + (CS.inv ? ' on' : ''), text: CS.mode === 'sharp' ? '2ndF' : 'INV', hidden: !CS.inv });
    const memTag = h('span', { class: 'cs-pill' + (CS.hasMem ? ' on' : ''), text: 'M = ' + fmt(CS.mem), hidden: !CS.hasMem });
    const histBtn = h('button', {
      type: 'button', class: 'cs-pill' + (CS.showHist ? ' on' : ''),
      text: `🕘 History (${CS.hist.length})`,
      onclick: () => { CS.showHist = !CS.showHist; renderCalc(host, ctx); }
    });
    const copyBtn = h('button', {
      type: 'button', class: 'cs-pill', text: '📋 Copy',
      onclick: () => copyText(CS.preview || CS.expr || fmt(CS.ans), 'Copied')
    });
    status.append(degTag, invTag, memTag, h('span', { class: 'grow' }), histBtn, copyBtn);

    // Display screen (Android Material/Fabric live display)
    const screen = h('div', { class: 'calc-screen' });
    const exprIn = h('input', {
      type: 'text', inputmode: 'none', class: 'calc-expr', value: CS.expr, placeholder: '0',
      'aria-label': 'Calculator expression', autocomplete: 'off', spellcheck: 'false'
    });
    const prevOut = h('div', {
      class: 'calc-prev', 'aria-live': 'polite', title: 'Tap to copy result',
      style: 'cursor:pointer',
      text: CS.err || CS.preview,
      onclick: () => {
        const val = CS.preview || CS.expr || fmt(CS.ans);
        if (val) { haptic(); copyText(val, 'Copied ' + val); }
      }
    });
    screen.append(exprIn, prevOut);

    function updateDisplay() {
      exprIn.value = CS.expr;
      CS.err = '';
      if (!CS.expr.trim()) {
        CS.preview = '';
        prevOut.textContent = '';
        prevOut.classList.remove('err');
        return;
      }
      try {
        const v = evalSafe(autoCloseParens(CS.expr));
        CS.preview = fmt(v);
        prevOut.textContent = '= ' + CS.preview;
        prevOut.classList.remove('err');
      } catch (e) {
        CS.preview = '';
        prevOut.textContent = '';
      }
    }

    function commitEval() {
      const s = CS.expr.trim();
      if (!s) return;
      try {
        const v = evalSafe(autoCloseParens(s));
        const res = fmt(v);
        CS.ans = v;
        CS.hist.unshift({ expr: s, res });
        if (CS.hist.length > 30) CS.hist.pop();
        CS.expr = res;
        CS.preview = '';
        CS.err = '';
        exprIn.value = res;
        const fr = LC.math.toFraction(v);
        prevOut.textContent = fr && fr.d > 1 ? `= ${fr.text}` : '';
        prevOut.classList.remove('err');
        histBtn.textContent = `🕘 History (${CS.hist.length})`;
        saveState();
        if (CS.showHist) drawHistory();
      } catch (e) {
        CS.err = e.message;
        prevOut.textContent = e.message;
        prevOut.classList.add('err');
      }
    }

    function push(tok) {
      haptic();
      CS.expr += tok;
      updateDisplay();
    }
    function backspace() {
      haptic();
      CS.expr = CS.expr.slice(0, -1);
      updateDisplay();
    }
    function clearAll() {
      haptic();
      CS.expr = '';
      CS.preview = '';
      CS.err = '';
      updateDisplay();
    }
    function memOp(op) {
      haptic();
      let cur = CS.ans;
      if (CS.expr.trim()) {
        try { cur = evalSafe(autoCloseParens(CS.expr)); } catch (e) {}
      }
      if (op === 'MC') { CS.mem = 0; CS.hasMem = false; toast('Memory cleared'); }
      else if (op === 'MR') { push(fmt(CS.mem)); return; }
      else if (op === 'M+') { CS.mem += cur; CS.hasMem = true; toast('Added to M: ' + fmt(CS.mem)); }
      else if (op === 'M-') { CS.mem -= cur; CS.hasMem = true; toast('Subtracted from M: ' + fmt(CS.mem)); }
      else if (op === 'MS') { CS.mem = cur; CS.hasMem = true; toast('Stored in M: ' + fmt(CS.mem)); }
      memTag.hidden = !CS.hasMem;
      memTag.textContent = 'M = ' + fmt(CS.mem);
      saveState();
    }

    exprIn.addEventListener('input', () => { CS.expr = exprIn.value; updateDisplay(); });
    exprIn.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); commitEval(); }
      else if (e.key === 'Escape') { e.preventDefault(); clearAll(); }
    });

    // Optional Android pull-down History Drawer
    const histDrawer = h('div', { class: 'calc-hist', hidden: !CS.showHist });
    function drawHistory() {
      histDrawer.replaceChildren();
      if (!CS.hist.length) {
        histDrawer.append(h('p', { class: 'dim', text: 'No calculations yet.' }));
        return;
      }
      CS.hist.forEach(it => {
        histDrawer.append(
          h('div', { class: 'ch-row' },
            h('button', { type: 'button', class: 'ch-expr', text: it.expr, onclick: () => { CS.expr = it.expr; updateDisplay(); } }),
            h('button', { type: 'button', class: 'ch-res', text: '= ' + it.res, onclick: () => { push(it.res); } })
          )
        );
      });
      histDrawer.append(h('button', { type: 'button', class: 'btn sm', text: 'Clear history', onclick: () => { CS.hist = []; histBtn.textContent = '🕘 History (0)'; drawHistory(); } }));
    }
    if (CS.showHist) drawHistory();

    device.append(status, screen, histDrawer);

    // Scientific / Sharp function strip
    if (CS.mode === 'sci' || CS.mode === 'sharp') {
      const memRow = h('div', { class: 'calc-memrow' });
      ['MC', 'MR', 'M+', 'M-', 'MS', 'Ans'].forEach(k => {
        memRow.append(h('button', {
          type: 'button', class: 'ck ck-m', text: k,
          onclick: () => k === 'Ans' ? push('ans') : memOp(k)
        }));
      });
      device.append(memRow);

      const sciGrid = h('div', { class: 'calc-scigrid' });
      const inv = CS.inv;
      const sciKeys = [
        [CS.mode === 'sharp' ? '2ndF' : 'INV', () => { CS.inv = !CS.inv; renderCalc(host, ctx); }, CS.inv ? 'ck-accent on' : 'ck-accent'],
        [inv ? 'sin⁻¹' : 'sin', () => push(inv ? 'asin(' : 'sin(')],
        [inv ? 'cos⁻¹' : 'cos', () => push(inv ? 'acos(' : 'cos(')],
        [inv ? 'tan⁻¹' : 'tan', () => push(inv ? 'atan(' : 'tan(')],
        [inv ? 'eˣ' : 'ln', () => push(inv ? 'exp(' : 'ln(')],
        [inv ? '10ˣ' : 'log', () => push(inv ? '10^(' : 'log(')],
        [inv ? 'x²' : '√', () => push(inv ? '^2' : 'sqrt(')],
        [inv ? '∛' : 'xʸ', () => push(inv ? 'cbrt(' : '^')],
        ['π', () => push('pi')],
        ['e', () => push('e')],
        ['n!', () => push('!')],
        ['1/x', () => { CS.expr = CS.expr ? `1/(${CS.expr})` : '1/'; updateDisplay(); }]
      ];
      sciKeys.forEach(([lbl, fn, cls]) => {
        sciGrid.append(h('button', { type: 'button', class: 'ck ck-fn ' + (cls || ''), text: lbl, onclick: fn }));
      });
      device.append(sciGrid);
    }

    // Android-style main 4x5 tactile keypad
    const pad = h('div', { class: 'calc-pad' });
    const keys = [
      ['AC', clearAll, 'ck-clr'], ['( )', () => push(smartParen(CS.expr)), 'ck-op'], ['%', () => push('/100'), 'ck-op'], ['÷', () => push('/'), 'ck-op'],
      ['7', () => push('7'), 'ck-num'], ['8', () => push('8'), 'ck-num'], ['9', () => push('9'), 'ck-num'], ['×', () => push('*'), 'ck-op'],
      ['4', () => push('4'), 'ck-num'], ['5', () => push('5'), 'ck-num'], ['6', () => push('6'), 'ck-num'], ['−', () => push('-'), 'ck-op'],
      ['1', () => push('1'), 'ck-num'], ['2', () => push('2'), 'ck-num'], ['3', () => push('3'), 'ck-num'], ['+', () => push('+'), 'ck-op'],
      ['0', () => push('0'), 'ck-num'], ['.', () => push('.'), 'ck-num'], ['⌫', backspace, 'ck-num'], ['=', commitEval, 'ck-eq']
    ];
    keys.forEach(([lbl, fn, cls]) => {
      pad.append(h('button', { type: 'button', class: 'ck ' + cls, text: lbl, onclick: fn }));
    });
    device.append(pad);
    layout.append(device);

    // Sharp Procedural / Programmable Side Panel
    if (CS.mode === 'sharp') {
      const panel = h('div', { class: 'card sharp-panel' });
      panel.append(
        h('h2', { text: 'Sharp Procedural / Formula Memory' }),
        h('p', { class: 'dim', text: 'Classic Sharp EL-506 / PC-1211 style: set registers (A–F, X, Y), pick or write a multi-step procedure, and run step-by-step.' })
      );

      // Register bar (A, B, C, D, X, Y) — tap to insert into calculator or edit value
      const regWrap = h('div', { class: 'reg-grid' });
      ['A', 'B', 'C', 'D', 'X', 'Y'].forEach(r => {
        const inp = h('input', {
          type: 'number', step: 'any', value: String(CS.regs[r]), 'aria-label': 'Register ' + r,
          oninput: () => { CS.regs[r] = Number(inp.value) || 0; updateDisplay(); }
        });
        regWrap.append(h('div', { class: 'reg-cell' },
          h('button', { type: 'button', class: 'reg-lbl', text: r, title: 'Insert ' + r + ' into calculator', onclick: () => push(r) }),
          inp
        ));
      });
      panel.append(regWrap);

      // Program selector
      const curProg = CS.progs.find(p => p.id === CS.selProg) || CS.progs[0];
      CS.selProg = curProg.id;
      const pSel = h('select', {
        onchange: () => {
          CS.selProg = pSel.value;
          const pr = CS.progs.find(p => p.id === CS.selProg);
          if (pr && pr.defaults) Object.assign(CS.regs, pr.defaults);
          CS.stepOut = [];
          renderCalc(host, ctx);
        }
      }, CS.progs.map(p => h('option', { value: p.id, selected: p.id === CS.selProg, text: p.name })));

      const nameIn = h('input', { type: 'text', class: 'math-in', value: curProg.name, placeholder: 'Procedure name' });
      const codeTa = h('textarea', { class: 'math-ta sharp-code', rows: 4, value: curProg.code, placeholder: 'One formula step per line, e.g.\nS = (A + B + C) / 2\nAREA = sqrt(S*(S-A)*(S-B)*(S-C))' });
      codeTa.value = curProg.code;
      const outBox = h('div', { class: 'sharp-out' });

      function drawTrace() {
        outBox.replaceChildren();
        if (!CS.stepOut.length) return;
        const ol = h('ol', { class: 'math-steps' });
        CS.stepOut.forEach(t => {
          ol.append(h('li', null,
            h('div', { class: 'st-t', text: t.line }),
            h('pre', { class: 'st-m', text: `${t.name} = ${t.val}` })
          ));
        });
        outBox.append(ol);
      }

      const runBtn = h('button', {
        type: 'button', class: 'btn pri', text: '▶ RUN Procedure',
        onclick: () => {
          try {
            const { trace } = runProcedure(codeTa.value, CS.regs);
            CS.stepOut = trace;
            if (trace.length) {
              const last = trace[trace.length - 1];
              CS.ans = Number(last.val) || CS.ans;
              CS.expr = last.val;
              updateDisplay();
            }
            drawTrace();
          } catch (err) {
            outBox.replaceChildren(h('p', { class: 'math-err', text: err.message }));
          }
        }
      });
      const saveBtn = h('button', {
        type: 'button', class: 'btn', text: '💾 Save',
        onclick: () => {
          curProg.name = nameIn.value.trim() || 'Custom Procedure';
          curProg.code = codeTa.value;
          saveProgs(CS.progs);
          toast('Procedure saved');
          renderCalc(host, ctx);
        }
      });
      const newBtn = h('button', {
        type: 'button', class: 'btn', text: '+ New',
        onclick: () => {
          const id = 'p' + Date.now();
          CS.progs.push({ id, name: 'My Procedure', vars: ['A', 'B'], code: 'RES = A * B + 10', defaults: { A: 2, B: 5 } });
          CS.selProg = id;
          saveProgs(CS.progs);
          CS.stepOut = [];
          renderCalc(host, ctx);
        }
      });

      panel.append(
        h('div', { class: 'math-row' }, pSel, newBtn),
        nameIn, codeTa,
        h('div', { class: 'math-row' }, runBtn, saveBtn),
        outBox
      );
      drawTrace();
      layout.append(panel);
    }

    wrap.append(layout);
    host.append(wrap);
    updateDisplay();
  }

  // ---------------------------------------------------------------- Programmer Mode (DEC/HEX/BIN/OCT)
  function renderProgrammer(wrap, ctx) {
    const { h, copyText } = ctx;
    const card = h('div', { class: 'card prog-card' });
    card.append(h('h2', { text: 'Programmer Calculator (DEC · HEX · BIN · OCT)' }));
    const decIn = h('input', { type: 'text', class: 'math-in', value: String(CS.progVal) });
    const hexIn = h('input', { type: 'text', class: 'math-in', value: CS.progVal.toString(16).toUpperCase() });
    const octIn = h('input', { type: 'text', class: 'math-in', value: CS.progVal.toString(8) });
    const binIn = h('input', { type: 'text', class: 'math-in', value: CS.progVal.toString(2) });

    function sync(n, skip) {
      if (!Number.isFinite(n)) return;
      n = Math.trunc(n);
      CS.progVal = n;
      if (skip !== 'dec') decIn.value = String(n);
      if (skip !== 'hex') hexIn.value = (n >>> 0).toString(16).toUpperCase();
      if (skip !== 'oct') octIn.value = (n >>> 0).toString(8);
      if (skip !== 'bin') binIn.value = (n >>> 0).toString(2);
    }
    decIn.addEventListener('input', () => { const v = parseInt(decIn.value, 10); if (!Number.isNaN(v)) sync(v, 'dec'); });
    hexIn.addEventListener('input', () => { const v = parseInt(hexIn.value, 16); if (!Number.isNaN(v)) sync(v, 'hex'); });
    octIn.addEventListener('input', () => { const v = parseInt(octIn.value, 8); if (!Number.isNaN(v)) sync(v, 'oct'); });
    binIn.addEventListener('input', () => { const v = parseInt(binIn.value, 2); if (!Number.isNaN(v)) sync(v, 'bin'); });

    const row = (lbl, inp) => h('div', { class: 'math-row' },
      h('strong', { text: lbl, style: 'width:48px' }), inp,
      h('button', { type: 'button', class: 'btn sm', text: 'Copy', onclick: () => copyText(inp.value, lbl + ' copied') })
    );
    const bitRow = h('div', { class: 'math-pad' }, h('span', { class: 'dim', text: 'Bitwise: ' }));
    [
      ['<< 1', () => sync(CS.progVal << 1)],
      ['>> 1', () => sync(CS.progVal >> 1)],
      ['NOT (~)', () => sync(~CS.progVal)],
      ['AND 0xFF', () => sync(CS.progVal & 0xFF)],
      ['+ 1', () => sync(CS.progVal + 1)],
      ['− 1', () => sync(CS.progVal - 1)],
      ['Zero', () => sync(0)]
    ].forEach(([lbl, fn]) => bitRow.append(h('button', { type: 'button', class: 'chip', text: lbl, onclick: fn })));

    card.append(row('DEC', decIn), row('HEX', hexIn), row('OCT', octIn), row('BIN', binIn), bitRow);
    wrap.append(card);
  }

  LC.calc = { state: CS, render: renderCalc, runProcedure };
})();
