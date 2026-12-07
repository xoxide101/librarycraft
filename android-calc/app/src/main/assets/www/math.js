/* LibraryCraft Math & Algebra Helper: safe expression evaluator, step-by-step algebra solver,
 * interactive formula library, and plain-English math helper. Zero dependencies; works offline. */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  // ---------------------------------------------------------------- formatting helpers
  const EPS = 1e-10;
  const nearZero = x => Math.abs(x) < EPS;
  function fmtNum(x, digits = 8) {
    if (typeof x !== 'number' || !Number.isFinite(x)) return String(x);
    if (nearZero(x)) return '0';
    const r = Math.round(x);
    if (Math.abs(x - r) < 1e-9 && Math.abs(r) < 1e15) return String(r);
    return Number(x.toPrecision(digits)).toString();
  }
  function gcd(a, b) {
    a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b));
    while (b) { const t = a % b; a = b; b = t; }
    return a || 1;
  }
  function lcm(a, b) {
    a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b));
    if (!a || !b) return 0;
    return (a / gcd(a, b)) * b;
  }
  function toFraction(x, maxDen = 10000) {
    if (!Number.isFinite(x)) return null;
    if (nearZero(x)) return { n: 0, d: 1, text: '0' };
    const sign = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    let h1 = 1, h2 = 0, k1 = 0, k2 = 1, b = ax;
    for (let i = 0; i < 20; i++) {
      const a = Math.floor(b);
      const h = a * h1 + h2, k = a * k1 + k2;
      if (k > maxDen) break;
      h2 = h1; h1 = h; k2 = k1; k1 = k;
      if (Math.abs(ax - h1 / k1) < 1e-9) break;
      const frac = b - a;
      if (frac < 1e-12) break;
      b = 1 / frac;
    }
    if (Math.abs(ax - h1 / k1) > 1e-6) return null;
    const n = sign * h1, d = k1;
    return { n, d, text: d === 1 ? String(n) : `${n}/${d}` };
  }
  function primeFactors(n) {
    n = Math.floor(Math.abs(n));
    if (n < 2) return [n];
    const f = [];
    let d = 2;
    while (d * d <= n && f.length < 100) {
      while (n % d === 0) { f.push(d); n /= d; }
      d += d === 2 ? 1 : 2;
    }
    if (n > 1) f.push(n);
    return f;
  }
  function factorial(n) {
    if (!Number.isInteger(n) || n < 0) throw new Error('Factorial requires a non-negative integer');
    if (n > 170) throw new Error('Factorial too large (max 170!)');
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  }

  // ---------------------------------------------------------------- safe expression parser (no eval)
  function tokenize(src) {
    const s = String(src || '')
      .replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-')
      .replace(/π/g, 'pi').replace(/²/g, '^2').replace(/³/g, '^3').replace(/√/g, 'sqrt');
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        let j = i;
        while (j < s.length && /[0-9.]/.test(s[j])) j++;
        if (j < s.length && (s[j] === 'e' || s[j] === 'E') && /[0-9+-]/.test(s[j + 1] || '')) {
          j++;
          if (s[j] === '+' || s[j] === '-') j++;
          while (j < s.length && /[0-9]/.test(s[j])) j++;
        }
        const num = Number(s.slice(i, j));
        if (Number.isNaN(num)) throw new Error('Invalid number: ' + s.slice(i, j));
        toks.push({ t: 'num', v: num });
        i = j; continue;
      }
      if (/[a-zA-Z_]/.test(ch)) {
        let j = i;
        while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++;
        toks.push({ t: 'id', v: s.slice(i, j) });
        i = j; continue;
      }
      if ('+-*/^%!(),'.includes(ch)) {
        toks.push({ t: ch, v: ch });
        i++; continue;
      }
      throw new Error('Unexpected character: ' + ch);
    }
    // insert implicit multiplication: 2x, 2(x+1), (a)(b), x(2), 2pi, 3sin(x)
    const out = [];
    const FN_NAMES = new Set([
      'sqrt','cbrt','root','abs','sign','trunc','fract','floor','ceil','round','clamp','lerp','mod','hypot',
      'sin','cos','tan','asin','acos','atan','sinh','cosh','tanh','deg','rad',
      'log','ln','log2','exp','pow','min','max','gcd','lcm','ncr','npr',
      'sum','avg','mean','median','variance','stdev','range',
      'fv','pv','pmt','pct','pctchg','if','between',
      'c2f','f2c','c2k','k2c','km2mi','mi2km','kg2lb','lb2kg'
    ]);
    for (let k = 0; k < toks.length; k++) {
      const cur = toks[k];
      if (out.length) {
        const prev = out[out.length - 1];
        const prevVal = prev.t === 'num' || prev.t === ')' || prev.t === '!' || (prev.t === 'id' && !FN_NAMES.has(prev.v.toLowerCase()));
        const curStart = cur.t === 'num' || cur.t === '(' || cur.t === 'id';
        if (prevVal && curStart) {
          if (!(prev.t === 'id' && cur.t === '(' && FN_NAMES.has(prev.v.toLowerCase()))) {
            out.push({ t: '*', v: '*' });
          }
        }
      }
      out.push(cur);
    }
    return out;
  }

  function evaluate(expr, vars = {}, degMode = true) {
    const toks = tokenize(expr);
    if (!toks.length) throw new Error('Enter an expression');
    let p = 0;
    const peek = () => toks[p];
    const next = () => toks[p++];
    const toRad = x => degMode ? (x * Math.PI / 180) : x;
    const fromRad = x => degMode ? (x * 180 / Math.PI) : x;

    const meanOf = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
    const medOf = a => { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
    const varOf = a => { const m = meanOf(a); return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length || 1); };
    const FNS = {
      sqrt: a => Math.sqrt(a[0]), cbrt: a => Math.cbrt(a[0]), root: a => Math.pow(a[0], 1 / (a[1] || 2)),
      abs: a => Math.abs(a[0]), sign: a => Math.sign(a[0]), trunc: a => Math.trunc(a[0]), fract: a => a[0] - Math.trunc(a[0]),
      sin: a => Math.sin(toRad(a[0])), cos: a => Math.cos(toRad(a[0])), tan: a => Math.tan(toRad(a[0])),
      asin: a => fromRad(Math.asin(a[0])), acos: a => fromRad(Math.acos(a[0])), atan: a => fromRad(Math.atan(a[0])),
      sinh: a => Math.sinh(a[0]), cosh: a => Math.cosh(a[0]), tanh: a => Math.tanh(a[0]),
      log: a => a.length > 1 ? Math.log(a[0]) / Math.log(a[1]) : Math.log10(a[0]),
      ln: a => Math.log(a[0]), log2: a => Math.log2(a[0]), exp: a => Math.exp(a[0]),
      floor: a => Math.floor(a[0]), ceil: a => Math.ceil(a[0]), round: a => a.length > 1 ? Number(a[0].toFixed(a[1])) : Math.round(a[0]),
      clamp: a => Math.min(a[2], Math.max(a[1], a[0])), lerp: a => a[0] + (a[1] - a[0]) * a[2],
      mod: a => ((a[0] % a[1]) + a[1]) % a[1], hypot: a => Math.hypot(...a),
      min: a => Math.min(...a), max: a => Math.max(...a), pow: a => Math.pow(a[0], a[1]),
      gcd: a => gcd(a[0], a[1]), lcm: a => lcm(a[0], a[1]),
      ncr: a => factorial(Math.round(a[0])) / (factorial(Math.round(a[1])) * factorial(Math.round(a[0] - a[1]))),
      npr: a => factorial(Math.round(a[0])) / factorial(Math.round(a[0] - a[1])),
      deg: a => a[0] * 180 / Math.PI, rad: a => a[0] * Math.PI / 180,
      sum: a => a.reduce((s, x) => s + x, 0), avg: meanOf, mean: meanOf, median: medOf,
      variance: varOf, stdev: a => Math.sqrt(varOf(a)), range: a => Math.max(...a) - Math.min(...a),
      fv: a => a[0] * Math.pow(1 + (a[1] / 100) / (a[2] || 1), (a[2] || 1) * (a[3] || 1)),
      pv: a => a[0] / Math.pow(1 + (a[1] / 100) / (a[2] || 1), (a[2] || 1) * (a[3] || 1)),
      pmt: a => { const r = (a[1] / 100) / 12, n = (a[2] || 1) * 12; return r === 0 ? a[0] / n : a[0] * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1); },
      pct: a => (a[0] / a[1]) * 100, pctchg: a => ((a[1] - a[0]) / Math.abs(a[0])) * 100,
      if: a => (a[0] ? a[1] : a[2]), between: a => (a[0] >= a[1] && a[0] <= a[2]) ? 1 : 0,
      c2f: a => a[0] * 9 / 5 + 32, f2c: a => (a[0] - 32) * 5 / 9, c2k: a => a[0] + 273.15, k2c: a => a[0] - 273.15,
      km2mi: a => a[0] * 0.62137119, mi2km: a => a[0] * 1.609344, kg2lb: a => a[0] * 2.20462262, lb2kg: a => a[0] * 0.45359237
    };
    const CONSTS = { pi: Math.PI, e: Math.E, phi: (1 + Math.sqrt(5)) / 2, tau: Math.PI * 2, g: 9.80665, c0: 299792458 };

    function parseAdd() {
      let v = parseMul();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = next().t;
        const r = parseMul();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }
    function parseMul() {
      let v = parseUnary();
      while (peek() && (peek().t === '*' || peek().t === '/' || peek().t === '%')) {
        const op = next().t;
        const r = parseUnary();
        if (op === '/') { if (r === 0) throw new Error('Division by zero'); v /= r; }
        else if (op === '%') v %= r;
        else v *= r;
      }
      return v;
    }
    function parseUnary() {
      if (peek() && peek().t === '+') { next(); return parseUnary(); }
      if (peek() && peek().t === '-') { next(); return -parseUnary(); }
      return parsePow();
    }
    function parsePow() {
      let v = parsePostfix();
      if (peek() && peek().t === '^') {
        next();
        const r = parseUnary();
        v = Math.pow(v, r);
      }
      return v;
    }
    function parsePostfix() {
      let v = parsePrimary();
      while (peek() && peek().t === '!') { next(); v = factorial(v); }
      return v;
    }
    function parsePrimary() {
      const tk = peek();
      if (!tk) throw new Error('Unexpected end of expression');
      if (tk.t === 'num') { next(); return tk.v; }
      if (tk.t === '(') {
        next();
        const v = parseAdd();
        if (!peek() || peek().t !== ')') throw new Error('Missing closing parenthesis )');
        next();
        return v;
      }
      if (tk.t === 'id') {
        next();
        const name = tk.v.toLowerCase();
        if (peek() && peek().t === '(' && FNS[name]) {
          next();
          const args = [];
          if (!peek() || peek().t !== ')') {
            args.push(parseAdd());
            while (peek() && peek().t === ',') { next(); args.push(parseAdd()); }
          }
          if (!peek() || peek().t !== ')') throw new Error('Missing ) after ' + tk.v + '(');
          next();
          return FNS[name](args);
        }
        if (Object.prototype.hasOwnProperty.call(vars, tk.v)) return vars[tk.v];
        if (Object.prototype.hasOwnProperty.call(vars, name)) return vars[name];
        if (Object.prototype.hasOwnProperty.call(CONSTS, name)) return CONSTS[name];
        throw new Error('Unknown variable or function: ' + tk.v);
      }
      throw new Error('Unexpected token: ' + tk.v);
    }

    const res = parseAdd();
    if (p < toks.length) throw new Error('Unexpected input near: ' + toks[p].v);
    if (!Number.isFinite(res)) throw new Error('Result is not a finite number');
    return res;
  }

  // ---------------------------------------------------------------- symbolic polynomial (up to degree 2+)
  function polyAdd(a, b, s = 1) {
    const out = {};
    for (const k in a) out[k] = (out[k] || 0) + a[k];
    for (const k in b) out[k] = (out[k] || 0) + s * b[k];
    for (const k in out) if (nearZero(out[k])) delete out[k];
    return out;
  }
  function polyMul(a, b) {
    const out = {};
    for (const i in a) for (const j in b) {
      const d = Number(i) + Number(j);
      out[d] = (out[d] || 0) + a[i] * b[j];
    }
    for (const k in out) if (nearZero(out[k])) delete out[k];
    return out;
  }
  function polyDeg(p) {
    const ks = Object.keys(p).map(Number);
    return ks.length ? Math.max(...ks) : 0;
  }
  function polyFormat(p, v = 'x') {
    const ks = Object.keys(p).map(Number).sort((a, b) => b - a);
    if (!ks.length) return '0';
    let s = '';
    ks.forEach((d, idx) => {
      const c = p[d];
      const neg = c < 0;
      const ac = Math.abs(c);
      const sign = idx === 0 ? (neg ? '−' : '') : (neg ? ' − ' : ' + ');
      let term = '';
      if (d === 0) term = fmtNum(ac);
      else {
        const cs = Math.abs(ac - 1) < EPS ? '' : fmtNum(ac);
        term = cs + v + (d === 1 ? '' : (d === 2 ? '²' : '^' + d));
      }
      s += sign + term;
    });
    return s;
  }
  function parsePoly(expr, varName = 'x') {
    const toks = tokenize(expr);
    let p = 0;
    const peek = () => toks[p], next = () => toks[p++];
    function add() {
      let a = mul();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = next().t;
        a = polyAdd(a, mul(), op === '+' ? 1 : -1);
      }
      return a;
    }
    function mul() {
      let a = unary();
      while (peek() && (peek().t === '*' || peek().t === '/')) {
        const op = next().t;
        const b = unary();
        if (op === '*') a = polyMul(a, b);
        else {
          if (polyDeg(b) > 0 || !b[0]) throw new Error('Division by variable is not supported in polynomial solver');
          a = polyMul(a, { 0: 1 / b[0] });
        }
      }
      return a;
    }
    function unary() {
      if (peek() && peek().t === '+') { next(); return unary(); }
      if (peek() && peek().t === '-') { next(); return polyMul({ 0: -1 }, unary()); }
      return pow();
    }
    function pow() {
      let a = primary();
      if (peek() && peek().t === '^') {
        next();
        const b = unary();
        if (polyDeg(b) > 0) throw new Error('Variable exponents are not supported in polynomial solver');
        const exp = b[0] || 0;
        if (!Number.isInteger(exp) || exp < 0 || exp > 6) throw new Error('Exponent must be an integer 0..6');
        let r = { 0: 1 };
        for (let i = 0; i < exp; i++) r = polyMul(r, a);
        return r;
      }
      return a;
    }
    function primary() {
      const tk = peek();
      if (!tk) throw new Error('Incomplete expression');
      if (tk.t === 'num') { next(); return { 0: tk.v }; }
      if (tk.t === '(') {
        next();
        const a = add();
        if (!peek() || peek().t !== ')') throw new Error('Missing )');
        next();
        return a;
      }
      if (tk.t === 'id') {
        next();
        const id = tk.v.toLowerCase();
        if (id === varName.toLowerCase()) return { 1: 1 };
        if (id === 'pi') return { 0: Math.PI };
        if (id === 'e') return { 0: Math.E };
        throw new Error('Unexpected symbol "' + tk.v + '" (expected variable ' + varName + ')');
      }
      throw new Error('Unexpected token: ' + tk.v);
    }
    const res = add();
    if (p < toks.length) throw new Error('Unexpected input near: ' + toks[p].v);
    return res;
  }

  function detectVar(str) {
    const ids = (str.match(/[a-zA-Z]+/g) || []).map(s => s.toLowerCase()).filter(s => !['pi', 'e', 'sqrt', 'sin', 'cos', 'tan', 'log', 'ln'].includes(s));
    const uniq = Array.from(new Set(ids));
    return uniq[0] || 'x';
  }

  // ---------------------------------------------------------------- step-by-step equation solver
  function solveEquation(input) {
    const clean = String(input || '').trim();
    if (!clean.includes('=')) throw new Error('An equation needs an "=" sign (for example: 2x + 5 = 17)');
    const parts = clean.split('=');
    if (parts.length !== 2) throw new Error('Enter a single equation with one "=" sign');
    const v = detectVar(clean);
    const L = parsePoly(parts[0], v);
    const R = parsePoly(parts[1], v);
    const steps = [];
    steps.push({ title: 'Start with the equation', math: `${parts[0].trim()} = ${parts[1].trim()}` });
    const lStr = polyFormat(L, v), rStr = polyFormat(R, v);
    if (lStr !== parts[0].trim() || rStr !== parts[1].trim()) {
      steps.push({ title: 'Expand and simplify both sides', math: `${lStr} = ${rStr}` });
    }
    const P = polyAdd(L, R, -1);
    const deg = polyDeg(P);
    if (deg === 0) {
      const c = P[0] || 0;
      if (nearZero(c)) {
        steps.push({ title: 'Both sides are identical', math: '0 = 0 → Infinitely many solutions (all real numbers)' });
        return { kind: 'identity', variable: v, answer: `All real numbers (${v} ∈ ℝ)`, steps };
      }
      steps.push({ title: 'Simplify', math: `${fmtNum(c)} = 0 → Contradiction` });
      return { kind: 'none', variable: v, answer: 'No solution', steps };
    }
    if (deg === 1) {
      const a = P[1] || 0, b = P[0] || 0;
      steps.push({ title: `Collect ${v} terms on the left and constants on the right`, math: `${polyFormat({ 1: a }, v)} = ${fmtNum(-b)}` });
      const sol = -b / a;
      if (!nearZero(a - 1)) {
        steps.push({ title: `Divide both sides by ${fmtNum(a)}`, math: `${v} = ${fmtNum(-b)} / ${fmtNum(a)} = ${fmtNum(sol)}` });
      }
      const frac = toFraction(sol);
      const ans = frac && frac.d > 1 ? `${v} = ${frac.text}  (≈ ${fmtNum(sol)})` : `${v} = ${fmtNum(sol)}`;
      // verify
      const lv = evaluate(parts[0], { [v]: sol });
      const rv = evaluate(parts[1], { [v]: sol });
      steps.push({ title: 'Check the answer', math: `Left side = ${fmtNum(lv)}, Right side = ${fmtNum(rv)} ✔` });
      return { kind: 'linear', variable: v, solutions: [sol], answer: ans, steps };
    }
    if (deg === 2) {
      const a = P[2] || 0, b = P[1] || 0, c = P[0] || 0;
      steps.push({ title: 'Move all terms to one side (standard form ax² + bx + c = 0)', math: `${polyFormat(P, v)} = 0` });
      steps.push({ title: 'Identify coefficients', math: `a = ${fmtNum(a)},  b = ${fmtNum(b)},  c = ${fmtNum(c)}` });
      const disc = b * b - 4 * a * c;
      steps.push({ title: 'Compute the discriminant Δ = b² − 4ac', math: `Δ = (${fmtNum(b)})² − 4(${fmtNum(a)})(${fmtNum(c)}) = ${fmtNum(disc)}` });
      if (disc > EPS) {
        const sD = Math.sqrt(disc);
        const x1 = (-b + sD) / (2 * a), x2 = (-b - sD) / (2 * a);
        steps.push({ title: 'Apply the quadratic formula: x = (−b ± √Δ) / (2a)', math: `${v} = (${fmtNum(-b)} ± √${fmtNum(disc)}) / ${fmtNum(2 * a)}` });
        const f1 = toFraction(x1), f2 = toFraction(x2);
        const s1 = f1 && f1.d > 1 ? `${f1.text} (${fmtNum(x1)})` : fmtNum(x1);
        const s2 = f2 && f2.d > 1 ? `${f2.text} (${fmtNum(x2)})` : fmtNum(x2);
        steps.push({ title: 'Two real solutions', math: `${v}₁ = ${s1},   ${v}₂ = ${s2}` });
        return { kind: 'quadratic', variable: v, solutions: [x1, x2], answer: `${v} = ${s1}  or  ${v} = ${s2}`, steps };
      } else if (nearZero(disc)) {
        const x0 = -b / (2 * a);
        const f0 = toFraction(x0);
        const s0 = f0 && f0.d > 1 ? `${f0.text} (${fmtNum(x0)})` : fmtNum(x0);
        steps.push({ title: 'Δ = 0 → one repeated real root: x = −b / (2a)', math: `${v} = ${s0}` });
        return { kind: 'quadratic', variable: v, solutions: [x0], answer: `${v} = ${s0} (double root)`, steps };
      } else {
        const real = -b / (2 * a), imag = Math.sqrt(-disc) / Math.abs(2 * a);
        steps.push({ title: 'Δ < 0 → two complex conjugate roots', math: `${v} = ${fmtNum(real)} ± ${fmtNum(imag)}i` });
        return { kind: 'complex', variable: v, answer: `${v} = ${fmtNum(real)} ± ${fmtNum(imag)}i`, steps };
      }
    }
    throw new Error(`Degree ${deg} polynomials are beyond the step-by-step solver (supports linear and quadratic equations).`);
  }

  // ---------------------------------------------------------------- factor quadratic
  function factorPoly(input) {
    const v = detectVar(input);
    const P = parsePoly(input, v);
    const deg = polyDeg(P);
    const steps = [{ title: 'Simplified expression', math: polyFormat(P, v) }];
    if (deg < 2) return { answer: polyFormat(P, v), steps };
    if (deg > 2) throw new Error('Factoring currently supports quadratic expressions (degree 2).');
    const a = P[2] || 0, b = P[1] || 0, c = P[0] || 0;
    const disc = b * b - 4 * a * c;
    if (disc < -EPS) {
      steps.push({ title: 'Check discriminant Δ = b² − 4ac', math: `Δ = ${fmtNum(disc)} < 0 → irreducible over the real numbers` });
      return { answer: polyFormat(P, v) + ' (prime over ℝ)', steps };
    }
    const r1 = (-b + Math.sqrt(Math.max(0, disc))) / (2 * a);
    const r2 = (-b - Math.sqrt(Math.max(0, disc))) / (2 * a);
    const fmtFactor = (root) => {
      if (nearZero(root)) return v;
      const fr = toFraction(root);
      if (fr && fr.d > 1) {
        const s = fr.n > 0 ? ` − ${fr.n}` : ` + ${-fr.n}`;
        return `(${fr.d}${v}${s})`;
      }
      return root > 0 ? `(${v} − ${fmtNum(root)})` : `(${v} + ${fmtNum(-root)})`;
    };
    const f1 = toFraction(r1), f2 = toFraction(r2);
    let lead = a;
    if (f1 && f1.d > 1) lead /= f1.d;
    if (f2 && f2.d > 1) lead /= f2.d;
    const leadStr = nearZero(lead - 1) ? '' : (nearZero(lead + 1) ? '−' : fmtNum(lead));
    const factored = nearZero(r1 - r2) ? `${leadStr}${fmtFactor(r1)}²` : `${leadStr}${fmtFactor(r1)}${fmtFactor(r2)}`;
    steps.push({ title: 'Find roots using Δ = b² − 4ac', math: `Δ = ${fmtNum(disc)}, roots: ${fmtNum(r1)} and ${fmtNum(r2)}` });
    steps.push({ title: 'Write in factored form', math: factored });
    return { answer: factored, steps };
  }

  // ---------------------------------------------------------------- 2x2 system of equations
  function solveSystem(eq1, eq2) {
    const parseLinXY = (eq) => {
      const parts = eq.split('=');
      if (parts.length !== 2) throw new Error('Each equation needs an "=" sign');
      const evalAt = (x, y) => evaluate(parts[0], { x, y }) - evaluate(parts[1], { x, y });
      const c = evalAt(0, 0);
      const a = evalAt(1, 0) - c;
      const b = evalAt(0, 1) - c;
      return { a, b, rhs: -c };
    };
    const e1 = parseLinXY(eq1), e2 = parseLinXY(eq2);
    const steps = [
      { title: 'Standard form (ax + by = c)', math: `1) ${fmtNum(e1.a)}x + ${fmtNum(e1.b)}y = ${fmtNum(e1.rhs)}\n2) ${fmtNum(e2.a)}x + ${fmtNum(e2.b)}y = ${fmtNum(e2.rhs)}` }
    ];
    const D = e1.a * e2.b - e2.a * e1.b;
    const Dx = e1.rhs * e2.b - e2.rhs * e1.b;
    const Dy = e1.a * e2.rhs - e2.a * e1.rhs;
    steps.push({ title: 'Determinant D = a₁b₂ − a₂b₁', math: `D = (${fmtNum(e1.a)})(${fmtNum(e2.b)}) − (${fmtNum(e2.a)})(${fmtNum(e1.b)}) = ${fmtNum(D)}` });
    if (nearZero(D)) {
      const same = nearZero(Dx) && nearZero(Dy);
      return { answer: same ? 'Infinitely many solutions (same line)' : 'No solution (parallel lines)', steps };
    }
    const x = Dx / D, y = Dy / D;
    steps.push({ title: 'Solve for x and y (Cramer’s rule)', math: `x = ${fmtNum(Dx)} / ${fmtNum(D)} = ${fmtNum(x)}\ny = ${fmtNum(Dy)} / ${fmtNum(D)} = ${fmtNum(y)}` });
    return { answer: `x = ${fmtNum(x)},  y = ${fmtNum(y)}`, x, y, steps };
  }

  // ---------------------------------------------------------------- formula library
  const FORMULAS = [
    // Algebra
    { id: 'quad', cat: 'Algebra', name: 'Quadratic Formula', eq: 'x = (−b ± √(b² − 4ac)) / (2a)', desc: 'Finds the roots of ax² + bx + c = 0.',
      vars: [['a', 'Coefficient a', 1], ['b', 'Coefficient b', -5], ['c', 'Coefficient c', 6]],
      run: ({ a, b, c }) => {
        if (!a) return 'a cannot be 0';
        const d = b * b - 4 * a * c;
        if (d < 0) return `Δ = ${fmtNum(d)} → x = ${fmtNum(-b / (2 * a))} ± ${fmtNum(Math.sqrt(-d) / Math.abs(2 * a))}i`;
        const x1 = (-b + Math.sqrt(d)) / (2 * a), x2 = (-b - Math.sqrt(d)) / (2 * a);
        return `Δ = ${fmtNum(d)} → x₁ = ${fmtNum(x1)},  x₂ = ${fmtNum(x2)}`;
      }
    },
    { id: 'slope', cat: 'Algebra', name: 'Slope & Line Equation', eq: 'm = (y₂ − y₁) / (x₂ − x₁)', desc: 'Slope, y-intercept, and line equation through two points.',
      vars: [['x1', 'x₁', 1], ['y1', 'y₁', 2], ['x2', 'x₂', 5], ['y2', 'y₂', 10]],
      run: ({ x1, y1, x2, y2 }) => {
        if (nearZero(x2 - x1)) return `Vertical line: x = ${fmtNum(x1)} (slope undefined)`;
        const m = (y2 - y1) / (x2 - x1), b = y1 - m * x1;
        return `Slope m = ${fmtNum(m)}  |  y = ${fmtNum(m)}x ${b >= 0 ? '+ ' + fmtNum(b) : '− ' + fmtNum(-b)}`;
      }
    },
    { id: 'dist', cat: 'Algebra', name: 'Distance & Midpoint', eq: 'd = √((x₂ − x₁)² + (y₂ − y₁)²)', desc: 'Distance and midpoint between (x₁, y₁) and (x₂, y₂).',
      vars: [['x1', 'x₁', 0], ['y1', 'y₁', 0], ['x2', 'x₂', 3], ['y2', 'y₂', 4]],
      run: ({ x1, y1, x2, y2 }) => {
        const d = Math.hypot(x2 - x1, y2 - y1);
        return `Distance d = ${fmtNum(d)}  |  Midpoint = (${fmtNum((x1 + x2) / 2)}, ${fmtNum((y1 + y2) / 2)})`;
      }
    },
    { id: 'pct', cat: 'Algebra', name: 'Percentage Change', eq: '% change = ((new − old) / |old|) × 100', desc: 'Percent increase or decrease from an old value to a new value.',
      vars: [['oldv', 'Old value', 80], ['newv', 'New value', 100]],
      run: ({ oldv, newv }) => {
        if (!oldv) return 'Old value cannot be 0';
        const p = ((newv - oldv) / Math.abs(oldv)) * 100;
        return `${p >= 0 ? '+' : ''}${fmtNum(p)}%  (difference: ${fmtNum(newv - oldv)})`;
      }
    },
    // Geometry
    { id: 'pyth', cat: 'Geometry', name: 'Pythagorean Theorem', eq: 'c = √(a² + b²)', desc: 'Hypotenuse of a right triangle from legs a and b.',
      vars: [['a', 'Leg a', 3], ['b', 'Leg b', 4]],
      run: ({ a, b }) => `Hypotenuse c = ${fmtNum(Math.hypot(a, b))}  |  Area = ${fmtNum(0.5 * a * b)}`
    },
    { id: 'circle', cat: 'Geometry', name: 'Circle Area & Circumference', eq: 'A = πr²,   C = 2πr', desc: 'Area, circumference, and diameter from radius r.',
      vars: [['r', 'Radius r', 5]],
      run: ({ r }) => `Area = ${fmtNum(Math.PI * r * r)}  |  Circumference = ${fmtNum(2 * Math.PI * r)}  |  Diameter = ${fmtNum(2 * r)}`
    },
    { id: 'tri', cat: 'Geometry', name: 'Triangle Area (Heron’s)', eq: 'A = √(s(s−a)(s−b)(s−c))', desc: 'Area of any triangle from its three side lengths a, b, c.',
      vars: [['a', 'Side a', 3], ['b', 'Side b', 4], ['c', 'Side c', 5]],
      run: ({ a, b, c }) => {
        const s = (a + b + c) / 2;
        const v = s * (s - a) * (s - b) * (s - c);
        if (v < 0) return 'Not a valid triangle (sum of two sides must exceed the third)';
        return `Area = ${fmtNum(Math.sqrt(v))}  |  Perimeter = ${fmtNum(a + b + c)}`;
      }
    },
    { id: 'sphere', cat: 'Geometry', name: 'Sphere Volume & Surface', eq: 'V = (4/3)πr³,   S = 4πr²', desc: 'Volume and surface area of a sphere.',
      vars: [['r', 'Radius r', 4]],
      run: ({ r }) => `Volume = ${fmtNum((4 / 3) * Math.PI * r * r * r)}  |  Surface area = ${fmtNum(4 * Math.PI * r * r)}`
    },
    { id: 'cyl', cat: 'Geometry', name: 'Cylinder Volume & Surface', eq: 'V = πr²h,   S = 2πr(r + h)', desc: 'Volume and total surface area of a right cylinder.',
      vars: [['r', 'Radius r', 3], ['h', 'Height h', 10]],
      run: ({ r, h }) => `Volume = ${fmtNum(Math.PI * r * r * h)}  |  Surface area = ${fmtNum(2 * Math.PI * r * (r + h))}`
    },
    // Trigonometry
    { id: 'lawcos', cat: 'Trigonometry', name: 'Law of Cosines', eq: 'c = √(a² + b² − 2ab cos C)', desc: 'Third side of a triangle given two sides and the included angle (degrees).',
      vars: [['a', 'Side a', 5], ['b', 'Side b', 7], ['C', 'Angle C (°)', 60]],
      run: ({ a, b, C }) => `Side c = ${fmtNum(Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(C * Math.PI / 180)))}`
    },
    { id: 'rtri', cat: 'Trigonometry', name: 'Right Triangle Trig', eq: 'opp = h·sin(θ),  adj = h·cos(θ)', desc: 'Opposite and adjacent sides from hypotenuse and angle (degrees).',
      vars: [['h', 'Hypotenuse', 10], ['deg', 'Angle θ (°)', 30]],
      run: ({ h, deg }) => {
        const r = deg * Math.PI / 180;
        return `Opposite = ${fmtNum(h * Math.sin(r))}  |  Adjacent = ${fmtNum(h * Math.cos(r))}`;
      }
    },
    // Physics
    { id: 'ohm', cat: 'Physics', name: 'Ohm’s Law & Power', eq: 'V = I·R,   P = V·I', desc: 'Voltage and electrical power from current (A) and resistance (Ω).',
      vars: [['I', 'Current I (A)', 2], ['R', 'Resistance R (Ω)', 12]],
      run: ({ I, R }) => `Voltage V = ${fmtNum(I * R)} V  |  Power P = ${fmtNum(I * I * R)} W`
    },
    { id: 'kin', cat: 'Physics', name: 'Kinematics (Distance)', eq: 'd = v₀t + ½at²', desc: 'Distance traveled and final velocity under constant acceleration.',
      vars: [['v0', 'Initial velocity v₀ (m/s)', 0], ['a', 'Acceleration a (m/s²)', 9.81], ['t', 'Time t (s)', 3]],
      run: ({ v0, a, t }) => `Distance d = ${fmtNum(v0 * t + 0.5 * a * t * t)} m  |  Final velocity v = ${fmtNum(v0 + a * t)} m/s`
    },
    { id: 'ke', cat: 'Physics', name: 'Kinetic Energy', eq: 'KE = ½mv²', desc: 'Kinetic energy in joules from mass (kg) and velocity (m/s).',
      vars: [['m', 'Mass m (kg)', 10], ['v', 'Velocity v (m/s)', 5]],
      run: ({ m, v }) => `KE = ${fmtNum(0.5 * m * v * v)} J  |  Momentum p = ${fmtNum(m * v)} kg·m/s`
    },
    // Finance
    { id: 'comp', cat: 'Finance', name: 'Compound Interest', eq: 'A = P(1 + r/n)^(nt)', desc: 'Future value of an investment with compounding.',
      vars: [['P', 'Principal P ($)', 1000], ['r', 'Annual rate (%)', 5], ['n', 'Compounds/year', 12], ['t', 'Years t', 10]],
      run: ({ P, r, n, t }) => {
        const A = P * Math.pow(1 + (r / 100) / n, n * t);
        return `Final amount = $${fmtNum(A, 6)}  |  Interest earned = $${fmtNum(A - P, 6)}`;
      }
    },
    { id: 'loan', cat: 'Finance', name: 'Monthly Loan Payment', eq: 'M = P · r(1+r)^n / ((1+r)^n − 1)', desc: 'Fixed monthly payment for a loan.',
      vars: [['P', 'Loan amount ($)', 25000], ['apr', 'Annual rate (%)', 6.5], ['years', 'Term (years)', 5]],
      run: ({ P, apr, years }) => {
        const r = (apr / 100) / 12, n = years * 12;
        const M = r === 0 ? P / n : P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
        return `Monthly payment = $${fmtNum(M, 6)}  |  Total paid = $${fmtNum(M * n, 6)}  |  Total interest = $${fmtNum(M * n - P, 6)}`;
      }
    },
    // Statistics
    { id: 'stats', cat: 'Statistics', name: 'Mean, Median & Std Dev', eq: 'μ = Σx / n,   σ = √(Σ(x−μ)² / n)', desc: 'Summary statistics for a comma-separated list of numbers.',
      vars: [['list', 'Numbers (comma-separated)', '12, 15, 18, 22, 25, 28']],
      run: ({ list }) => {
        const nums = String(list).split(/[,\s]+/).map(Number).filter(Number.isFinite);
        if (!nums.length) return 'Enter at least one number';
        nums.sort((a, b) => a - b);
        const n = nums.length, sum = nums.reduce((a, b) => a + b, 0), mean = sum / n;
        const med = n % 2 ? nums[(n - 1) / 2] : (nums[n / 2 - 1] + nums[n / 2]) / 2;
        const varPop = nums.reduce((a, x) => a + (x - mean) ** 2, 0) / n;
        return `n = ${n}  |  Sum = ${fmtNum(sum)}  |  Mean = ${fmtNum(mean)}  |  Median = ${fmtNum(med)}  |  Std Dev (σ) = ${fmtNum(Math.sqrt(varPop))}  |  Min/Max = ${fmtNum(nums[0])} / ${fmtNum(nums[n - 1])}`;
      }
    },
    { id: 'zscore', cat: 'Statistics', name: 'Z-Score', eq: 'z = (x − μ) / σ', desc: 'How many standard deviations a value x is from the mean.',
      vars: [['x', 'Value x', 85], ['mu', 'Mean μ', 75], ['sig', 'Std Dev σ', 5]],
      run: ({ x, mu, sig }) => sig ? `z = ${fmtNum((x - mu) / sig)} σ` : 'σ cannot be 0'
    },
    { id: 'comb', cat: 'Statistics', name: 'Combinations & Permutations', eq: 'C(n,r) = n! / (r!(n−r)!),   P(n,r) = n! / (n−r)!', desc: 'Ways to choose r items from n items (order ignored vs. order matters).',
      vars: [['n', 'Total n', 10], ['r', 'Choose r', 3]],
      run: ({ n, r }) => {
        if (r < 0 || r > n) return 'Requires 0 ≤ r ≤ n';
        const c = factorial(Math.round(n)) / (factorial(Math.round(r)) * factorial(Math.round(n - r)));
        const p = factorial(Math.round(n)) / factorial(Math.round(n - r));
        return `Combinations nCr = ${fmtNum(c)}  |  Permutations nPr = ${fmtNum(p)}`;
      }
    },
    // More Geometry & Trig
    { id: 'cone', cat: 'Geometry', name: 'Cone Volume & Surface', eq: 'V = (1/3)πr²h,   S = πr(r + √(h²+r²))', desc: 'Volume and total surface area of a right circular cone.',
      vars: [['r', 'Radius r', 3], ['h', 'Height h', 8]],
      run: ({ r, h }) => `Volume = ${fmtNum((1 / 3) * Math.PI * r * r * h)}  |  Surface = ${fmtNum(Math.PI * r * (r + Math.hypot(r, h)))}`
    },
    { id: 'trap', cat: 'Geometry', name: 'Trapezoid Area', eq: 'A = ½(a + b) · h', desc: 'Area of a trapezoid from parallel bases a, b and height h.',
      vars: [['a', 'Base a', 6], ['b', 'Base b', 10], ['h', 'Height h', 4]],
      run: ({ a, b, h }) => `Area = ${fmtNum(0.5 * (a + b) * h)}`
    },
    { id: 'arc', cat: 'Trigonometry', name: 'Arc Length & Sector Area', eq: 'L = rθ,   A = ½r²θ', desc: 'Arc length and slice area of a circle sector from radius and angle (degrees).',
      vars: [['r', 'Radius r', 10], ['deg', 'Angle (°)', 45]],
      run: ({ r, deg }) => { const rad = deg * Math.PI / 180; return `Arc length = ${fmtNum(r * rad)}  |  Sector area = ${fmtNum(0.5 * r * r * rad)}`; }
    },
    // More Physics & Electronics
    { id: 'parres', cat: 'Physics', name: 'Resistors in Parallel', eq: '1/R = 1/R₁ + 1/R₂', desc: 'Combined resistance of two resistors wired in parallel (Ω).',
      vars: [['r1', 'R₁ (Ω)', 100], ['r2', 'R₂ (Ω)', 200]],
      run: ({ r1, r2 }) => (r1 + r2) ? `Parallel R = ${fmtNum((r1 * r2) / (r1 + r2))} Ω  |  Series R = ${fmtNum(r1 + r2)} Ω` : 'Invalid resistance'
    },
    { id: 'force', cat: 'Physics', name: 'Force, Work & Power', eq: 'F = m·a,   W = F·d,   P = W / t', desc: 'Newton’s second law, mechanical work (J), and power (W).',
      vars: [['m', 'Mass m (kg)', 20], ['a', 'Accel a (m/s²)', 2], ['d', 'Distance d (m)', 10], ['t', 'Time t (s)', 5]],
      run: ({ m, a, d, t }) => { const F = m * a, W = F * d; return `Force = ${fmtNum(F)} N  |  Work = ${fmtNum(W)} J  |  Power = ${t ? fmtNum(W / t) + ' W' : '—'}`; }
    },
    { id: 'density', cat: 'Physics', name: 'Density, Mass & Volume', eq: 'ρ = m / V', desc: 'Density from mass and volume.',
      vars: [['m', 'Mass m', 500], ['V', 'Volume V', 250]],
      run: ({ m, V }) => V ? `Density ρ = ${fmtNum(m / V)}` : 'Volume cannot be 0'
    },
    { id: 'gas', cat: 'Physics', name: 'Ideal Gas Law', eq: 'P = nRT / V   (R = 8.3145)', desc: 'Pressure (kPa) from moles n, temperature T (K), and volume V (L).',
      vars: [['n', 'Moles n', 1], ['T', 'Temp T (K)', 298.15], ['V', 'Volume V (L)', 24.46]],
      run: ({ n, T, V }) => V ? `Pressure P = ${fmtNum((n * 8.3144626 * T) / V)} kPa  (${fmtNum(((n * 8.3144626 * T) / V) / 101.325)} atm)` : 'V cannot be 0'
    },
    { id: 'wave', cat: 'Physics', name: 'Wave Speed & Frequency', eq: 'v = f · λ', desc: 'Wave speed from frequency (Hz) and wavelength (m).',
      vars: [['f', 'Frequency f (Hz)', 440], ['lam', 'Wavelength λ (m)', 0.78]],
      run: ({ f, lam }) => `Speed v = ${fmtNum(f * lam)} m/s  |  Period T = ${f ? fmtNum(1 / f) + ' s' : '—'}`
    },
    // More Finance & Business
    { id: 'margin', cat: 'Finance', name: 'Markup & Profit Margin', eq: 'Margin = (Price − Cost) / Price', desc: 'Profit, gross margin %, and markup % from cost and selling price.',
      vars: [['cost', 'Cost ($)', 40], ['price', 'Selling Price ($)', 65]],
      run: ({ cost, price }) => `Profit = $${fmtNum(price - cost)}  |  Margin = ${price ? fmtNum(((price - cost) / price) * 100) : 0}%  |  Markup = ${cost ? fmtNum(((price - cost) / cost) * 100) : 0}%`
    },
    { id: 'breakeven', cat: 'Finance', name: 'Break-Even Units', eq: 'Units = Fixed Costs / (Price − Variable Cost)', desc: 'How many units you must sell to cover fixed costs.',
      vars: [['fixed', 'Fixed costs ($)', 5000], ['price', 'Unit price ($)', 50], ['vcost', 'Unit cost ($)', 30]],
      run: ({ fixed, price, vcost }) => (price > vcost) ? `Break-even = ${fmtNum(Math.ceil(fixed / (price - vcost)))} units  (Revenue: $${fmtNum(Math.ceil(fixed / (price - vcost)) * price)})` : 'Price must exceed variable cost'
    },
    { id: 'roi', cat: 'Finance', name: 'ROI & Rule of 72', eq: 'ROI = (Gain − Cost) / Cost × 100,   Years ≈ 72 / r', desc: 'Return on investment and approximate years to double at annual rate r%.',
      vars: [['cost', 'Invested ($)', 2000], ['val', 'Final Value ($)', 2650], ['r', 'Annual rate (%)', 8]],
      run: ({ cost, val, r }) => `ROI = ${cost ? fmtNum(((val - cost) / cost) * 100) : 0}%  |  Rule of 72: doubles in ~${r ? fmtNum(72 / r) : '—'} yrs`
    },
    // Everyday / Practical
    { id: 'tip', cat: 'Everyday', name: 'Tip & Bill Split', eq: 'Per person = Bill × (1 + Tip/100) / People', desc: 'Tip amount, grand total, and equal split per person.',
      vars: [['bill', 'Bill ($)', 84], ['tip', 'Tip (%)', 18], ['ppl', 'People', 3]],
      run: ({ bill, tip, ppl }) => { const t = bill * (tip / 100), tot = bill + t; return `Tip = $${fmtNum(t, 5)}  |  Total = $${fmtNum(tot, 5)}  |  Each = $${ppl ? fmtNum(tot / ppl, 5) : '—'}`; }
    },
    { id: 'bmi', cat: 'Everyday', name: 'BMI (Body Mass Index)', eq: 'BMI = weight(kg) / height(m)²', desc: 'Body Mass Index from weight in kg and height in cm.',
      vars: [['kg', 'Weight (kg)', 72], ['cm', 'Height (cm)', 175]],
      run: ({ kg, cm }) => { if (!cm) return 'Enter height'; const m = cm / 100, b = kg / (m * m); const cat = b < 18.5 ? 'Underweight' : b < 25 ? 'Normal' : b < 30 ? 'Overweight' : 'Obese'; return `BMI = ${fmtNum(b, 4)} (${cat})`; }
    },
    { id: 'mpg', cat: 'Everyday', name: 'Fuel Economy & Trip Cost', eq: 'Cost = (Distance / MPG) × Price', desc: 'Gallons needed and estimated fuel cost for a trip.',
      vars: [['dist', 'Distance (mi)', 240], ['mpg', 'MPG', 30], ['gas', 'Gas ($/gal)', 3.60]],
      run: ({ dist, mpg, gas }) => mpg ? `Fuel = ${fmtNum(dist / mpg, 4)} gal  |  Trip cost = $${fmtNum((dist / mpg) * gas, 5)}` : 'Enter MPG'
    },
    // Lean / Six Sigma Operations
    { id: 'takt', cat: 'Lean / Ops', name: 'Takt Time', eq: 'Takt = Available Time / Customer Demand', desc: 'Required pace of production to meet customer demand.',
      vars: [['avail', 'Available time (min)', 450], ['dem', 'Customer demand (units)', 150]],
      run: ({ avail, dem }) => dem ? `Takt Time = ${fmtNum(avail / dem, 4)} min/unit  (${fmtNum((avail / dem) * 60, 4)} sec/unit)` : 'Demand must be > 0'
    },
    { id: 'oee', cat: 'Lean / Ops', name: 'OEE (Overall Equipment Effectiveness)', eq: 'OEE = Availability × Performance × Quality', desc: 'World-class manufacturing benchmark (~85%+). Enter each factor as %.',
      vars: [['avail', 'Availability (%)', 90], ['perf', 'Performance (%)', 95], ['qual', 'Quality (%)', 98]],
      run: ({ avail, perf, qual }) => {
        const oee = (avail / 100) * (perf / 100) * (qual / 100) * 100;
        const rating = oee >= 85 ? 'World-class' : oee >= 65 ? 'Typical' : 'Needs improvement';
        return `OEE = ${fmtNum(oee, 4)}%  (${rating})`;
      }
    },
    { id: 'little', cat: 'Lean / Ops', name: 'Little’s Law (WIP & Lead Time)', eq: 'Lead Time = WIP / Throughput', desc: 'Relationship between Work-In-Progress (WIP), throughput rate, and average lead time.',
      vars: [['wip', 'Work in progress (items)', 24], ['rate', 'Throughput (items/day)', 6]],
      run: ({ wip, rate }) => rate ? `Avg Lead Time = ${fmtNum(wip / rate, 4)} days  |  Throughput = ${fmtNum(rate)} items/day` : 'Throughput must be > 0'
    },
    { id: 'dpmo', cat: 'Lean / Ops', name: 'Six Sigma DPMO & Yield', eq: 'DPMO = (Defects / (Units × Opps)) × 1,000,000', desc: 'Defects Per Million Opportunities, defect rate %, and process yield.',
      vars: [['defects', 'Defects', 12], ['units', 'Units produced', 1000], ['opps', 'Opportunities/unit', 5]],
      run: ({ defects, units, opps }) => {
        const tot = units * opps;
        if (!tot) return 'Units and opportunities must be > 0';
        const dpmo = (defects / tot) * 1e6;
        const yld = (1 - defects / tot) * 100;
        const sig = dpmo <= 3.4 ? '6σ' : dpmo <= 233 ? '5σ' : dpmo <= 6210 ? '4σ' : dpmo <= 66807 ? '3σ' : dpmo <= 308538 ? '2σ' : '< 2σ';
        return `DPMO = ${fmtNum(dpmo, 5)}  |  Yield = ${fmtNum(yld, 5)}%  |  Approx. ${sig}`;
      }
    },
    { id: 'cycle', cat: 'Lean / Ops', name: 'Cycle Time & Shift Capacity', eq: 'Capacity = Available Time / Cycle Time', desc: 'Maximum output per shift and line balance utilization vs. Takt.',
      vars: [['avail', 'Shift time (min)', 480], ['ct', 'Cycle time (min/unit)', 2.5], ['takt', 'Takt time (min/unit)', 3.0]],
      run: ({ avail, ct, takt }) => ct ? `Max capacity = ${fmtNum(Math.floor(avail / ct))} units/shift  |  Load = ${takt ? fmtNum((ct / takt) * 100, 4) + '% of Takt' : '—'}` : 'Cycle time must be > 0'
    }
  ];

  const FN_DOCS = [
    ['Core & Roots', [
      ['sqrt(x)', 'Square root'], ['cbrt(x)', 'Cube root'], ['root(x, n)', 'nth root of x'],
      ['abs(x)', 'Absolute value'], ['pow(x, y)', 'x to the power y'], ['hypot(a, b)', '√(a² + b²)'],
      ['round(x, d)', 'Round to d decimals'], ['floor(x)', 'Round down'], ['ceil(x)', 'Round up'],
      ['clamp(x, lo, hi)', 'Keep x between lo & hi'], ['lerp(a, b, t)', 'Blend a to b by t (0–1)'], ['mod(a, b)', 'Positive remainder']
    ]],
    ['Trig & Logs', [
      ['sin(x) / cos(x) / tan(x)', 'Trig functions'], ['asin(x) / acos(x) / atan(x)', 'Inverse trig'],
      ['log(x) / log(x, b)', 'Base-10 or base-b log'], ['ln(x)', 'Natural log'], ['exp(x)', 'e^x'],
      ['deg(r) / rad(d)', 'Convert radians ↔ degrees']
    ]],
    ['Statistics & Counting', [
      ['sum(a, b, …)', 'Sum of values'], ['avg(a, b, …)', 'Average / mean'], ['median(a, b, …)', 'Middle value'],
      ['stdev(a, b, …)', 'Standard deviation'], ['variance(a, b, …)', 'Population variance'],
      ['min(a, b, …) / max(a, b, …)', 'Smallest / largest'], ['gcd(a, b) / lcm(a, b)', 'Greatest common factor / LCM'],
      ['nCr(n, r) / nPr(n, r)', 'Combinations / permutations']
    ]],
    ['Finance, Logic & Units', [
      ['fv(P, r%, n, t)', 'Compound future value'], ['pv(FV, r%, n, t)', 'Present value'], ['pmt(P, apr%, yrs)', 'Monthly loan payment'],
      ['pct(part, whole)', 'Percentage of whole'], ['pctchg(old, new)', '% change'],
      ['if(cond, a, b)', 'If cond ≠ 0 then a else b'], ['between(x, lo, hi)', '1 if lo ≤ x ≤ hi else 0'],
      ['c2f(c) / f2c(f)', '°C ↔ °F'], ['km2mi(x) / mi2km(x)', 'km ↔ miles'], ['kg2lb(x) / lb2kg(x)', 'kg ↔ pounds']
    ]]
  ];

  // ---------------------------------------------------------------- built-in math concept guides (offline)
  const GUIDES = [
    { keys: ['quadratic', 'parabola', 'discriminant', 'ax^2'], title: 'How to solve a quadratic equation (ax² + bx + c = 0)',
      body: '1. Move all terms to one side so it equals 0.\n2. Identify a (coeff of x²), b (coeff of x), and c (constant).\n3. Try factoring first: find two numbers that multiply to a·c and add to b.\n4. Or use the Quadratic Formula: x = (−b ± √(b² − 4ac)) / (2a).\n5. The discriminant Δ = b² − 4ac tells you the roots: Δ > 0 gives 2 real roots, Δ = 0 gives 1 repeated root, Δ < 0 gives 2 complex roots.',
      example: 'x^2 - 5x + 6 = 0' },
    { keys: ['linear', 'isolate', 'solve for x', 'one variable'], title: 'How to solve a linear equation (ax + b = c)',
      body: '1. Expand any parentheses (distribute).\n2. Combine like terms on each side.\n3. Add or subtract terms so all x terms are on one side and constants on the other.\n4. Divide both sides by the coefficient of x.\n5. Plug your answer back in to check!',
      example: '3(x - 2) = x + 8' },
    { keys: ['pythagorean', 'hypotenuse', 'right triangle'], title: 'Pythagorean Theorem (a² + b² = c²)',
      body: 'In any right triangle, the square of the hypotenuse c (the side opposite the 90° angle) equals the sum of the squares of the other two legs a and b.\n• Find hypotenuse: c = √(a² + b²)\n• Find a leg: a = √(c² − b²)',
      example: 'sqrt(3^2 + 4^2)' },
    { keys: ['order of operations', 'pemdas', 'bodmas'], title: 'Order of Operations (PEMDAS / BODMAS)',
      body: '1. Parentheses / Brackets: ( )\n2. Exponents / Orders: x², √x\n3. Multiplication & Division (left to right)\n4. Addition & Subtraction (left to right)',
      example: '2 + 3 * (4^2 - 6) / 5' },
    { keys: ['slope', 'y=mx+b', 'intercept'], title: 'Slope-Intercept Form (y = mx + b)',
      body: '• m is the slope = (y₂ − y₁) / (x₂ − x₁) = rise / run.\n• b is the y-intercept (where the line crosses the y-axis, at x = 0).\n• Parallel lines have equal slopes; perpendicular lines have slopes that multiply to −1.',
      example: '(10 - 2) / (5 - 1)' },
    { keys: ['percent', 'percentage'], title: 'Working with Percentages',
      body: '• "X% of Y" = (X / 100) × Y\n• "X is what % of Y?" = (X / Y) × 100\n• "% change from old to new" = ((new − old) / |old|) × 100',
      example: '15 / 100 * 240' },
    { keys: ['logarithm', 'log', 'ln', 'exponent'], title: 'Exponents & Logarithms',
      body: '• log_b(x) = y means b^y = x.\n• log(x) usually means base 10; ln(x) means natural log (base e ≈ 2.71828).\n• Key rules: log(ab) = log(a) + log(b),  log(a/b) = log(a) − log(b),  log(a^k) = k·log(a).',
      example: 'log(1000)' },
    { keys: ['factor', 'factoring', 'foil'], title: 'Factoring & Expanding (FOIL)',
      body: '• FOIL (a + b)(c + d) = ac + ad + bc + bd.\n• Difference of squares: a² − b² = (a − b)(a + b).\n• Perfect square: (a ± b)² = a² ± 2ab + b².\n• Trinomial x² + bx + c = (x + p)(x + q) where p + q = b and p·q = c.',
      example: 'factor x^2 - 9' }
  ];

  // ---------------------------------------------------------------- plain-English math helper
  function askOffline(raw) {
    const q = String(raw || '').trim();
    if (!q) return { title: 'Ask a math question', answer: 'Type an equation, expression, or question like "solve 3x + 7 = 22", "factor x^2 - 9", "what is 18% of 250", or "how to solve quadratic equations".' };
    const low = q.toLowerCase();

    // 1. Percentage questions: "what is 15% of 240"
    let m = low.match(/([\d.]+)\s*%\s*of\s*([\d.]+)/);
    if (m) {
      const p = Number(m[1]), v = Number(m[2]), res = (p / 100) * v;
      return {
        title: `${p}% of ${v}`,
        answer: fmtNum(res),
        steps: [
          { title: 'Convert percentage to a decimal', math: `${p}% = ${p} / 100 = ${fmtNum(p / 100)}` },
          { title: 'Multiply by the number', math: `${fmtNum(p / 100)} × ${v} = ${fmtNum(res)}` }
        ]
      };
    }
    // 2. "X is what percent of Y"
    m = low.match(/([\d.]+)\s+is\s+what\s+(?:percent|%)\s+of\s+([\d.]+)/);
    if (m) {
      const a = Number(m[1]), b = Number(m[2]), res = (a / b) * 100;
      return {
        title: `${a} as a percentage of ${b}`,
        answer: `${fmtNum(res)}%`,
        steps: [{ title: 'Divide and multiply by 100', math: `(${a} / ${b}) × 100 = ${fmtNum(res)}%` }]
      };
    }
    // 3. Prime factors
    m = low.match(/prime\s+factors?\s+(?:of\s+)?(\d+)/);
    if (m) {
      const n = Number(m[1]), pf = primeFactors(n);
      return { title: `Prime factorization of ${n}`, answer: pf.join(' × '), steps: [{ title: 'Divide repeatedly by smallest prime factors', math: `${n} = ${pf.join(' × ')}` }] };
    }
    // 4. GCF / LCM
    m = low.match(/\b(gcf|gcd|lcm)\b[^\d]*(\d+)[^\d]+(\d+)/);
    if (m) {
      const fn = m[1], a = Number(m[2]), b = Number(m[3]);
      const res = fn === 'lcm' ? lcm(a, b) : gcd(a, b);
      return { title: `${fn.toUpperCase()}(${a}, ${b})`, answer: String(res), steps: [{ title: 'Prime factorizations', math: `${a} = ${primeFactors(a).join(' × ')}\n${b} = ${primeFactors(b).join(' × ')}` }, { title: 'Result', math: `${fn.toUpperCase()}(${a}, ${b}) = ${res}` }] };
    }
    // 5. Factor command
    m = q.match(/^factor\s+(.+)$/i);
    if (m) {
      const r = factorPoly(m[1]);
      return { title: `Factor ${m[1]}`, answer: r.answer, steps: r.steps };
    }
    // 6. Solve equation (explicit "solve ..." or contains "=")
    const eqText = q.replace(/^solve\s+/i, '');
    if (eqText.includes('=')) {
      if (eqText.includes(';')) {
        const [e1, e2] = eqText.split(';');
        const r = solveSystem(e1, e2);
        return { title: 'System of equations', answer: r.answer, steps: r.steps };
      }
      const r = solveEquation(eqText);
      return { title: `Solve ${eqText}`, answer: r.answer, steps: r.steps };
    }
    // 7. Concept guide match
    for (const g of GUIDES) {
      if (g.keys.some(k => low.includes(k))) {
        return { title: g.title, answer: g.body, example: g.example };
      }
    }
    // 8. Try evaluating as math expression
    try {
      const val = evaluate(q, {}, true);
      const fr = toFraction(val);
      return {
        title: `Evaluate ${q}`,
        answer: fr && fr.d > 1 ? `${fmtNum(val)}  (fraction: ${fr.text})` : fmtNum(val),
        steps: [{ title: 'Result', math: `${q} = ${fmtNum(val)}` }]
      };
    } catch (e) {
      return {
        title: 'Not recognized offline',
        answer: 'Try an equation like "2x + 5 = 17", "x^2 - 5x + 6 = 0", "factor x^2 - 9", "15% of 240", "gcf 48 180", or a topic like "quadratic", "slope", or "pythagorean". You can also use the AI Tutor button if you have an AI endpoint configured.'
      };
    }
  }

  // ---------------------------------------------------------------- UI renderer
  const MSTATE = { mode: 'calc', deg: true, ans: 0, hist: [], fcat: 'All', fq: '' };

  function renderMath(host, ctx) {
    const { h, toast, copyText } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page math-page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Math & Algebra Helper' }),
        h('p', { class: 'sub', text: 'Calculator, step-by-step algebra solver, interactive formula library, and math help — works completely offline.' })
      )
    );

    // mode tabs inside page (synced with ribbon)
    const bar = h('div', { class: 'seg-inline' });
    [['calc', '🧮 Calculator'], ['studio', '🧪 Formula Studio'], ['graph', '📈 Grapher'], ['notebook', '📑 Notebook'], ['algebra', '𝑥 Algebra Solver'], ['formulas', '📐 Formulas'], ['lean', '∀ Lean 4'], ['help', '💡 Ask Math Help']].forEach(([k, lbl]) => {
      bar.append(h('button', { type: 'button', class: MSTATE.mode === k ? 'on' : '', text: lbl, onclick: () => { MSTATE.mode = k; renderMath(host, ctx); } }));
    });
    page.append(bar);

    const body = h('div', { class: 'math-body' });
    page.append(body);

    if (MSTATE.mode === 'calc') {
      if (LC.calc && LC.calc.render) LC.calc.render(body, ctx);
      else renderCalc(body, ctx);
    }
    else if (MSTATE.mode === 'studio') {
      if (LC.studio && LC.studio.render) LC.studio.render(body, ctx);
    }
    else if (MSTATE.mode === 'graph') {
      if (LC.graph && LC.graph.render) LC.graph.render(body, ctx);
    }
    else if (MSTATE.mode === 'notebook') {
      if (LC.notebook && LC.notebook.render) LC.notebook.render(body, ctx);
    }
    else if (MSTATE.mode === 'lean') {
      if (LC.lean && LC.lean.render) LC.lean.render(body, ctx);
    }
    else if (MSTATE.mode === 'algebra') renderAlgebra(body, ctx);
    else if (MSTATE.mode === 'formulas') renderFormulas(body, ctx);
    else renderHelp(body, ctx);

    host.append(page);
  }

  function renderCalc(body, ctx) {
    const { h, copyText } = ctx;
    const inp = h('input', { type: 'text', class: 'math-in', id: 'mathExpr', placeholder: 'e.g. (3 + 5) * sqrt(16) + sin(30)  or  2^10', autocomplete: 'off' });
    const varsIn = h('input', { type: 'text', class: 'math-vars', placeholder: 'Optional variables: x=3, y=4' });
    const degBtn = h('button', { type: 'button', class: 'btn sm', text: MSTATE.deg ? 'Angles: DEG' : 'Angles: RAD', onclick: () => { MSTATE.deg = !MSTATE.deg; degBtn.textContent = MSTATE.deg ? 'Angles: DEG' : 'Angles: RAD'; } });
    const out = h('div', { class: 'math-out' });
    const histBox = h('div', { class: 'math-hist' });

    function parseVars(s) {
      const v = { ans: MSTATE.ans };
      String(s || '').split(/[,;]+/).forEach(p => {
        const m = p.match(/^\s*([a-zA-Z_]\w*)\s*=\s*(.+)\s*$/);
        if (m) v[m[1]] = evaluate(m[2], v, MSTATE.deg);
      });
      return v;
    }
    function run() {
      const expr = inp.value.trim();
      if (!expr) return;
      out.replaceChildren();
      try {
        const v = parseVars(varsIn.value);
        const val = evaluate(expr, v, MSTATE.deg);
        MSTATE.ans = val;
        const fr = toFraction(val);
        const row = h('div', { class: 'math-ans' },
          h('strong', { text: '= ' + fmtNum(val) }),
          fr && fr.d > 1 ? h('span', { class: 'pill', text: 'Fraction: ' + fr.text }) : null,
          Number.isInteger(val) && Math.abs(val) > 1 && Math.abs(val) <= 1e9 ? h('span', { class: 'pill', text: 'Factors: ' + primeFactors(val).join(' × ') }) : null,
          h('button', { type: 'button', class: 'btn sm', text: 'Copy', onclick: () => copyText(fmtNum(val), 'Result copied') })
        );
        out.append(row);
        MSTATE.hist.unshift({ expr, res: fmtNum(val) });
        if (MSTATE.hist.length > 20) MSTATE.hist.pop();
        drawHist();
      } catch (err) {
        out.append(h('p', { class: 'math-err', text: err.message }));
      }
    }
    function drawHist() {
      histBox.replaceChildren();
      if (!MSTATE.hist.length) return;
      histBox.append(h('h3', { text: 'Recent calculations' }));
      const ul = h('ul', { class: 'math-hlist' });
      MSTATE.hist.forEach(it => {
        ul.append(h('li', null,
          h('button', { type: 'button', class: 'link', text: it.expr, onclick: () => { inp.value = it.expr; inp.focus(); } }),
          h('span', { text: ' = ' + it.res })
        ));
      });
      histBox.append(ul);
    }

    const form = h('form', { class: 'math-row', onsubmit: e => { e.preventDefault(); run(); } },
      inp, h('button', { type: 'submit', class: 'btn pri', text: 'Calculate' }), degBtn
    );
    const pad = h('div', { class: 'math-pad' });
    ['sqrt(', '^2', 'pi', 'sin(', 'cos(', 'tan(', 'log(', 'ln(', 'abs(', '!', 'gcd(', 'lcm(', 'nCr(', 'ans'].forEach(tok => {
      pad.append(h('button', { type: 'button', class: 'chip', text: tok, onclick: () => { inp.value += tok; inp.focus(); } }));
    });
    body.append(form, h('div', { class: 'math-row' }, varsIn), pad, out, histBox);
    drawHist();
  }

  function renderAlgebra(body, ctx) {
    const { h, copyText } = ctx;
    const eqIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Equation or expression: e.g. 2x + 5 = 17  or  x^2 - 5x + 6 = 0' });
    const out = h('div', { class: 'math-out' });

    function showResult(title, res) {
      out.replaceChildren();
      out.append(
        h('div', { class: 'math-ans' },
          h('strong', { text: res.answer }),
          h('button', { type: 'button', class: 'btn sm', text: 'Copy', onclick: () => copyText(res.answer, 'Copied') })
        )
      );
      if (res.steps && res.steps.length) {
        const ol = h('ol', { class: 'math-steps' });
        res.steps.forEach(s => ol.append(h('li', null, h('div', { class: 'st-t', text: s.title }), h('pre', { class: 'st-m', text: s.math }))));
        out.append(ol);
      }
    }
    function doSolve() {
      const s = eqIn.value.trim();
      if (!s) return;
      try {
        if (s.includes(';')) {
          const [a, b] = s.split(';');
          showResult('System', solveSystem(a, b));
        } else if (s.includes('=')) {
          showResult('Solve', solveEquation(s));
        } else {
          showResult('Factor', factorPoly(s));
        }
      } catch (err) {
        out.replaceChildren(h('p', { class: 'math-err', text: err.message }));
      }
    }
    function doFactor() {
      const s = eqIn.value.trim();
      if (!s) return;
      try { showResult('Factor', factorPoly(s)); }
      catch (err) { out.replaceChildren(h('p', { class: 'math-err', text: err.message })); }
    }

    const form = h('form', { class: 'math-row', onsubmit: e => { e.preventDefault(); doSolve(); } },
      eqIn,
      h('button', { type: 'submit', class: 'btn pri', text: 'Solve step-by-step' }),
      h('button', { type: 'button', class: 'btn', text: 'Factor', onclick: doFactor })
    );
    const ex = h('div', { class: 'math-pad' }, h('span', { class: 'dim', text: 'Try: ' }));
    ['2x + 5 = 17', '3(x - 2) = x + 8', 'x^2 - 5x + 6 = 0', '2x^2 + 3x - 2 = 0', 'x^2 + 4 = 0', '2x + y = 7; x - y = 2', 'x^2 - 9'].forEach(sample => {
      ex.append(h('button', { type: 'button', class: 'chip', text: sample, onclick: () => { eqIn.value = sample; doSolve(); } }));
    });
    body.append(form, ex, out);
  }

  function renderFormulas(body, ctx) {
    const { h, copyText } = ctx;
    const cats = ['All', ...Array.from(new Set(FORMULAS.map(f => f.cat)))];
    if (!MSTATE.selFormula) MSTATE.selFormula = FORMULAS[0].id;

    // 1. Guided Formula Runner & Step-by-Step Explainer
    const guideBox = h('div', { class: 'card', style: 'padding:14px 16px;margin-bottom:14px;border-color:var(--amber-d)' });
    function drawGuide() {
      const f = FORMULAS.find(x => x.id === MSTATE.selFormula) || FORMULAS[0];
      MSTATE.selFormula = f.id;
      const pick = h('select', {
        'aria-label': 'Pick a standard formula to use',
        style: 'flex:1;min-width:220px',
        onchange: () => { MSTATE.selFormula = pick.value; drawGuide(); }
      }, cats.filter(c => c !== 'All').map(c =>
        h('optgroup', { label: c }, FORMULAS.filter(x => x.cat === c).map(x => h('option', { value: x.id, selected: x.id === f.id, text: x.name })))
      ));

      const inputs = {};
      const askBox = h('div', { class: 'f-inputs', style: 'grid-template-columns:repeat(auto-fill,minmax(160px,1fr));margin:10px 0' });
      f.vars.forEach(([k, lbl, def]) => {
        const inp = h('input', { type: typeof def === 'number' ? 'number' : 'text', step: 'any', value: String(def), 'aria-label': lbl });
        inputs[k] = inp;
        askBox.append(h('label', null, h('span', { text: 'Enter ' + lbl + ':' }), inp));
      });

      const resBox = h('div', { class: 'math-ans' });
      const expList = h('ol', { class: 'math-steps' });
      let lastSummary = '';

      function calcGuide() {
        const vals = {};
        const plugged = [];
        f.vars.forEach(([k, lbl, def]) => {
          vals[k] = typeof def === 'number' ? Number(inputs[k].value) : inputs[k].value;
          plugged.push(`${lbl} = ${inputs[k].value}`);
        });
        const ans = f.run(vals);
        lastSummary = `${f.name}\nFormula: ${f.eq}\nInputs: ${plugged.join(', ')}\nResult: ${ans}`;
        resBox.replaceChildren(
          h('strong', { text: ans }),
          h('button', { type: 'button', class: 'btn sm', text: '📋 Copy worked steps', onclick: () => copyText(lastSummary, 'Copied worked formula') })
        );
        expList.replaceChildren(
          h('li', null, h('div', { class: 'st-t', text: '1. Start with the standard formula' }), h('pre', { class: 'st-m', text: f.eq })),
          h('li', null, h('div', { class: 'st-t', text: '2. Plug in your numbers' }), h('pre', { class: 'st-m', text: plugged.join('\n') })),
          h('li', null, h('div', { class: 'st-t', text: '3. Compute the result' }), h('pre', { class: 'st-m', text: ans }))
        );
      }
      Object.values(inputs).forEach(i => i.addEventListener('input', calcGuide));
      calcGuide();

      guideBox.replaceChildren(
        h('div', { class: 'math-row' },
          h('strong', { text: 'Use a Formula:' }),
          pick,
          h('span', { class: 'pill', text: f.cat }),
          h('button', { type: 'button', class: 'btn sm', text: 'Reset defaults', onclick: () => { f.vars.forEach(([k, , def]) => { inputs[k].value = String(def); }); calcGuide(); } })
        ),
        h('p', { class: 'dim', style: 'margin:4px 0', text: f.desc }),
        askBox,
        resBox,
        h('details', { open: true },
          h('summary', { style: 'cursor:pointer;font-weight:600;margin-top:6px', text: '💡 Step-by-step explanation' }),
          expList
        )
      );
    }

    // 2. Searchable catalog of all 38 formulas below
    const filterRow = h('div', { class: 'math-row' });
    const qIn = h('input', { type: 'text', class: 'math-in', value: MSTATE.fq, placeholder: 'Filter all 38 standard formulas (e.g. circle, interest, slope, ohm, takt)…', oninput: () => { MSTATE.fq = qIn.value; draw(); } });
    const catSel = h('select', { onchange: () => { MSTATE.fcat = catSel.value; draw(); } }, cats.map(c => h('option', { value: c, selected: MSTATE.fcat === c, text: c })));
    filterRow.append(qIn, catSel);
    const grid = h('div', { class: 'f-grid' });

    function draw() {
      grid.replaceChildren();
      const q = MSTATE.fq.trim().toLowerCase();
      const list = FORMULAS.filter(f => (MSTATE.fcat === 'All' || f.cat === MSTATE.fcat) && (!q || (f.name + ' ' + f.desc + ' ' + f.eq + ' ' + f.cat).toLowerCase().includes(q)));
      if (!list.length) { grid.append(h('p', { class: 'empty', text: 'No formulas match that filter.' })); return; }
      list.forEach(f => {
        const card = h('div', { class: 'card f-card' });
        const inputs = {};
        const form = h('div', { class: 'f-inputs' });
        f.vars.forEach(([k, lbl, def]) => {
          const inp = h('input', { type: typeof def === 'number' ? 'number' : 'text', step: 'any', value: String(def), 'aria-label': lbl });
          inputs[k] = inp;
          form.append(h('label', null, h('span', { text: lbl }), inp));
        });
        const res = h('div', { class: 'f-res' });
        const calc = () => {
          const vals = {};
          f.vars.forEach(([k, , def]) => { vals[k] = typeof def === 'number' ? Number(inputs[k].value) : inputs[k].value; });
          res.textContent = f.run(vals);
        };
        calc();
        Object.values(inputs).forEach(i => i.addEventListener('input', calc));
        card.append(
          h('div', { class: 'f-head' },
            h('strong', { text: f.name }),
            h('span', { class: 'pill', text: f.cat }),
            h('button', { type: 'button', class: 'btn sm', style: 'margin-left:auto', text: 'Use & Explain 💡', onclick: () => { MSTATE.selFormula = f.id; drawGuide(); guideBox.scrollIntoView({ behavior: 'smooth', block: 'start' }); } })
          ),
          h('div', { class: 'f-eq', text: f.eq }),
          h('p', { class: 'dim', text: f.desc }),
          form, res
        );
        grid.append(card);
      });
    }
    body.append(guideBox, filterRow, grid);
    drawGuide();
    draw();
  }

  function renderHelp(body, ctx) {
    const { h, toast } = ctx;
    const ta = h('textarea', { class: 'math-ta', rows: 3, placeholder: 'Ask a math or algebra question, e.g. "solve 4x - 7 = 21", "what is 18% of 250", "prime factors of 360", or "how to solve quadratic equations"…' });
    const out = h('div', { class: 'math-out' });

    function runOffline() {
      const r = askOffline(ta.value);
      out.replaceChildren();
      out.append(h('h3', { text: r.title }), h('pre', { class: 'st-m', text: r.answer }));
      if (r.steps && r.steps.length) {
        const ol = h('ol', { class: 'math-steps' });
        r.steps.forEach(s => ol.append(h('li', null, h('div', { class: 'st-t', text: s.title }), h('pre', { class: 'st-m', text: s.math }))));
        out.append(ol);
      }
      if (r.example) {
        out.append(h('button', { type: 'button', class: 'btn sm', text: 'Try example: ' + r.example, onclick: () => { ta.value = r.example; runOffline(); } }));
      }
    }

    async function runAI() {
      const q = ta.value.trim();
      if (!q) return;
      let ai = null;
      try { ai = JSON.parse(localStorage.getItem('lc.ai') || 'null'); } catch (e) {}
      if (!ai || !ai.url || !ai.model) {
        toast('Configure an AI endpoint in the Convert tab to use the AI Tutor');
        out.replaceChildren(h('p', { class: 'note', text: 'Offline helper works without setup. To also ask an AI Tutor open-ended word problems, set your OpenAI-compatible URL, model, and key in the Convert tab (AI section).' }));
        return;
      }
      out.replaceChildren(h('p', { class: 'dim', text: 'Asking AI Tutor…' }));
      try {
        const resp = await fetch(ai.url, {
          method: 'POST',
          headers: Object.assign({ 'Content-Type': 'application/json' }, ai.key ? { Authorization: 'Bearer ' + ai.key } : {}),
          body: JSON.stringify({
            model: ai.model,
            messages: [
              { role: 'system', content: 'You are a clear, patient math and algebra tutor. Explain step by step and show the final answer clearly.' },
              { role: 'user', content: q }
            ]
          })
        });
        const data = await resp.json();
        const text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        out.replaceChildren(h('h3', { text: 'AI Tutor' }), h('pre', { class: 'st-m', text: text || JSON.stringify(data, null, 2) }));
      } catch (err) {
        out.replaceChildren(h('p', { class: 'math-err', text: 'AI request failed: ' + err.message }));
      }
    }

    const btns = h('div', { class: 'math-row' },
      h('button', { type: 'button', class: 'btn pri', text: 'Get Help (Offline)', onclick: runOffline }),
      h('button', { type: 'button', class: 'btn', text: 'Ask AI Tutor (Optional)', onclick: runAI })
    );
    const chips = h('div', { class: 'math-pad' }, h('span', { class: 'dim', text: 'Topics: ' }));
    ['solve 4x - 7 = 21', 'factor x^2 - 16', 'what is 18% of 250', 'prime factors of 360', 'gcf 48 180', 'how to solve quadratic equations', 'order of operations', 'pythagorean theorem', 'slope formula'].forEach(s => {
      chips.append(h('button', { type: 'button', class: 'chip', text: s, onclick: () => { ta.value = s; runOffline(); } }));
    });
    body.append(ta, btns, chips, out);
  }

  LC.math = {
    state: MSTATE,
    evaluate, solveEquation, factorPoly, solveSystem, askOffline, toFraction, primeFactors, gcd, lcm,
    FORMULAS, GUIDES, FN_DOCS,
    render: renderMath
  };
})();
