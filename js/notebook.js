/* LibraryCraft Multi-Page Formula Notebook & Document Inspector:
 * - Paste or open a multi-page document (.txt, .md, .html) split into pages by `---` or `# Page` headings
 * - Auto-extracts every formula across pages, evaluates live across sections, and detects:
 *     * undefined variables
 *     * conflicting re-definitions across pages
 *     * division by zero / evaluation errors / unbalanced equations
 * - One-click "Open in Formula Studio" on any extracted formula
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  const DEFAULT_DOC = `# Page 1: Project Budget & Assumptions
We are planning a small workshop build. Change any assumption below and watch Page 2 & Page 3 update automatically.

unit_cost = 42.50
units = 120
overhead = 1800
tax_pct = 8.25

---
# Page 2: Cost & Break-Even Analysis
Direct material cost plus fixed overhead:

materials = unit_cost * units
subtotal = materials + overhead
tax_amount = subtotal * (tax_pct / 100)
total_cost = subtotal + tax_amount

---
# Page 3: Pricing & Margin Check
Target selling price per unit and net profit:

sell_price = 75
revenue = sell_price * units
profit = revenue - total_cost
margin_pct = (profit / revenue) * 100
`;

  function loadDoc() {
    try { return localStorage.getItem('lc.notebook.doc') || DEFAULT_DOC; } catch (e) { return DEFAULT_DOC; }
  }
  function saveDoc(s) {
    try { localStorage.setItem('lc.notebook.doc', s); } catch (e) {}
  }

  function inspectDocument(text) {
    const rawPages = String(text || '').split(/^\s*---\s*$/m);
    const pages = [];
    const env = {};
    const definedOn = {};  // varName -> [{ page, line }]
    const allWarnings = [];
    const formulas = [];

    const BUILTIN = new Set([
      'sqrt','cbrt','root','abs','sign','trunc','fract','floor','ceil','round','clamp','lerp','mod','hypot',
      'sin','cos','tan','asin','acos','atan','sinh','cosh','tanh','deg','rad','log','ln','log2','exp','pow',
      'min','max','gcd','lcm','ncr','npr','sum','avg','mean','median','variance','stdev','range',
      'fv','pv','pmt','pct','pctchg','if','between','c2f','f2c','c2k','k2c','km2mi','mi2km','kg2lb','lb2kg',
      'pi','e','phi','tau','g','c0'
    ]);

    rawPages.forEach((raw, pIdx) => {
      const lines = raw.split(/\r?\n/);
      const titleLine = lines.find(l => l.trim().startsWith('#'));
      const title = titleLine ? titleLine.replace(/^#+\s*/, '').trim() : `Page ${pIdx + 1}`;
      const pageFormulas = [];

      lines.forEach((line, lIdx) => {
        const t = line.trim();
        if (!t || t.startsWith('#') || t.startsWith('//') || t.startsWith('<!--')) return;
        // Detect formula-like lines: "var = expr" or "expr1 = expr2" (must contain = and math-looking tokens, not prose sentences)
        const eqIdx = t.indexOf('=');
        if (eqIdx <= 0 || t.includes('==')) return;
        const lhs = t.slice(0, eqIdx).trim(), rhs = t.slice(eqIdx + 1).trim();
        if (!lhs || !rhs) return;
        // Skip prose lines with multiple spaces on LHS unless it has math operators
        const isAssign = /^[A-Za-z_][A-Za-z0-9_]*$/.test(lhs);
        const isMathEq = !isAssign && /[+\-*/^()]/.test(lhs) && /^[A-Za-z0-9_+\-*/^().\s]+$/.test(lhs);
        if (!isAssign && !isMathEq) return;
        if (!/^[A-Za-z0-9_+\-*/^().,\s]+$/.test(rhs)) return;

        const rVars = (rhs.match(/[A-Za-z_][A-Za-z0-9_]*/g) || []).filter(v => !BUILTIN.has(v.toLowerCase()));
        const lVars = isAssign ? [] : (lhs.match(/[A-Za-z_][A-Za-z0-9_]*/g) || []).filter(v => !BUILTIN.has(v.toLowerCase()));
        const deps = Array.from(new Set([...lVars, ...rVars]));
        const missing = deps.filter(v => !Object.prototype.hasOwnProperty.call(env, v));
        if (missing.length) {
          allWarnings.push(`Page ${pIdx + 1} (${title}): "${t}" uses undefined variable(s): ${missing.join(', ')}`);
        }

        let val = null, err = null, lVal = null, rVal = null;
        try {
          if (isAssign) {
            val = LC.math.evaluate(rhs, env, true);
            if (definedOn[lhs]) {
              allWarnings.push(`Page ${pIdx + 1}: "${lhs}" was already defined on Page ${definedOn[lhs][0].page} (re-defined here).`);
              definedOn[lhs].push({ page: pIdx + 1, line: lIdx + 1 });
            } else {
              definedOn[lhs] = [{ page: pIdx + 1, line: lIdx + 1 }];
            }
            env[lhs] = val;
          } else {
            lVal = LC.math.evaluate(lhs, env, true);
            rVal = LC.math.evaluate(rhs, env, true);
            if (Math.abs(lVal - rVal) > 1e-6) {
              allWarnings.push(`Page ${pIdx + 1}: Equation "${t}" is not balanced (Left = ${lVal}, Right = ${rVal}).`);
            }
          }
        } catch (e) {
          err = e.message;
          allWarnings.push(`Page ${pIdx + 1}: "${t}" → ${err}`);
        }

        const rec = { page: pIdx + 1, title, line: lIdx + 1, raw: t, isAssign, lhs, rhs, deps, val, lVal, rVal, err };
        pageFormulas.push(rec);
        formulas.push(rec);
      });

      pages.push({ num: pIdx + 1, title, raw: raw.trim(), formulas: pageFormulas });
    });

    return { pages, formulas, env, warnings: allWarnings };
  }

  function fmt(x) {
    if (typeof x !== 'number' || !Number.isFinite(x)) return String(x);
    if (Math.abs(x) < 1e-10) return '0';
    return Number(x.toPrecision(7)).toString();
  }

  function renderNotebook(host, ctx) {
    const { h, toast, download } = ctx;
    host.replaceChildren();
    const wrap = h('div', { class: 'studio-wrap' });

    const ta = h('textarea', { class: 'math-ta sharp-code', rows: 12, placeholder: 'Paste or write multi-page notes with formulas. Separate pages with ---' });
    ta.value = loadDoc();

    const fileIn = h('input', {
      type: 'file', accept: '.txt,.md,.html', hidden: true,
      onchange: async () => {
        if (!fileIn.files[0]) return;
        let txt = await fileIn.files[0].text();
        if (fileIn.files[0].name.endsWith('.html')) txt = txt.replace(/<[^>]+>/g, '\n');
        ta.value = txt; saveDoc(txt); toast('Opened ' + fileIn.files[0].name); refresh();
      }
    });

    const outBox = h('div', { class: 'nb-out' });

    function refresh() {
      saveDoc(ta.value);
      const info = inspectDocument(ta.value);
      outBox.replaceChildren();

      // Summary bar
      outBox.append(
        h('div', { class: 'mf-balance ' + (info.warnings.length ? 'off' : 'ok') },
          h('strong', { text: `${info.pages.length} page(s) · ${info.formulas.length} formula(s) extracted · ${Object.keys(info.env).length} live variable(s)` }),
          h('span', { text: info.warnings.length ? `${info.warnings.length} warning(s) found below` : '✔ All formulas evaluated cleanly across every page' })
        )
      );

      // Warnings
      info.warnings.forEach(w => outBox.append(h('div', { class: 'studio-warn', text: '⚠ ' + w })));

      // Per-page breakdown
      info.pages.forEach(pg => {
        const card = h('div', { class: 'card', style: 'margin-top:10px' },
          h('div', { class: 'f-head' }, h('strong', { text: `Page ${pg.num}: ${pg.title}` }), h('span', { class: 'pill', text: `${pg.formulas.length} formula(s)` }))
        );
        if (!pg.formulas.length) {
          card.append(h('p', { class: 'dim', text: 'No formulas detected on this page.' }));
        } else {
          const tbl = h('table', { class: 'sweep-tbl' }, h('tr', null, h('th', { text: 'Formula' }), h('th', { text: 'Live Value' }), h('th', { text: 'Action' })));
          pg.formulas.forEach(f => {
            const valTxt = f.err ? ('⚠ ' + f.err) : (f.isAssign ? fmt(f.val) : `L=${fmt(f.lVal)}, R=${fmt(f.rVal)}`);
            tbl.append(h('tr', null,
              h('td', { text: f.raw }),
              h('td', { text: valTxt }),
              h('td', null, h('button', {
                type: 'button', class: 'btn sm', text: '🧪 Studio',
                onclick: () => {
                  if (LC.studio) {
                    LC.studio.state.name = `${f.title} (${f.lhs})`;
                    LC.studio.state.code = f.raw;
                    LC.studio.state.vals = Object.assign({}, info.env);
                    if (ctx.openMathMode) ctx.openMathMode('studio');
                  }
                }
              }))
            ));
          });
          card.append(tbl);
        }
        outBox.append(card);
      });
    }

    ta.addEventListener('input', refresh);
    const bar = h('div', { class: 'math-row' },
      h('button', { type: 'button', class: 'btn pri', text: '📂 Open .txt / .md / .html', onclick: () => fileIn.click() }),
      h('button', { type: 'button', class: 'btn', text: 'Reset Sample', onclick: () => { ta.value = DEFAULT_DOC; refresh(); } }),
      h('button', { type: 'button', class: 'btn sm', text: '⬇ Export .md', onclick: () => download('librarycraft-notebook.md', ta.value, 'text/markdown') }),
      fileIn
    );

    wrap.append(bar, ta, outBox);
    host.append(wrap);
    refresh();
  }

  LC.notebook = { render: renderNotebook, inspectDocument };
})();
