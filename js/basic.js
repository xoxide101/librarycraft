/* LibraryCraft Multi-Dialect BASIC IDE & Interpreter:
 * Supports 3 authentic BASIC dialects in one unified offline runtime:
 *   1. MS BASIC (Numbered GW-BASIC / MBASIC: GOTO, GOSUB, FOR/NEXT, DATA/READ, DIM, PSET/LINE/CIRCLE)
 *   2. GFA BASIC (Structured Atari/DOS/Windows GFA: PROCEDURE/RETURN, @call, IF/ELSEIF/ENDIF, DO/LOOP, REPEAT/UNTIL, INC/DEC, PLOT/DRAW/PBOX/PCIRCLE)
 *   3. Visual Basic (Sub/End Sub, Function/End Function, Dim, If/End If, MsgBox, plus live Form controls & _Click event handlers!)
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  // ---------------------------------------------------------------- Starter Samples per Dialect
  const SAMPLES = {
    ms: [
      {
        id: 'ms_hello', name: 'MS: Times Table & Loop',
        code: '10 REM Classic Microsoft Numbered BASIC\n20 PRINT "=== MULTIPLICATION TABLE ==="\n30 LET N = 7\n40 FOR I = 1 TO 10\n50   PRINT N; " x "; I; " = "; N * I\n60 NEXT I\n70 GOSUB 200\n80 END\n200 REM Subroutine\n210 PRINT "Done! Calculated with GOSUB."\n220 RETURN\n'
      },
      {
        id: 'ms_sine', name: 'MS: Sine Wave Graphics',
        code: '10 REM Classic BASIC Graphics Demo\n20 CLS\n30 COLOR "#ffd24a"\n40 LINE 0, 120, 360, 120\n50 COLOR "#4fd1b0"\n60 FOR X = 0 TO 360 STEP 2\n70   Y = 120 - INT(SIN(X * 3.14159 / 180 * 2) * 85)\n80   PSET X, Y\n90 NEXT X\n100 PRINT "Plotted 2-cycle sine wave on 360x240 canvas."\n110 END\n'
      },
      {
        id: 'ms_data', name: 'MS: DATA / READ & Arrays',
        code: '10 REM DATA, READ and DIM Array\n20 DIM SCORES(5)\n30 LET SUM = 0\n40 FOR I = 1 TO 5\n50   READ SCORES(I)\n60   SUM = SUM + SCORES(I)\n70   PRINT "Score "; I; ": "; SCORES(I)\n80 NEXT I\n90 PRINT "Average = "; SUM / 5\n100 DATA 88, 92, 79, 95, 91\n110 END\n'
      }
    ],
    gfa: [
      {
        id: 'gfa_art', name: 'GFA: Procedures & Starburst Art',
        code: '\' GFA-BASIC Structured Procedures + Graphics\nCLS\nCOLOR "#f2b705"\n@draw_burst(180, 120, 95, 24)\nCOLOR "#6fd0e8"\nCIRCLE 180, 120, 42\nTEXT 12, 22, "GFA-BASIC Graphics"\nPRINT "Rendered 24-ray starburst via @draw_burst procedure."\nEND\n\nPROCEDURE draw_burst(cx, cy, r, rays)\n  LOCAL i, ang, x2, y2\n  FOR i = 0 TO rays - 1\n    ang = i * 6.283185 / rays\n    x2 = cx + INT(COS(ang) * r)\n    y2 = cy + INT(SIN(ang) * r)\n    DRAW cx, cy TO x2, y2\n  NEXT i\nRETURN\n'
      },
      {
        id: 'gfa_fib', name: 'GFA: REPEAT/UNTIL & INC',
        code: '\' GFA-BASIC Loops: REPEAT/UNTIL, INC, IF/ENDIF\nPRINT "Fibonacci sequence (GFA-BASIC):"\na = 0\nb = 1\ncount = 0\nREPEAT\n  PRINT a; " ";\n  nxt = a + b\n  a = b\n  b = nxt\n  INC count\nUNTIL count >= 12\nPRINT ""\nIF b > 100\n  PRINT "Reached over 100! Final next = "; b\nENDIF\n'
      }
    ],
    vb: [
      {
        id: 'vb_tip', name: 'VB: Interactive Tip Calculator Form',
        code: '\' Visual Basic Event-Driven Form\nForm.Title = "Tip & Split Calculator"\nAddLabel "lbl1", "Bill Amount ($):"\nAddTextBox "txtBill", "84.00"\nAddLabel "lbl2", "Tip Percent (%):"\nAddTextBox "txtTip", "18"\nAddButton "btnCalc", "Calculate Tip"\nAddLabel "lblOut", "Click Calculate Tip..."\n\nSub btnCalc_Click()\n  Dim bill, pct, tip, total\n  bill = Val(GetText("txtBill"))\n  pct = Val(GetText("txtTip"))\n  tip = bill * pct / 100\n  total = bill + tip\n  SetText "lblOut", "Tip: $" + Str$(Round(tip, 2)) + "  |  Total: $" + Str$(Round(total, 2))\n  Print "Calculated: $" + Str$(Round(total, 2))\nEnd Sub\n'
      },
      {
        id: 'vb_temp', name: 'VB: Temp Converter Form',
        code: '\' Visual Basic Temperature Converter\nForm.Title = "Celsius / Fahrenheit"\nAddLabel "lblC", "Temperature (°C):"\nAddTextBox "txtC", "25"\nAddButton "btnF", "Convert to °F"\nAddLabel "lblRes", "Result will appear here"\n\nSub btnF_Click()\n  Dim c, f\n  c = Val(GetText("txtC"))\n  f = c * 9 / 5 + 32\n  SetText "lblRes", Str$(c) + " °C = " + Str$(Round(f, 2)) + " °F"\nEnd Sub\n'
      }
    ]
  };

  function loadSaved() {
    try { return JSON.parse(localStorage.getItem('lc.basic.progs') || '[]'); } catch (e) { return []; }
  }
  function saveSaved(list) {
    try { localStorage.setItem('lc.basic.progs', JSON.stringify(list)); } catch (e) {}
  }

  // ---------------------------------------------------------------- Expression Evaluator (Numeric + String)
  function evalBasicExpr(expr, rt) {
    const s = String(expr || '').trim();
    if (!s) return '';
    // Tokenizer supporting strings "...", numbers, identifiers (with $ suffix), operators = <> <= >= < > + - * / \ ^ MOD AND OR NOT
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '"') {
        let j = i + 1, str = '';
        while (j < s.length) {
          if (s[j] === '"' && s[j + 1] === '"') { str += '"'; j += 2; }
          else if (s[j] === '"') { j++; break; }
          else { str += s[j++]; }
        }
        toks.push({ t: 'str', v: str });
        i = j; continue;
      }
      if (/[0-9.]/.test(ch)) {
        let j = i;
        while (j < s.length && /[0-9.]/.test(s[j])) j++;
        toks.push({ t: 'num', v: Number(s.slice(i, j)) });
        i = j; continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        let j = i;
        while (j < s.length && /[A-Za-z0-9_$%.]/.test(s[j])) j++;
        const raw = s.slice(i, j), up = raw.toUpperCase();
        if (['AND', 'OR', 'NOT', 'MOD', 'XOR'].includes(up)) toks.push({ t: up, v: up });
        else toks.push({ t: 'id', v: raw, up });
        i = j; continue;
      }
      const two = s.slice(i, i + 2);
      if (['<>', '<=', '>=', '!='].includes(two)) { toks.push({ t: two === '!=' ? '<>' : two, v: two }); i += 2; continue; }
      if ('=<>+-*/\\^(),&'.includes(ch)) { toks.push({ t: ch, v: ch }); i++; continue; }
      throw new Error('Unexpected character in expression: ' + ch);
    }

    let p = 0;
    const peek = () => toks[p], next = () => toks[p++];

    function pOr() {
      let a = pAnd();
      while (peek() && (peek().t === 'OR' || peek().t === 'XOR')) {
        const op = next().t; const b = pAnd();
        a = op === 'OR' ? ((a || b) ? 1 : 0) : ((Boolean(a) !== Boolean(b)) ? 1 : 0);
      }
      return a;
    }
    function pAnd() {
      let a = pNot();
      while (peek() && peek().t === 'AND') { next(); const b = pNot(); a = (a && b) ? 1 : 0; }
      return a;
    }
    function pNot() {
      if (peek() && peek().t === 'NOT') { next(); return pNot() ? 0 : 1; }
      return pCmp();
    }
    function pCmp() {
      let a = pAdd();
      while (peek() && ['=', '<>', '<', '>', '<=', '>='].includes(peek().t)) {
        const op = next().t; const b = pAdd();
        if (op === '=') a = (a == b) ? 1 : 0;
        else if (op === '<>') a = (a != b) ? 1 : 0;
        else if (op === '<') a = (a < b) ? 1 : 0;
        else if (op === '>') a = (a > b) ? 1 : 0;
        else if (op === '<=') a = (a <= b) ? 1 : 0;
        else if (op === '>=') a = (a >= b) ? 1 : 0;
      }
      return a;
    }
    function pAdd() {
      let a = pMul();
      while (peek() && (peek().t === '+' || peek().t === '-' || peek().t === '&')) {
        const op = next().t; const b = pMul();
        if (op === '&' || (op === '+' && (typeof a === 'string' || typeof b === 'string'))) a = String(a) + String(b);
        else if (op === '+') a = Number(a) + Number(b);
        else a = Number(a) - Number(b);
      }
      return a;
    }
    function pMul() {
      let a = pUnary();
      while (peek() && ['*', '/', '\\', 'MOD'].includes(peek().t)) {
        const op = next().t; const b = pUnary();
        if (op === '*') a = Number(a) * Number(b);
        else if (op === '/') a = Number(a) / Number(b);
        else if (op === '\\') a = Math.trunc(Number(a) / Number(b));
        else a = Number(a) % Number(b);
      }
      return a;
    }
    function pUnary() {
      if (peek() && peek().t === '+') { next(); return Number(pUnary()); }
      if (peek() && peek().t === '-') { next(); return -Number(pUnary()); }
      return pPow();
    }
    function pPow() {
      let a = pPrimary();
      if (peek() && peek().t === '^') { next(); a = Math.pow(Number(a), Number(pUnary())); }
      return a;
    }
    function pPrimary() {
      const tk = peek();
      if (!tk) return 0;
      if (tk.t === 'num' || tk.t === 'str') { next(); return tk.v; }
      if (tk.t === '(') {
        next();
        const v = pOr();
        if (peek() && peek().t === ')') next();
        return v;
      }
      if (tk.t === 'id') {
        next();
        const name = tk.up;
        if (peek() && peek().t === '(') {
          next();
          const args = [];
          if (!peek() || peek().t !== ')') {
            args.push(pOr());
            while (peek() && peek().t === ',') { next(); args.push(pOr()); }
          }
          if (peek() && peek().t === ')') next();
          return callBuiltinOrArray(name, args, rt);
        }
        if (name === 'PI') return Math.PI;
        if (name === 'TRUE') return 1;
        if (name === 'FALSE') return 0;
        if (name === 'TIMER') return (Date.now() % 86400000) / 1000;
        return rt.getVar(name);
      }
      throw new Error('Unexpected token: ' + tk.v);
    }
    return pOr();
  }

  function callBuiltinOrArray(name, a, rt) {
    const num = i => Number(a[i] || 0);
    const str = i => String(a[i] ?? '');
    switch (name) {
      case 'ABS': return Math.abs(num(0));
      case 'INT': return Math.floor(num(0));
      case 'FIX': case 'TRUNC': return Math.trunc(num(0));
      case 'ROUND': return a.length > 1 ? Number(num(0).toFixed(num(1))) : Math.round(num(0));
      case 'SQR': case 'SQRT': return Math.sqrt(num(0));
      case 'SIN': return Math.sin(num(0));
      case 'COS': return Math.cos(num(0));
      case 'TAN': return Math.tan(num(0));
      case 'ATN': case 'ATAN': return Math.atan(num(0));
      case 'EXP': return Math.exp(num(0));
      case 'LOG': return Math.log(num(0));
      case 'SGN': return Math.sign(num(0));
      case 'RND': return Math.random();
      case 'RAND': return Math.floor(Math.random() * num(0));
      case 'MIN': return Math.min(...a.map(Number));
      case 'MAX': return Math.max(...a.map(Number));
      case 'LEN': return str(0).length;
      case 'LEFT$': return str(0).slice(0, num(1));
      case 'RIGHT$': return str(0).slice(-num(1));
      case 'MID$': return str(0).slice(Math.max(0, num(1) - 1), a.length > 2 ? Math.max(0, num(1) - 1) + num(2) : undefined);
      case 'CHR$': return String.fromCharCode(num(0));
      case 'ASC': return str(0).charCodeAt(0) || 0;
      case 'STR$': return String(a[0] ?? '');
      case 'VAL': return parseFloat(str(0)) || 0;
      case 'UCASE$': return str(0).toUpperCase();
      case 'LCASE$': return str(0).toLowerCase();
      case 'INSTR': return str(0).indexOf(str(1)) + 1;
      case 'TAB': case 'SPC': return ' '.repeat(Math.max(0, num(0)));
      case 'GETTEXT': return rt.formApi ? rt.formApi.getText(str(0)) : '';
      case 'INPUTBOX': return window.prompt(str(0), str(1)) ?? '';
    }
    if (rt.arrays.has(name)) {
      const arr = rt.arrays.get(name);
      return arr[Math.floor(num(0))] ?? 0;
    }
    throw new Error('Unknown function or array: ' + name);
  }

  // Split arguments outside quotes/parentheses
  function splitArgs(s) {
    const out = []; let cur = '', depth = 0, inStr = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '"') inStr = !inStr;
      else if (!inStr && c === '(') depth++;
      else if (!inStr && c === ')') depth--;
      else if (!inStr && depth === 0 && c === ',') { out.push(cur.trim()); cur = ''; continue; }
      cur += c;
    }
    if (cur.trim() !== '') out.push(cur.trim());
    return out;
  }

  // ---------------------------------------------------------------- Unified BASIC Runtime
  function createRuntime(code, io) {
    const rawLines = String(code || '').split(/\r?\n/);
    const lines = [];
    const lineMap = new Map();     // numbered line -> index
    const procMap = new Map();     // PROCEDURE / SUB name -> { idx, params }
    const dataPool = [];

    // Parse & sort numbered lines if MS-style, else preserve order
    const parsed = [];
    rawLines.forEach((raw, origIdx) => {
      const t = raw.trim();
      if (!t || t.startsWith("'") || /^REM\b/i.test(t)) return;
      const nm = t.match(/^(\d+)\s+(.*)$/);
      if (nm) parsed.push({ num: Number(nm[1]), text: nm[2].trim(), orig: origIdx + 1 });
      else parsed.push({ num: null, text: t, orig: origIdx + 1 });
    });
    if (parsed.length && parsed.every(p => p.num !== null)) {
      parsed.sort((a, b) => a.num - b.num);
    }

    parsed.forEach((p, idx) => {
      lines.push(p);
      if (p.num !== null) lineMap.set(p.num, idx);
      const dm = p.text.match(/^DATA\s+(.+)$/i);
      if (dm) {
        splitArgs(dm[1]).forEach(tok => {
          const clean = tok.replace(/^"|"$/g, '');
          dataPool.push(isNaN(Number(clean)) || tok.startsWith('"') ? clean : Number(clean));
        });
      }
      const pm = p.text.match(/^(?:PROCEDURE|SUB)\s+([A-Za-z_]\w*)\s*(?:\(([^)]*)\))?/i);
      if (pm) {
        const params = pm[2] ? pm[2].split(',').map(x => x.trim().split(/\s+/)[0].toUpperCase()).filter(Boolean) : [];
        procMap.set(pm[1].toUpperCase(), { idx, params });
      }
    });

    const rt = {
      lines, lineMap, procMap, dataPool, dataPtr: 0,
      vars: new Map(), arrays: new Map(),
      callStack: [], forStack: [], loopStack: [],
      running: false, stopped: false,
      color: '#ffd24a', formApi: io.formApi,
      getVar(k) { return this.vars.has(k) ? this.vars.get(k) : (k.endsWith('$') ? '' : 0); },
      setVar(k, v) { this.vars.set(k.toUpperCase(), v); }
    };

    function findMatchingBlockEnd(fromIdx, openRe, closeRe, elseRe) {
      let depth = 0;
      for (let i = fromIdx + 1; i < lines.length; i++) {
        const t = lines[i].text;
        if (openRe.test(t)) depth++;
        else if (closeRe.test(t)) { if (depth === 0) return i; depth--; }
        else if (elseRe && depth === 0 && elseRe.test(t)) return i;
      }
      return lines.length;
    }

    async function execFrom(startIp) {
      let ip = startIp;
      let steps = 0;
      rt.running = true; rt.stopped = false;
      const MAX_STEPS = 100000;

      while (ip < lines.length && !rt.stopped) {
        if (++steps > MAX_STEPS) { io.error('Stopped: exceeded 100,000 steps (possible infinite loop).'); break; }
        if (steps % 400 === 0) await new Promise(r => setTimeout(r, 0));

        const line = lines[ip];
        let stmt = line.text;
        // Strip trailing ' comment outside strings
        let inS = false;
        for (let k = 0; k < stmt.length; k++) {
          if (stmt[k] === '"') inS = !inS;
          else if (!inS && stmt[k] === "'") { stmt = stmt.slice(0, k).trim(); break; }
        }
        if (!stmt || /^REM\b/i.test(stmt) || /^DATA\b/i.test(stmt) || /^LOCAL\b/i.test(stmt)) { ip++; continue; }

        // Skip top-level PROCEDURE / SUB bodies during main flow (unless entered via callStack)
        if (/^(?:PROCEDURE|SUB)\b/i.test(stmt)) {
          const endIdx = findMatchingBlockEnd(ip, /^(?:PROCEDURE|SUB)\b/i, /^(?:END\s+SUB|ENDFUNC|RETURN)\b/i);
          // In MS BASIC RETURN is inside GOSUB; only skip if this line literally starts PROCEDURE or SUB
          let j = ip + 1;
          while (j < lines.length && !/^(?:END\s+SUB|RETURN)\b/i.test(lines[j].text)) j++;
          ip = j + 1;
          continue;
        }

        const nextIp = await execStmt(stmt, ip);
        if (nextIp === 'END') break;
        ip = typeof nextIp === 'number' ? nextIp : ip + 1;
      }
      rt.running = false;
    }

    async function execStmt(stmt, ip) {
      let m;
      // END / STOP
      if (/^(?:END|STOP)$/i.test(stmt)) return 'END';

      // END SUB / RETURN
      if (/^(?:END\s+SUB|RETURN)$/i.test(stmt)) {
        if (rt.callStack.length) return rt.callStack.pop();
        return 'END';
      }

      // PRINT
      if ((m = stmt.match(/^PRINT(?:\s+(.*))?$/i))) {
        const rest = (m[1] || '').trim();
        if (!rest) { io.print('\n'); return; }
        const trailingSemi = rest.endsWith(';');
        const body = trailingSemi ? rest.slice(0, -1) : rest;
        // Split by ; or , outside quotes/parens
        let out = '', cur = '', depth = 0, inStr = false;
        const flush = (sep) => {
          if (cur.trim() !== '') out += String(evalBasicExpr(cur.trim(), rt));
          if (sep === ',') out += '\t';
          cur = '';
        };
        for (let i = 0; i < body.length; i++) {
          const c = body[i];
          if (c === '"') inStr = !inStr;
          else if (!inStr && c === '(') depth++;
          else if (!inStr && c === ')') depth--;
          else if (!inStr && depth === 0 && (c === ';' || c === ',')) { flush(c); continue; }
          cur += c;
        }
        flush('');
        io.print(out + (trailingSemi ? '' : '\n'));
        return;
      }

      // INPUT ["prompt";] var
      if ((m = stmt.match(/^INPUT\s+(?:"([^"]*)"\s*[;,]\s*)?([A-Za-z_]\w*\$?)$/i))) {
        const promptTxt = m[1] || ('Enter ' + m[2]);
        const vname = m[2].toUpperCase();
        const ans = window.prompt(promptTxt, '') ?? '';
        rt.setVar(vname, vname.endsWith('$') ? ans : (Number(ans) || 0));
        io.print(`${promptTxt} ${ans}\n`);
        return;
      }

      // MSGBOX
      if ((m = stmt.match(/^MSGBOX\s+(.+)$/i))) {
        const msg = String(evalBasicExpr(m[1], rt));
        io.print('[MsgBox] ' + msg + '\n');
        if (io.toast) io.toast(msg);
        return;
      }

      // Visual Basic Form controls
      if ((m = stmt.match(/^FORM\.TITLE\s*=\s*(.+)$/i))) {
        if (io.formApi) io.formApi.setTitle(String(evalBasicExpr(m[1], rt)));
        return;
      }
      if ((m = stmt.match(/^(ADDLABEL|ADDTEXTBOX|ADDBUTTON|SETTEXT|ADDITEM)\s+(.+)$/i))) {
        const cmd = m[1].toUpperCase(), args = splitArgs(m[2]).map(a => String(evalBasicExpr(a, rt)));
        if (io.formApi) {
          if (cmd === 'ADDLABEL') io.formApi.addLabel(args[0], args[1] || '');
          else if (cmd === 'ADDTEXTBOX') io.formApi.addTextBox(args[0], args[1] || '');
          else if (cmd === 'ADDBUTTON') io.formApi.addButton(args[0], args[1] || 'Click', () => callEvent(args[0] + '_CLICK'));
          else if (cmd === 'SETTEXT') io.formApi.setText(args[0], args[1] || '');
          else if (cmd === 'ADDITEM') io.formApi.addItem(args[0], args[1] || '');
        }
        return;
      }

      // Graphics commands (MS + GFA)
      if (/^CLS$/i.test(stmt)) { io.gfx('cls'); return; }
      if ((m = stmt.match(/^(?:COLOR|DEFFILL)\s+(.+)$/i))) {
        const c = String(evalBasicExpr(m[1], rt));
        rt.color = c;
        io.gfx('color', [c]);
        return;
      }
      if ((m = stmt.match(/^(?:PSET|PLOT)\s+(.+)$/i))) {
        const a = splitArgs(m[1]).map(x => Number(evalBasicExpr(x, rt)));
        io.gfx('pset', a); return;
      }
      if ((m = stmt.match(/^DRAW\s+(.+)\s+TO\s+(.+)$/i))) {
        const p1 = splitArgs(m[1]).map(x => Number(evalBasicExpr(x, rt)));
        const p2 = splitArgs(m[2]).map(x => Number(evalBasicExpr(x, rt)));
        io.gfx('line', [p1[0], p1[1], p2[0], p2[1]]); return;
      }
      if ((m = stmt.match(/^LINE\s+(.+)$/i))) {
        const a = splitArgs(m[1]).map(x => Number(evalBasicExpr(x, rt)));
        io.gfx('line', a); return;
      }
      if ((m = stmt.match(/^(P?CIRCLE)\s+(.+)$/i))) {
        const a = splitArgs(m[2]).map(x => Number(evalBasicExpr(x, rt)));
        io.gfx(m[1].toUpperCase() === 'PCIRCLE' ? 'pcircle' : 'circle', a); return;
      }
      if ((m = stmt.match(/^(P?BOX)\s+(.+)$/i))) {
        const a = splitArgs(m[2]).map(x => Number(evalBasicExpr(x, rt)));
        io.gfx(m[1].toUpperCase() === 'PBOX' ? 'pbox' : 'box', a); return;
      }
      if ((m = stmt.match(/^TEXT\s+(.+)$/i))) {
        const a = splitArgs(m[1]).map(x => evalBasicExpr(x, rt));
        io.gfx('text', [Number(a[0]), Number(a[1]), String(a[2] ?? '')]); return;
      }

      // DIM
      if ((m = stmt.match(/^DIM\s+(.+)$/i))) {
        splitArgs(m[1]).forEach(part => {
          const am = part.match(/^([A-Za-z_]\w*\$?)\s*\(([^)]+)\)/);
          if (am) {
            const sz = Math.max(1, Math.floor(Number(evalBasicExpr(am[2], rt)))) + 1;
            rt.arrays.set(am[1].toUpperCase(), new Array(sz).fill(am[1].endsWith('$') ? '' : 0));
          } else {
            const vn = part.split(/\s+/)[0].toUpperCase();
            if (vn) rt.setVar(vn, vn.endsWith('$') ? '' : 0);
          }
        });
        return;
      }

      // READ / RESTORE
      if ((m = stmt.match(/^READ\s+(.+)$/i))) {
        splitArgs(m[1]).forEach(target => {
          const val = rt.dataPool[rt.dataPtr++] ?? 0;
          const am = target.match(/^([A-Za-z_]\w*\$?)\s*\(([^)]+)\)$/);
          if (am) {
            const idx = Math.floor(Number(evalBasicExpr(am[2], rt)));
            if (!rt.arrays.has(am[1].toUpperCase())) rt.arrays.set(am[1].toUpperCase(), []);
            rt.arrays.get(am[1].toUpperCase())[idx] = val;
          } else rt.setVar(target.toUpperCase(), val);
        });
        return;
      }
      if (/^RESTORE$/i.test(stmt)) { rt.dataPtr = 0; return; }

      // GFA INC / DEC / ADD / SUB
      if ((m = stmt.match(/^(INC|DEC)\s+([A-Za-z_]\w*)$/i))) {
        const v = m[2].toUpperCase();
        rt.setVar(v, Number(rt.getVar(v)) + (m[1].toUpperCase() === 'INC' ? 1 : -1));
        return;
      }
      if ((m = stmt.match(/^(ADD|SUB)\s+([A-Za-z_]\w*)\s*,\s*(.+)$/i))) {
        const v = m[2].toUpperCase(), d = Number(evalBasicExpr(m[3], rt));
        rt.setVar(v, Number(rt.getVar(v)) + (m[1].toUpperCase() === 'ADD' ? d : -d));
        return;
      }

      // GOTO
      if ((m = stmt.match(/^GOTO\s+(\d+)$/i))) {
        const target = lineMap.get(Number(m[1]));
        if (target == null) throw new Error('Line not found: ' + m[1]);
        return target;
      }

      // GOSUB (numbered or named) / GFA @proc(args)
      if ((m = stmt.match(/^(?:GOSUB\s+|@)([A-Za-z0-9_]+)\s*(?:\(([^)]*)\))?$/i))) {
        const target = m[1];
        if (/^\d+$/.test(target)) {
          const idx = lineMap.get(Number(target));
          if (idx == null) throw new Error('Line not found: ' + target);
          rt.callStack.push(ip + 1);
          return idx;
        }
        const proc = procMap.get(target.toUpperCase());
        if (!proc) throw new Error('Procedure not found: ' + target);
        const args = m[2] ? splitArgs(m[2]).map(x => evalBasicExpr(x, rt)) : [];
        proc.params.forEach((p, idx) => rt.setVar(p, args[idx] ?? 0));
        rt.callStack.push(ip + 1);
        return proc.idx + 1;
      }

      // FOR var = start TO end [STEP step]
      if ((m = stmt.match(/^FOR\s+([A-Za-z_]\w*)\s*=\s*(.+?)\s+TO\s+(.+?)(?:\s+STEP\s+(.+))?$/i))) {
        const v = m[1].toUpperCase();
        const start = Number(evalBasicExpr(m[2], rt));
        const end = Number(evalBasicExpr(m[3], rt));
        const step = m[4] ? Number(evalBasicExpr(m[4], rt)) : 1;
        rt.setVar(v, start);
        rt.forStack.push({ v, end, step, bodyIp: ip + 1 });
        return;
      }
      if (/^NEXT\b/i.test(stmt)) {
        const f = rt.forStack[rt.forStack.length - 1];
        if (!f) return;
        const nxt = Number(rt.getVar(f.v)) + f.step;
        rt.setVar(f.v, nxt);
        if ((f.step >= 0 && nxt <= f.end + 1e-9) || (f.step < 0 && nxt >= f.end - 1e-9)) return f.bodyIp;
        rt.forStack.pop();
        return;
      }

      // REPEAT / UNTIL, WHILE / WEND, DO / LOOP
      if (/^(?:REPEAT|DO)$/i.test(stmt)) { rt.loopStack.push({ ip }); return; }
      if ((m = stmt.match(/^UNTIL\s+(.+)$/i))) {
        const lp = rt.loopStack[rt.loopStack.length - 1];
        if (!lp) return;
        if (!evalBasicExpr(m[1], rt)) return lp.ip + 1;
        rt.loopStack.pop();
        return;
      }
      if ((m = stmt.match(/^EXIT\s+IF\s+(.+)$/i))) {
        if (evalBasicExpr(m[1], rt)) {
          rt.loopStack.pop();
          return findMatchingBlockEnd(ip, /^(?:DO|REPEAT)\b/i, /^(?:LOOP|UNTIL)\b/i) + 1;
        }
        return;
      }
      if (/^LOOP$/i.test(stmt)) {
        const lp = rt.loopStack[rt.loopStack.length - 1];
        if (lp) return lp.ip + 1;
        return;
      }
      if ((m = stmt.match(/^WHILE\s+(.+)$/i))) {
        if (evalBasicExpr(m[1], rt)) { rt.loopStack.push({ ip, cond: m[1] }); return; }
        return findMatchingBlockEnd(ip, /^WHILE\b/i, /^WEND$/i) + 1;
      }
      if (/^WEND$/i.test(stmt)) {
        const lp = rt.loopStack[rt.loopStack.length - 1];
        if (lp && evalBasicExpr(lp.cond, rt)) return lp.ip + 1;
        rt.loopStack.pop();
        return;
      }

      // IF ... THEN (single-line or block)
      if ((m = stmt.match(/^IF\s+(.+?)(?:\s+THEN(?:\s+(.*))?)?$/i))) {
        const cond = evalBasicExpr(m[1], rt);
        const inline = (m[2] || '').trim();
        if (inline) {
          // Single-line IF ... THEN stmt [ELSE stmt2]
          const parts = inline.split(/\s+ELSE\s+/i);
          const chosen = cond ? parts[0] : (parts[1] || '');
          if (!chosen) return;
          if (/^\d+$/.test(chosen.trim())) return lineMap.get(Number(chosen.trim()));
          return await execStmt(chosen.trim(), ip);
        } else {
          // Block IF ... ENDIF / END IF
          if (cond) return;
          const jmp = findMatchingBlockEnd(ip, /^IF\b(?!.*\bTHEN\s+\S)/i, /^(?:ENDIF|END\s+IF)$/i, /^(?:ELSE|ELSEIF)\b/i);
          if (jmp < lines.length && /^ELSEIF\b/i.test(lines[jmp].text)) {
            const em = lines[jmp].text.match(/^ELSEIF\s+(.+?)(?:\s+THEN)?$/i);
            if (em && evalBasicExpr(em[1], rt)) return jmp + 1;
            return findMatchingBlockEnd(jmp, /^IF\b(?!.*\bTHEN\s+\S)/i, /^(?:ENDIF|END\s+IF)$/i, /^ELSE$/i) + 1;
          }
          return jmp + 1;
        }
      }
      if (/^(?:ELSE|ELSEIF)\b/i.test(stmt)) {
        return findMatchingBlockEnd(ip, /^IF\b(?!.*\bTHEN\s+\S)/i, /^(?:ENDIF|END\s+IF)$/i) + 1;
      }
      if (/^(?:ENDIF|END\s+IF)$/i.test(stmt)) return;

      // Assignment: [LET] var = expr  or  arr(i) = expr
      if ((m = stmt.match(/^(?:LET\s+)?([A-Za-z_]\w*\$?)\s*\(([^)]+)\)\s*=\s*(.+)$/i))) {
        const an = m[1].toUpperCase(), idx = Math.floor(Number(evalBasicExpr(m[2], rt)));
        if (!rt.arrays.has(an)) rt.arrays.set(an, []);
        rt.arrays.get(an)[idx] = evalBasicExpr(m[3], rt);
        return;
      }
      if ((m = stmt.match(/^(?:LET\s+)?([A-Za-z_]\w*\$?)\s*=\s*(.+)$/i))) {
        rt.setVar(m[1].toUpperCase(), evalBasicExpr(m[2], rt));
        return;
      }

      throw new Error(`Line ${lines[ip].orig}: Unrecognized statement "${stmt}"`);
    }

    async function callEvent(name) {
      const proc = procMap.get(name.toUpperCase());
      if (!proc) return;
      try { await execFrom(proc.idx + 1); }
      catch (err) { io.error(err.message); }
    }

    return { rt, run: () => execFrom(0), stop: () => { rt.stopped = true; }, callEvent };
  }

  // ---------------------------------------------------------------- IDE UI Renderer
  const BS = {
    dialect: 'ms',    // 'ms' | 'gfa' | 'vb'
    name: SAMPLES.ms[0].name,
    code: SAMPLES.ms[0].code,
    saved: loadSaved(),
    activeRun: null
  };

  function renderBasic(host, ctx) {
    const { h, toast, download } = ctx;
    host.replaceChildren();

    const page = h('div', { class: 'page basic-page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'BASIC Programming Studio' }),
        h('p', { class: 'sub', text: 'Write, run, save, and load programs in Classic Numbered Microsoft BASIC, Structured GFA-BASIC, or Event-Driven Visual Basic.' })
      )
    );

    // Dialect selector
    const dBar = h('div', { class: 'seg-inline' });
    [
      ['ms', '10 Microsoft BASIC'],
      ['gfa', '⚡ GFA-BASIC'],
      ['vb', '🪟 Visual Basic']
    ].forEach(([k, lbl]) => {
      dBar.append(h('button', {
        type: 'button', class: BS.dialect === k ? 'on' : '', text: lbl,
        onclick: () => {
          BS.dialect = k;
          BS.name = SAMPLES[k][0].name;
          BS.code = SAMPLES[k][0].code;
          renderBasic(host, ctx);
          if (ctx.syncRibbon) ctx.syncRibbon();
        }
      }));
    });

    // Program picker + Save/Load toolbar
    const allSamples = SAMPLES[BS.dialect];
    const myProgs = BS.saved.filter(p => p.dialect === BS.dialect);
    const progSel = h('select', {
      'aria-label': 'Load sample or saved program',
      onchange: () => {
        const found = [...allSamples, ...BS.saved].find(x => x.id === progSel.value);
        if (found) { BS.name = found.name; BS.code = found.code; renderBasic(host, ctx); }
      }
    },
      h('optgroup', { label: 'Built-in Examples' }, allSamples.map(p => h('option', { value: p.id, selected: BS.name === p.name, text: p.name }))),
      myProgs.length ? h('optgroup', { label: 'My Saved Programs' }, myProgs.map(p => h('option', { value: p.id, selected: BS.name === p.name, text: '★ ' + p.name }))) : null
    );
    const nameIn = h('input', { type: 'text', class: 'math-in', value: BS.name, placeholder: 'Program name…', oninput: () => { BS.name = nameIn.value; } });
    const fileIn = h('input', {
      type: 'file', accept: '.bas,.txt,.gfa,.vb', hidden: true,
      onchange: async () => {
        if (!fileIn.files[0]) return;
        BS.name = fileIn.files[0].name.replace(/\.[^.]+$/, '');
        BS.code = await fileIn.files[0].text();
        toast('Loaded ' + fileIn.files[0].name);
        renderBasic(host, ctx);
      }
    });

    const ta = h('textarea', { class: 'math-ta basic-ed', rows: 14, spellcheck: 'false' });
    ta.value = BS.code;
    ta.addEventListener('input', () => { BS.code = ta.value; });

    // Output split: Console + Graphics Canvas / Visual Basic Form
    const consoleOut = h('pre', { class: 'st-m basic-con', text: 'Ready. Click ▶ Run to execute your program.' });
    const canvas = h('canvas', { width: 360, height: 240, class: 'basic-canvas', hidden: BS.dialect === 'vb' });
    const gctx = canvas.getContext('2d');
    const formBox = h('div', { class: 'card vb-form', hidden: BS.dialect !== 'vb' }, h('p', { class: 'dim', text: 'Click ▶ Run to build and interact with your Visual Basic Form.' }));

    function clearCanvas() {
      gctx.fillStyle = '#15130b';
      gctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    clearCanvas();

    function makeFormApi() {
      formBox.replaceChildren();
      const title = h('div', { class: 'vb-title', text: 'Form1' });
      const body = h('div', { class: 'vb-body' });
      formBox.append(title, body);
      const controls = new Map();
      return {
        setTitle: t => { title.textContent = t; },
        addLabel: (id, txt) => { const el = h('div', { class: 'vb-lbl', text: txt }); controls.set(id.toUpperCase(), el); body.append(el); },
        addTextBox: (id, val) => { const el = h('input', { type: 'text', class: 'math-in', value: val }); controls.set(id.toUpperCase(), el); body.append(el); },
        addButton: (id, txt, fn) => { const el = h('button', { type: 'button', class: 'btn pri', text: txt, onclick: fn }); controls.set(id.toUpperCase(), el); body.append(el); },
        getText: id => { const el = controls.get(id.toUpperCase()); return el ? (el.tagName === 'INPUT' ? el.value : el.textContent) : ''; },
        setText: (id, val) => { const el = controls.get(id.toUpperCase()); if (!el) return; if (el.tagName === 'INPUT') el.value = val; else el.textContent = val; },
        addItem: (id, val) => { const el = controls.get(id.toUpperCase()); if (el) el.append(h('div', { text: val })); }
      };
    }

    async function runProgram() {
      if (BS.activeRun) BS.activeRun.stop();
      BS.code = ta.value;
      consoleOut.textContent = '';
      clearCanvas();
      const formApi = BS.dialect === 'vb' ? makeFormApi() : null;
      let strokeColor = '#ffd24a';
      const io = {
        print: s => { consoleOut.textContent += s; consoleOut.scrollTop = consoleOut.scrollHeight; },
        error: msg => { consoleOut.textContent += '\n[ERROR] ' + msg + '\n'; },
        toast,
        formApi,
        gfx(cmd, a) {
          canvas.hidden = false;
          if (cmd === 'cls') clearCanvas();
          else if (cmd === 'color') strokeColor = a[0];
          else if (cmd === 'pset') { gctx.fillStyle = strokeColor; gctx.fillRect(a[0], a[1], 2, 2); }
          else if (cmd === 'line') { gctx.strokeStyle = strokeColor; gctx.lineWidth = 1.5; gctx.beginPath(); gctx.moveTo(a[0], a[1]); gctx.lineTo(a[2], a[3]); gctx.stroke(); }
          else if (cmd === 'circle' || cmd === 'pcircle') { gctx.strokeStyle = strokeColor; gctx.fillStyle = strokeColor; gctx.beginPath(); gctx.arc(a[0], a[1], Math.abs(a[2]), 0, Math.PI * 2); if (cmd === 'pcircle') gctx.fill(); else gctx.stroke(); }
          else if (cmd === 'box' || cmd === 'pbox') { gctx.strokeStyle = strokeColor; gctx.fillStyle = strokeColor; if (cmd === 'pbox') gctx.fillRect(a[0], a[1], a[2] - a[0], a[3] - a[1]); else gctx.strokeRect(a[0], a[1], a[2] - a[0], a[3] - a[1]); }
          else if (cmd === 'text') { gctx.fillStyle = strokeColor; gctx.font = '14px Segoe UI, sans-serif'; gctx.fillText(a[2], a[0], a[1]); }
        }
      };
      const prog = createRuntime(BS.code, io);
      BS.activeRun = prog;
      try { await prog.run(); }
      catch (err) { io.error(err.message); }
    }

    const toolbar = h('div', { class: 'math-row' },
      h('button', { type: 'button', class: 'btn pri', text: '▶ Run', onclick: runProgram }),
      h('button', { type: 'button', class: 'btn', text: '■ Stop', onclick: () => { if (BS.activeRun) BS.activeRun.stop(); toast('Stopped'); } }),
      h('button', {
        type: 'button', class: 'btn', text: '💾 Save',
        onclick: () => {
          const nm = nameIn.value.trim() || 'Untitled BASIC';
          const ex = BS.saved.find(p => p.name === nm && p.dialect === BS.dialect);
          if (ex) ex.code = ta.value;
          else BS.saved.unshift({ id: 'b' + Date.now(), dialect: BS.dialect, name: nm, code: ta.value });
          saveSaved(BS.saved);
          toast('Saved "' + nm + '"');
          renderBasic(host, ctx);
        }
      }),
      h('button', { type: 'button', class: 'btn sm', text: '📂 Open .bas', onclick: () => fileIn.click() }),
      h('button', { type: 'button', class: 'btn sm', text: '⬇ Export .bas', onclick: () => download((nameIn.value || 'program').replace(/[^\w-]+/g, '_') + '.bas', ta.value, 'text/plain') }),
      fileIn
    );

    const split = h('div', { class: 'basic-split' },
      h('div', { class: 'basic-left' }, ta),
      h('div', { class: 'basic-right' }, formBox, canvas, h('div', { class: 'dim', style: 'font-size:.8rem', text: 'Console Output:' }), consoleOut)
    );

    const hints = {
      ms: 'MS BASIC: Numbered lines (10, 20…), PRINT, INPUT, LET, IF…THEN, FOR…NEXT, GOTO, GOSUB/RETURN, DIM, DATA/READ, CLS, COLOR, PSET, LINE, CIRCLE.',
      gfa: 'GFA-BASIC: PROCEDURE name(a, b)…RETURN, @name(…), IF…ELSEIF…ELSE…ENDIF, REPEAT…UNTIL, DO…LOOP (EXIT IF), WHILE…WEND, INC/DEC, PLOT, DRAW x1,y1 TO x2,y2, BOX/PBOX, CIRCLE/PCIRCLE, TEXT.',
      vb: 'Visual Basic: Form.Title, AddLabel, AddTextBox, AddButton, GetText, SetText, MsgBox, Dim, Sub btn_Click()…End Sub, If…Then…End If, For…Next, Val(), Str$(), Round().'
    };

    page.append(dBar, h('div', { class: 'math-row' }, progSel, nameIn), toolbar, split, h('p', { class: 'dim', style: 'font-size:.84rem;margin-top:8px', text: hints[BS.dialect] }));
    host.append(page);
  }

  function setDialect(k) {
    if (!SAMPLES[k]) return;
    BS.dialect = k;
    BS.name = SAMPLES[k][0].name;
    BS.code = SAMPLES[k][0].code;
  }

  LC.basic = { state: BS, setDialect, render: renderBasic, createRuntime };
})();
