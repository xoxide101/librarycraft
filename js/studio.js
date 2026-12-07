/* LibraryCraft Formula Studio:
 * A hybrid visual + multi-line workbench for creating, exploring, debugging, and using conceptual formulas.
 * Features:
 * - Multi-line editor supporting readable names, "over" -> "/", assignments, and two-sided equations (a/b = c/d)
 * - Pure HTML/CSS stacked-fraction & superscript visual math renderer (Symbols / Numbers / Both)
 * - Auto-detected variables with live sliders
 * - Two-sided Equation Balance Check + "Solve for any variable" numerical solver
 * - Plain-English sanity warnings & debugger + "What-If" sweep table + Save to My Formulas
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  const BUILTIN_FUNCS = new Set([
    'sqrt','cbrt','root','abs','sign','trunc','fract','floor','ceil','round','clamp','lerp','mod','hypot',
    'sin','cos','tan','asin','acos','atan','sinh','cosh','tanh','deg','rad',
    'log','ln','log2','exp','pow','min','max','gcd','lcm','ncr','npr',
    'sum','avg','mean','median','variance','stdev','range',
    'fv','pv','pmt','pct','pctchg','if','between',
    'c2f','f2c','c2k','k2c','km2mi','mi2km','kg2lb','lb2kg'
  ]);
  const BUILTIN_CONSTS = new Set(['pi', 'e', 'phi', 'tau', 'g', 'c0']);

  const TEMPLATES = [
    {
      id: 'prop', name: 'Proportion (a/b = c/d)',
      code: 'a / b = c / d',
      vals: { a: 3, b: 4, c: 9, d: 12 }
    },
    {
      id: 'pricing', name: 'Markup & Total Cost',
      code: 'subtotal = price * qty\ndiscount_amt = subtotal * (discount_pct / 100)\ntotal = (subtotal - discount_amt) * (1 + tax_pct / 100)',
      vals: { price: 25, qty: 4, discount_pct: 10, tax_pct: 8 }
    },
    {
      id: 'rate', name: 'Ratio / Flow Balance',
      code: '(distance / time) = (fuel_used * mpg) / time',
      vals: { distance: 180, time: 3, fuel_used: 6, mpg: 30 }
    },
    {
      id: 'mix', name: 'Weighted Average',
      code: 'weighted = (score1 * weight1 + score2 * weight2) / (weight1 + weight2)',
      vals: { score1: 88, weight1: 3, score2: 96, weight2: 5 }
    },
    {
      id: 'compound', name: 'Growth Over Time (fv)',
      code: 'future = fv(start, apr, periods, years)\ngain = future - start\nmonthly_loan = pmt(start, apr, years)',
      vals: { start: 10000, apr: 6, periods: 12, years: 5 }
    },
    {
      id: 'stats', name: 'Scores Summary (avg & stdev)',
      code: 'total = sum(s1, s2, s3, s4)\naverage = avg(s1, s2, s3, s4)\nspread = stdev(s1, s2, s3, s4)',
      vals: { s1: 78, s2: 85, s3: 92, s4: 88 }
    },
    {
      id: 'parallel', name: 'Resistors in Parallel',
      code: '1 / r_total = (1 / r1) + (1 / r2)',
      vals: { r_total: 66.6667, r1: 100, r2: 200 }
    },
    {
      id: 'blend', name: 'Clamp & Smooth Blend (lerp)',
      code: 't_safe = clamp(t, 0, 1)\nvalue = lerp(low, high, t_safe)',
      vals: { low: 10, high: 50, t: 0.25 }
    }
  ];

  function loadSaved() {
    try { return JSON.parse(localStorage.getItem('lc.studio.saved') || '[]'); } catch (e) { return []; }
  }
  function saveSaved(list) {
    try { localStorage.setItem('lc.studio.saved', JSON.stringify(list)); } catch (e) {}
  }

  function fmt(x) {
    if (typeof x !== 'number' || !Number.isFinite(x)) return String(x);
    if (Math.abs(x) < 1e-10) return '0';
    const r = Math.round(x);
    if (Math.abs(x - r) < 1e-8 && Math.abs(r) < 1e14) return String(r);
    return Number(x.toPrecision(7)).toString();
  }

  // Normalize loose natural input ("blah over blah") -> math syntax
  function normalizeExpr(s) {
    return String(s || '')
      .replace(/\bover\b/gi, '/')
      .replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-')
      .replace(/π/g, 'pi').replace(/²/g, '^2').replace(/³/g, '^3').replace(/√/g, 'sqrt');
  }

  // ---------------------------------------------------------------- lightweight AST parser for visual math rendering
  function parseAST(src) {
    const s = normalizeExpr(src);
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        let j = i;
        while (j < s.length && /[0-9.]/.test(s[j])) j++;
        toks.push({ t: 'num', v: s.slice(i, j) });
        i = j; continue;
      }
      if (/[a-zA-Z_]/.test(ch)) {
        let j = i;
        while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++;
        toks.push({ t: 'id', v: s.slice(i, j) });
        i = j; continue;
      }
      if ('+-*/^%!(),'.includes(ch)) { toks.push({ t: ch, v: ch }); i++; continue; }
      throw new Error('Unexpected character: ' + ch);
    }
    let p = 0;
    const peek = () => toks[p], next = () => toks[p++];
    function add() {
      let n = mul();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = next().t;
        n = { k: 'bin', op, l: n, r: mul() };
      }
      return n;
    }
    function mul() {
      let n = unary();
      while (peek() && (peek().t === '*' || peek().t === '/' || peek().t === '%')) {
        const op = next().t;
        n = { k: 'bin', op, l: n, r: unary() };
      }
      return n;
    }
    function unary() {
      if (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = next().t;
        return { k: 'un', op, a: unary() };
      }
      return pow();
    }
    function pow() {
      let n = primary();
      if (peek() && peek().t === '^') {
        next();
        n = { k: 'bin', op: '^', l: n, r: unary() };
      }
      return n;
    }
    function primary() {
      const tk = peek();
      if (!tk) throw new Error('Incomplete expression');
      if (tk.t === 'num') { next(); return { k: 'num', v: tk.v }; }
      if (tk.t === '(') {
        next();
        const inner = add();
        if (!peek() || peek().t !== ')') throw new Error('Missing )');
        next();
        return { k: 'grp', a: inner };
      }
      if (tk.t === 'id') {
        next();
        if (peek() && peek().t === '(' && BUILTIN_FUNCS.has(tk.v.toLowerCase())) {
          next();
          const args = [];
          if (!peek() || peek().t !== ')') {
            args.push(add());
            while (peek() && peek().t === ',') { next(); args.push(add()); }
          }
          if (!peek() || peek().t !== ')') throw new Error('Missing ) after ' + tk.v);
          next();
          return { k: 'call', fn: tk.v, args };
        }
        return { k: 'var', v: tk.v };
      }
      throw new Error('Unexpected: ' + tk.v);
    }
    const ast = add();
    if (p < toks.length) throw new Error('Unexpected near: ' + toks[p].v);
    return ast;
  }

  function renderAST(node, h, substMap) {
    if (!node) return h('span', { text: '' });
    if (node.k === 'num') return h('span', { class: 'mf-numv', text: node.v });
    if (node.k === 'var') {
      if (substMap && Object.prototype.hasOwnProperty.call(substMap, node.v)) {
        return h('span', { class: 'mf-sub', title: node.v, text: fmt(substMap[node.v]) });
      }
      return h('span', { class: 'mf-var', text: node.v === 'pi' ? 'π' : node.v });
    }
    if (node.k === 'grp') {
      return h('span', { class: 'mf-grp' }, '(', renderAST(node.a, h, substMap), ')');
    }
    if (node.k === 'un') {
      return h('span', { class: 'mf-un' }, node.op === '-' ? '−' : '+', renderAST(node.a, h, substMap));
    }
    if (node.k === 'call') {
      if (node.fn.toLowerCase() === 'sqrt' && node.args.length === 1) {
        return h('span', { class: 'mf-sqrt' }, h('span', { class: 'mf-rad', text: '√' }), h('span', { class: 'mf-radbody' }, renderAST(node.args[0], h, substMap)));
      }
      const el = h('span', { class: 'mf-call' }, h('span', { class: 'mf-fn', text: node.fn }), '(');
      node.args.forEach((a, idx) => { if (idx) el.append(', '); el.append(renderAST(a, h, substMap)); });
      el.append(')');
      return el;
    }
    if (node.k === 'bin') {
      const unwrap = n => (n && n.k === 'grp') ? n.a : n;
      if (node.op === '/') {
        return h('span', { class: 'mf-frac' },
          h('span', { class: 'mf-top' }, renderAST(unwrap(node.l), h, substMap)),
          h('span', { class: 'mf-bot' }, renderAST(unwrap(node.r), h, substMap))
        );
      }
      if (node.op === '^') {
        return h('span', { class: 'mf-pow' }, renderAST(node.l, h, substMap), h('sup', null, renderAST(unwrap(node.r), h, substMap)));
      }
      const sym = node.op === '*' ? ' · ' : node.op === '-' ? ' − ' : ` ${node.op} `;
      return h('span', { class: 'mf-bin' }, renderAST(node.l, h, substMap), h('span', { class: 'mf-op', text: sym }), renderAST(node.r, h, substMap));
    }
    return h('span', { text: '' });
  }

  // Extract variable identifiers in an expression
  function extractVars(expr) {
    const clean = normalizeExpr(expr);
    const ids = clean.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) || [];
    return ids.filter(id => !BUILTIN_FUNCS.has(id.toLowerCase()) && !BUILTIN_CONSTS.has(id.toLowerCase()));
  }

  // Numerical solver for f(x) = LHS - RHS = 0 (secant + bracketed bisection)
  function solveNumeric(lhsExpr, rhsExpr, targetVar, baseVars) {
    const f = x => {
      const v = Object.assign({}, baseVars, { [targetVar]: x });
      return LC.math.evaluate(normalizeExpr(lhsExpr), v, true) - LC.math.evaluate(normalizeExpr(rhsExpr), v, true);
    };
    const x0 = Number.isFinite(baseVars[targetVar]) ? baseVars[targetVar] : 1;
    // Try secant method from a few starting guesses
    const starts = [x0, 1, 0, -1, 10, 0.1, 100];
    for (const s0 of starts) {
      let a = s0, b = s0 === 0 ? 1 : s0 * 1.1 + 0.5;
      let fa, fb;
      try { fa = f(a); fb = f(b); } catch (e) { continue; }
      if (!Number.isFinite(fa) || !Number.isFinite(fb)) continue;
      if (Math.abs(fa) < 1e-10) return a;
      if (Math.abs(fb) < 1e-10) return b;
      for (let it = 0; it < 60; it++) {
        if (Math.abs(fb - fa) < 1e-15) break;
        const c = b - fb * (b - a) / (fb - fa);
        if (!Number.isFinite(c) || Math.abs(c) > 1e12) break;
        let fc;
        try { fc = f(c); } catch (e) { break; }
        if (!Number.isFinite(fc)) break;
        if (Math.abs(fc) < 1e-9) return c;
        a = b; fa = fb; b = c; fb = fc;
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- State
  const ST = {
    name: TEMPLATES[0].name,
    code: TEMPLATES[0].code,
    vals: Object.assign({}, TEMPLATES[0].vals),
    viewMode: 'both',   // 'sym' | 'num' | 'both'
    solveFor: '',       // '' = balance check, or variable name
    sweepVar: '',
    sweepMin: 1,
    sweepMax: 10,
    saved: loadSaved()
  };

  function analyzeScript(code, vals) {
    const rawLines = String(code || '').split(/\r?\n/);
    const lines = [];
    const assigned = new Set();
    const inputVars = new Set();
    const usedLater = new Set();
    const warnings = [];
    const env = Object.assign({}, vals);

    rawLines.forEach((raw, idx) => {
      const trimmed = raw.trim();
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) return;
      const eqParts = trimmed.split('=');
      if (eqParts.length === 2) {
        const L = eqParts[0].trim(), R = eqParts[1].trim();
        const isAssign = /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(L);
        if (isAssign) {
          const rVars = extractVars(R);
          rVars.forEach(v => { if (assigned.has(v)) usedLater.add(v); else inputVars.add(v); });
          assigned.add(L);
          let val = null, err = null, ast = null;
          try { ast = parseAST(R); } catch (e) { err = e.message; }
          if (!err) {
            try {
              const scope = Object.assign({}, env);
              rVars.forEach(v => { if (!Object.prototype.hasOwnProperty.call(scope, v)) scope[v] = 1; });
              val = LC.math.evaluate(normalizeExpr(R), scope, true);
              env[L] = val;
            } catch (e) {
              err = e.message;
              warnings.push(`Line ${idx + 1} (${L}): ${e.message}`);
            }
          } else {
            warnings.push(`Line ${idx + 1}: ${err}`);
          }
          lines.push({ kind: 'assign', lineNo: idx + 1, name: L, rhs: R, ast, val, err, scope: Object.assign({}, env) });
        } else {
          // Two-sided conceptual equation: LHS = RHS (e.g. a / b = c / d)
          const lVars = extractVars(L), rVars = extractVars(R);
          [...lVars, ...rVars].forEach(v => { if (assigned.has(v)) usedLater.add(v); else inputVars.add(v); });
          let lAst = null, rAst = null, lVal = null, rVal = null, err = null;
          try { lAst = parseAST(L); rAst = parseAST(R); } catch (e) { err = e.message; }
          if (!err) {
            try {
              const scope = Object.assign({}, env);
              [...lVars, ...rVars].forEach(v => { if (!Object.prototype.hasOwnProperty.call(scope, v)) scope[v] = 1; });
              lVal = LC.math.evaluate(normalizeExpr(L), scope, true);
              rVal = LC.math.evaluate(normalizeExpr(R), scope, true);
            } catch (e) {
              err = e.message;
              warnings.push(`Line ${idx + 1}: ${e.message}`);
            }
          } else {
            warnings.push(`Line ${idx + 1}: ${err}`);
          }
          lines.push({ kind: 'eq', lineNo: idx + 1, lhs: L, rhs: R, lAst, rAst, lVal, rVal, err, scope: Object.assign({}, env) });
        }
      } else if (eqParts.length === 1) {
        const eVars = extractVars(trimmed);
        eVars.forEach(v => { if (assigned.has(v)) usedLater.add(v); else inputVars.add(v); });
        let ast = null, val = null, err = null;
        try { ast = parseAST(trimmed); } catch (e) { err = e.message; }
        if (!err) {
          try {
            const scope = Object.assign({}, env);
            eVars.forEach(v => { if (!Object.prototype.hasOwnProperty.call(scope, v)) scope[v] = 1; });
            val = LC.math.evaluate(normalizeExpr(trimmed), scope, true);
          } catch (e) {
            err = e.message;
            warnings.push(`Line ${idx + 1}: ${e.message}`);
          }
        } else {
          warnings.push(`Line ${idx + 1}: ${err}`);
        }
        lines.push({ kind: 'expr', lineNo: idx + 1, rhs: trimmed, ast, val, err, scope: Object.assign({}, env) });
      } else {
        warnings.push(`Line ${idx + 1}: More than one "=" sign on the same line.`);
        lines.push({ kind: 'err', lineNo: idx + 1, raw: trimmed, err: 'Too many "=" signs' });
      }
    });

    // Check unused intermediate assignments (except the last line)
    if (lines.length > 1) {
      lines.slice(0, -1).forEach(l => {
        if (l.kind === 'assign' && !usedLater.has(l.name)) {
          warnings.push(`Note: "${l.name}" on line ${l.lineNo} isn’t used in any later line.`);
        }
      });
    }

    return { lines, inputVars: Array.from(inputVars), warnings, env };
  }

  // ---------------------------------------------------------------- UI Renderer
  function renderStudio(host, ctx) {
    const { h, toast, copyText } = ctx;
    host.replaceChildren();

    const wrap = h('div', { class: 'studio-wrap' });

    // Top bar: templates + saved formulas + save button
    const topBar = h('div', { class: 'math-row' });
    const tplSel = h('select', {
      'aria-label': 'Load template or saved formula',
      onchange: () => {
        const id = tplSel.value;
        const all = [...TEMPLATES, ...ST.saved];
        const found = all.find(x => x.id === id);
        if (found) {
          ST.name = found.name;
          ST.code = found.code;
          ST.vals = Object.assign({}, found.vals || {});
          ST.solveFor = '';
          renderStudio(host, ctx);
        }
      }
    },
      h('optgroup', { label: 'Starter Templates' }, TEMPLATES.map(t => h('option', { value: t.id, selected: ST.name === t.name, text: t.name }))),
      ST.saved.length ? h('optgroup', { label: 'My Saved Formulas' }, ST.saved.map(t => h('option', { value: t.id, selected: ST.name === t.name, text: '★ ' + t.name }))) : null
    );
    const nameIn = h('input', { type: 'text', class: 'math-in', value: ST.name, placeholder: 'Formula name…', oninput: () => { ST.name = nameIn.value; } });
    const saveBtn = h('button', {
      type: 'button', class: 'btn pri', text: '💾 Save Formula',
      onclick: () => {
        const nm = nameIn.value.trim() || 'Untitled Formula';
        const existing = ST.saved.find(x => x.name === nm);
        if (existing) { existing.code = ST.code; existing.vals = Object.assign({}, ST.vals); }
        else ST.saved.unshift({ id: 'u' + Date.now(), name: nm, code: ST.code, vals: Object.assign({}, ST.vals) });
        saveSaved(ST.saved);
        toast('Saved "' + nm + '"');
        renderStudio(host, ctx);
      }
    });
    const plotBtn = h('button', {
      type: 'button', class: 'btn', text: '📈 Plot in Grapher',
      onclick: () => {
        const info = analyzeScript(ST.code, ST.vals);
        const last = info.lines[info.lines.length - 1];
        if (!last || !LC.graph) return;
        const vName = ST.sweepVar || info.inputVars[0] || 'x';
        let expr = last.kind === 'eq' ? `(${last.lhs}) - (${last.rhs})` : (last.rhs || '');
        // Substitute all other variables with their current values, and replace vName with x
        const rx = new RegExp('\\b' + vName + '\\b', 'g');
        expr = expr.replace(rx, 'x');
        info.inputVars.forEach(v => {
          if (v !== vName && Number.isFinite(ST.vals[v])) {
            expr = expr.replace(new RegExp('\\b' + v + '\\b', 'g'), `(${ST.vals[v]})`);
          }
        });
        LC.graph.plotFromStudio(normalizeExpr(expr));
        if (ctx.openMathMode) ctx.openMathMode('graph');
      }
    });
    topBar.append(tplSel, nameIn, saveBtn, plotBtn);
    wrap.append(topBar);

    // Editor + Quick Insert Chips
    const ta = h('textarea', {
      class: 'math-ta sharp-code', rows: 4,
      placeholder: 'Write one or more lines, e.g.:\na / b = c / d\n(or: speed = distance over time)'
    });
    ta.value = ST.code;

    const insBar = h('div', { class: 'math-pad' }, h('span', { class: 'dim', text: 'Insert: ' }));
    [
      ['Fraction (a / b)', '(a) / (b)'],
      ['Proportion (a/b = c/d)', 'a / b = c / d'],
      ['Power (^)', '^2'],
      ['Root (√)', 'sqrt()'],
      ['over', ' over '],
      ['( )', '()']
    ].forEach(([lbl, txt]) => {
      insBar.append(h('button', {
        type: 'button', class: 'chip', text: lbl,
        onclick: () => {
          const s = ta.selectionStart, e = ta.selectionEnd;
          ta.value = ta.value.slice(0, s) + txt + ta.value.slice(e);
          ST.code = ta.value;
          ta.focus();
          refresh();
        }
      }));
    });

    // Display mode toggle (Symbols / Plugged-in Numbers / Both)
    const viewRow = h('div', { class: 'math-row' }, h('span', { class: 'dim', text: 'Visual view: ' }));
    [['both', 'Symbols + Numbers'], ['sym', 'Symbols only'], ['num', 'Plugged-in numbers']].forEach(([k, lbl]) => {
      viewRow.append(h('button', {
        type: 'button', class: 'btn sm' + (ST.viewMode === k ? ' pri' : ''), text: lbl,
        onclick: () => { ST.viewMode = k; renderStudio(host, ctx); }
      }));
    });

    const previewBox = h('div', { class: 'studio-preview card' });
    const warnBox = h('div', { class: 'studio-warns' });
    const varsBox = h('div', { class: 'studio-vars' });
    const sweepBox = h('div', { class: 'card studio-sweep' });

    function refresh() {
      const info = analyzeScript(ST.code, ST.vals);
      // Ensure every inputVar has a default value
      info.inputVars.forEach(v => { if (!Object.prototype.hasOwnProperty.call(ST.vals, v)) ST.vals[v] = 1; });

      // 1. Render Live Stacked Visual Preview
      previewBox.replaceChildren();
      if (!info.lines.length) {
        previewBox.append(h('p', { class: 'dim', text: 'Type a formula above to see stacked fractions and live results.' }));
      }
      info.lines.forEach(l => {
        const row = h('div', { class: 'mf-line' });
        const showSym = ST.viewMode === 'sym' || ST.viewMode === 'both';
        const showNum = ST.viewMode === 'num' || ST.viewMode === 'both';
        if (l.kind === 'assign') {
          if (showSym && l.ast) {
            row.append(h('div', { class: 'mf-expr' }, h('span', { class: 'mf-var', text: l.name }), h('span', { class: 'mf-op', text: ' = ' }), renderAST(l.ast, h, null)));
          }
          if (showNum && l.ast) {
            row.append(h('div', { class: 'mf-expr mf-nums' }, h('span', { class: 'mf-var', text: l.name }), h('span', { class: 'mf-op', text: ' = ' }), renderAST(l.ast, h, l.scope), h('span', { class: 'mf-eqval', text: l.err ? ' ⚠ ' + l.err : ' = ' + fmt(l.val) })));
          }
        } else if (l.kind === 'eq') {
          if (showSym && l.lAst && l.rAst) {
            row.append(h('div', { class: 'mf-expr' }, renderAST(l.lAst, h, null), h('span', { class: 'mf-op', text: ' = ' }), renderAST(l.rAst, h, null)));
          }
          if (showNum && l.lAst && l.rAst) {
            row.append(h('div', { class: 'mf-expr mf-nums' }, renderAST(l.lAst, h, l.scope), h('span', { class: 'mf-op', text: ' = ' }), renderAST(l.rAst, h, l.scope)));
          }
          if (!l.err) {
            const diff = l.lVal - l.rVal;
            const balanced = Math.abs(diff) < 1e-6;
            const bal = h('div', { class: 'mf-balance' + (balanced ? ' ok' : ' off') },
              h('strong', { text: balanced ? '✔ Balanced' : '⚖ Not equal yet' }),
              h('span', { text: `Left = ${fmt(l.lVal)}  |  Right = ${fmt(l.rVal)}${balanced ? '' : `  (difference: ${diff > 0 ? '+' : ''}${fmt(diff)})`}` })
            );
            // If user selected a variable to solve for:
            if (ST.solveFor && info.inputVars.includes(ST.solveFor)) {
              const solved = solveNumeric(l.lhs, l.rhs, ST.solveFor, l.scope);
              if (solved !== null) {
                bal.append(
                  h('div', { class: 'math-row', style: 'margin:4px 0 0' },
                    h('strong', { text: `Solved: ${ST.solveFor} = ${fmt(solved)}` }),
                    h('button', { type: 'button', class: 'btn sm pri', text: `Apply ${ST.solveFor} = ${fmt(solved)}`, onclick: () => { ST.vals[ST.solveFor] = Number(fmt(solved)); refresh(); } }),
                    h('button', { type: 'button', class: 'btn sm', text: 'Copy', onclick: () => copyText(fmt(solved), 'Copied') })
                  )
                );
              } else {
                bal.append(h('div', { class: 'dim', text: `Could not find a numerical solution for "${ST.solveFor}" near current values.` }));
              }
            }
            row.append(bal);
          }
        } else if (l.kind === 'expr') {
          if (showSym && l.ast) row.append(h('div', { class: 'mf-expr' }, renderAST(l.ast, h, null)));
          if (showNum && l.ast) row.append(h('div', { class: 'mf-expr mf-nums' }, renderAST(l.ast, h, l.scope), h('span', { class: 'mf-eqval', text: l.err ? ' ⚠ ' + l.err : ' = ' + fmt(l.val) })));
        }
        previewBox.append(row);
      });

      // 2. Render Sanity Warnings
      warnBox.replaceChildren();
      info.warnings.forEach(w => warnBox.append(h('div', { class: 'studio-warn', text: '⚠ ' + w })));

      // 3. Render Auto-Detected Variable Cards with Sliders
      const hasEq = info.lines.some(l => l.kind === 'eq');
      varsBox.replaceChildren();
      if (info.inputVars.length) {
        varsBox.append(h('h3', { text: hasEq ? 'Variables (drag sliders to test, or pick one to solve for)' : 'Variables (drag sliders to test & debug your formula)' }));
        const grid = h('div', { class: 'var-grid' });
        info.inputVars.forEach(v => {
          const cur = Number.isFinite(ST.vals[v]) ? ST.vals[v] : 1;
          const span = Math.max(20, Math.ceil(Math.abs(cur) * 2.5));
          const min = cur < 0 ? -span : 0;
          const max = span;
          const numIn = h('input', { type: 'number', step: 'any', value: String(cur), 'aria-label': v });
          const slider = h('input', { type: 'range', min: String(min), max: String(max), step: span > 100 ? '1' : '0.5', value: String(cur), 'aria-label': v + ' slider' });
          numIn.addEventListener('input', () => {
            const n = Number(numIn.value);
            if (Number.isFinite(n)) { ST.vals[v] = n; slider.value = String(n); refreshPreviewOnly(); }
          });
          slider.addEventListener('input', () => {
            const n = Number(slider.value);
            ST.vals[v] = n; numIn.value = String(n); refreshPreviewOnly();
          });
          const head = h('div', { class: 'var-head' }, h('strong', { class: 'mf-var', text: v }), numIn);
          if (hasEq) {
            head.append(h('button', {
              type: 'button', class: 'btn sm' + (ST.solveFor === v ? ' pri' : ''),
              text: ST.solveFor === v ? 'Solving ✔' : 'Solve for',
              onclick: () => { ST.solveFor = ST.solveFor === v ? '' : v; refresh(); }
            }));
          }
          grid.append(h('div', { class: 'card var-card' }, head, slider));
        });
        varsBox.append(grid);
      }

      // 4. Render What-If Sweep Table
      drawSweep(info);
    }

    function refreshPreviewOnly() {
      // Lightweight update without recreating sliders while dragging
      const info = analyzeScript(ST.code, ST.vals);
      previewBox.replaceChildren();
      const showSym = ST.viewMode === 'sym' || ST.viewMode === 'both';
      const showNum = ST.viewMode === 'num' || ST.viewMode === 'both';
      info.lines.forEach(l => {
        const row = h('div', { class: 'mf-line' });
        if (l.kind === 'assign') {
          if (showSym && l.ast) row.append(h('div', { class: 'mf-expr' }, h('span', { class: 'mf-var', text: l.name }), h('span', { class: 'mf-op', text: ' = ' }), renderAST(l.ast, h, null)));
          if (showNum && l.ast) row.append(h('div', { class: 'mf-expr mf-nums' }, h('span', { class: 'mf-var', text: l.name }), h('span', { class: 'mf-op', text: ' = ' }), renderAST(l.ast, h, l.scope), h('span', { class: 'mf-eqval', text: l.err ? ' ⚠ ' + l.err : ' = ' + fmt(l.val) })));
        } else if (l.kind === 'eq') {
          if (showSym && l.lAst && l.rAst) row.append(h('div', { class: 'mf-expr' }, renderAST(l.lAst, h, null), h('span', { class: 'mf-op', text: ' = ' }), renderAST(l.rAst, h, null)));
          if (showNum && l.lAst && l.rAst) row.append(h('div', { class: 'mf-expr mf-nums' }, renderAST(l.lAst, h, l.scope), h('span', { class: 'mf-op', text: ' = ' }), renderAST(l.rAst, h, l.scope)));
          if (!l.err) {
            const diff = l.lVal - l.rVal, balanced = Math.abs(diff) < 1e-6;
            const bal = h('div', { class: 'mf-balance' + (balanced ? ' ok' : ' off') },
              h('strong', { text: balanced ? '✔ Balanced' : '⚖ Not equal yet' }),
              h('span', { text: `Left = ${fmt(l.lVal)}  |  Right = ${fmt(l.rVal)}${balanced ? '' : `  (difference: ${diff > 0 ? '+' : ''}${fmt(diff)})`}` })
            );
            if (ST.solveFor && info.inputVars.includes(ST.solveFor)) {
              const solved = solveNumeric(l.lhs, l.rhs, ST.solveFor, l.scope);
              if (solved !== null) bal.append(h('div', { style: 'margin-top:4px' }, h('strong', { text: `Solved: ${ST.solveFor} = ${fmt(solved)}` })));
            }
            row.append(bal);
          }
        } else if (l.kind === 'expr') {
          if (showSym && l.ast) row.append(h('div', { class: 'mf-expr' }, renderAST(l.ast, h, null)));
          if (showNum && l.ast) row.append(h('div', { class: 'mf-expr mf-nums' }, renderAST(l.ast, h, l.scope), h('span', { class: 'mf-eqval', text: l.err ? ' ⚠ ' + l.err : ' = ' + fmt(l.val) })));
        }
        previewBox.append(row);
      });
      warnBox.replaceChildren();
      info.warnings.forEach(w => warnBox.append(h('div', { class: 'studio-warn', text: '⚠ ' + w })));
      drawSweep(info);
    }

    function drawSweep(info) {
      sweepBox.replaceChildren();
      if (!info.inputVars.length || !info.lines.length) { sweepBox.hidden = true; return; }
      sweepBox.hidden = false;
      if (!ST.sweepVar || !info.inputVars.includes(ST.sweepVar)) ST.sweepVar = info.inputVars[0];
      const vSel = h('select', { onchange: () => { ST.sweepVar = vSel.value; drawSweep(analyzeScript(ST.code, ST.vals)); } },
        info.inputVars.map(v => h('option', { value: v, selected: v === ST.sweepVar, text: v }))
      );
      const minIn = h('input', { type: 'number', value: String(ST.sweepMin), style: 'width:76px', oninput: () => { ST.sweepMin = Number(minIn.value); drawSweep(analyzeScript(ST.code, ST.vals)); } });
      const maxIn = h('input', { type: 'number', value: String(ST.sweepMax), style: 'width:76px', oninput: () => { ST.sweepMax = Number(maxIn.value); drawSweep(analyzeScript(ST.code, ST.vals)); } });
      sweepBox.append(
        h('div', { class: 'math-row' }, h('strong', { text: 'What-If Sweep:' }), vSel, h('span', { class: 'dim', text: 'from' }), minIn, h('span', { class: 'dim', text: 'to' }), maxIn)
      );
      const last = info.lines[info.lines.length - 1];
      const tbl = h('table', { class: 'sweep-tbl' });
      const thead = h('tr', null,
        h('th', { text: ST.sweepVar }),
        last.kind === 'eq' ? [h('th', { text: 'Left side' }), h('th', { text: 'Right side' }), h('th', { text: 'Diff' })] : h('th', { text: last.name || 'Result' })
      );
      tbl.append(thead);
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const val = ST.sweepMin + (ST.sweepMax - ST.sweepMin) * (i / (steps - 1));
        const trial = analyzeScript(ST.code, Object.assign({}, ST.vals, { [ST.sweepVar]: val }));
        const tl = trial.lines[trial.lines.length - 1];
        if (!tl) continue;
        if (tl.kind === 'eq') {
          tbl.append(h('tr', null, h('td', { text: fmt(val) }), h('td', { text: tl.err ? '⚠' : fmt(tl.lVal) }), h('td', { text: tl.err ? '⚠' : fmt(tl.rVal) }), h('td', { text: tl.err ? tl.err : fmt(tl.lVal - tl.rVal) })));
        } else {
          tbl.append(h('tr', null, h('td', { text: fmt(val) }), h('td', { text: tl.err ? '⚠ ' + tl.err : fmt(tl.val) })));
        }
      }
      sweepBox.append(tbl);
    }

    ta.addEventListener('input', () => { ST.code = ta.value; refresh(); });

    // Collapsible Built-in Function Reference (click any function to insert)
    const fnDetails = h('details', { class: 'card' }, h('summary', { style: 'cursor:pointer;font-weight:600', text: 'Built-in Functions Reference (click any function to insert)' }));
    if (LC.math && LC.math.FN_DOCS) {
      LC.math.FN_DOCS.forEach(([catName, items]) => {
        const g = h('div', { style: 'margin-top:8px' }, h('div', { class: 'dim', style: 'font-size:.82rem;font-weight:600;margin-bottom:4px', text: catName }));
        const cw = h('div', { class: 'chip-wrap' });
        items.forEach(([sig, desc]) => {
          const insertTok = sig.split('/')[0].trim().replace(/\([^)]*\)/, '()');
          cw.append(h('button', {
            type: 'button', class: 'chip', title: desc, text: sig,
            onclick: () => {
              const s = ta.selectionStart, e = ta.selectionEnd;
              ta.value = ta.value.slice(0, s) + insertTok + ta.value.slice(e);
              ST.code = ta.value;
              ta.focus();
              refresh();
            }
          }));
        });
        g.append(cw);
        fnDetails.append(g);
      });
    }

    wrap.append(ta, insBar, viewRow, previewBox, warnBox, varsBox, sweepBox, fnDetails);
    host.append(wrap);
    refresh();
  }

  LC.studio = { state: ST, render: renderStudio, parseAST, analyzeScript, solveNumeric };
})();
