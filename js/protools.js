/* LibraryCraft Pro Tools:
 * 1. Boolean Logic Truth Table & IPv4/CIDR Subnet Calculator (Computers)
 * 2. Printable Study-Packet & Handout Builder (Learn)
 * 3. Student Answer Grader & Test Analytics (Learn)
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------------------------------------------------------------- 1. BOOLEAN LOGIC & IPv4 SUBNET LAB
  function evalBoolExpr(raw, env) {
    const s = String(raw || '')
      .replace(/<->|↔/g, ' == ').replace(/->|→/g, ' IMP ')
      .replace(/\bNAND\b/gi, ' NAND ').replace(/\bNOR\b/gi, ' NOR ').replace(/\bXOR\b|\^/gi, ' XOR ')
      .replace(/\bAND\b|&&|∧/gi, ' AND ').replace(/\bOR\b|\|\||∨/gi, ' OR ').replace(/\bNOT\b|!|~|¬/gi, ' NOT ');
    const toks = s.match(/\(|\)|==|IMP|NAND|NOR|XOR|AND|OR|NOT|[A-Za-z][A-Za-z0-9_]*|[01]/g) || [];
    let p = 0;
    const peek = () => toks[p], next = () => toks[p++];
    function pImp() {
      let a = pOr();
      while (peek() === 'IMP' || peek() === '==') {
        const op = next(), b = pOr();
        a = op === 'IMP' ? (!a || b) : (a === b);
      }
      return a;
    }
    function pOr() {
      let a = pAnd();
      while (peek() === 'OR' || peek() === 'XOR' || peek() === 'NOR') {
        const op = next(), b = pAnd();
        a = op === 'OR' ? (a || b) : op === 'XOR' ? (a !== b) : !(a || b);
      }
      return a;
    }
    function pAnd() {
      let a = pNot();
      while (peek() === 'AND' || peek() === 'NAND') {
        const op = next(), b = pNot();
        a = op === 'AND' ? (a && b) : !(a && b);
      }
      return a;
    }
    function pNot() {
      if (peek() === 'NOT') { next(); return !pNot(); }
      return pAtom();
    }
    function pAtom() {
      const tk = next();
      if (!tk) throw new Error('Incomplete expression');
      if (tk === '(') { const v = pImp(); if (peek() === ')') next(); return v; }
      if (tk === '1' || tk.toUpperCase() === 'TRUE') return true;
      if (tk === '0' || tk.toUpperCase() === 'FALSE') return false;
      return !!env[tk.toUpperCase()];
    }
    return pImp();
  }

  function calcSubnet(cidr) {
    const m = String(cidr || '').trim().match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)\s*\/\s*(\d+)$/);
    if (!m) throw new Error('Enter IPv4/CIDR like 192.168.43.8/24');
    const oct = [1, 2, 3, 4].map(i => Number(m[i])), pre = Number(m[5]);
    if (oct.some(o => o < 0 || o > 255) || pre < 0 || pre > 32) throw new Error('Octets must be 0–255 and prefix 0–32');
    const ip = (((oct[0] << 24) | (oct[1] << 16) | (oct[2] << 8) | oct[3]) >>> 0);
    const mask = pre === 0 ? 0 : ((0xFFFFFFFF << (32 - pre)) >>> 0);
    const wild = (~mask) >>> 0;
    const net = (ip & mask) >>> 0;
    const bcast = (net | wild) >>> 0;
    const toIp = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
    const toBin = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].map(x => x.toString(2).padStart(8, '0')).join('.');
    const total = Math.pow(2, 32 - pre);
    const usable = pre >= 31 ? (pre === 32 ? 1 : 2) : Math.max(0, total - 2);
    const priv = (oct[0] === 10) || (oct[0] === 172 && oct[1] >= 16 && oct[1] <= 31) || (oct[0] === 192 && oct[1] === 168);
    return {
      ip: toIp(ip), prefix: pre, net: toIp(net), bcast: toIp(bcast), mask: toIp(mask), wild: toIp(wild),
      first: pre >= 31 ? toIp(net) : toIp(net + 1),
      last: pre >= 31 ? toIp(bcast) : toIp(bcast - 1),
      total, usable, scope: priv ? 'Private (RFC 1918)' : (oct[0] === 127 ? 'Loopback' : 'Public'),
      binIp: toBin(ip), binMask: toBin(mask)
    };
  }

  function renderNetLogic(host, ctx) {
    const { h } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Boolean Logic Truth Table & IPv4 Subnet Calculator' }),
        h('p', { class: 'sub', text: 'Generate truth tables for logic expressions and calculate IPv4/CIDR network subnets.' })
      )
    );

    // 1. Boolean Truth Table
    const bCard = h('div', { class: 'card', style: 'margin-bottom:14px' }, h('h2', { text: 'Boolean Logic Truth Table Generator' }));
    const bIn = h('input', { type: 'text', class: 'math-in', value: '(A AND B) OR NOT C', placeholder: 'e.g. (A AND B) OR NOT C, A XOR B, A -> B' });
    const bOut = h('div');
    function runBool() {
      bOut.replaceChildren();
      const expr = bIn.value.trim();
      if (!expr) return;
      const KW = new Set(['AND','OR','NOT','XOR','NAND','NOR','IMP','TRUE','FALSE']);
      const vars = Array.from(new Set((expr.match(/[A-Za-z][A-Za-z0-9_]*/g) || []).map(v => v.toUpperCase()).filter(v => !KW.has(v)))).slice(0, 5);
      if (!vars.length) { bOut.append(h('p', { class: 'dim', text: 'Use variables like A, B, C.' })); return; }
      const rows = 1 << vars.length;
      const tbl = h('table', { class: 'sweep-tbl' }, h('tr', null, ...vars.map(v => h('th', { text: v })), h('th', { text: expr })));
      let trues = 0;
      try {
        for (let r = 0; r < rows; r++) {
          const env = {};
          const cells = vars.map((v, idx) => {
            const bit = Boolean((r >> (vars.length - 1 - idx)) & 1);
            env[v] = bit;
            return h('td', { text: bit ? '1' : '0' });
          });
          const res = evalBoolExpr(expr, env);
          if (res) trues++;
          cells.push(h('td', { style: `font-weight:700;color:${res ? '#2e7d32' : '#c62828'}`, text: res ? '1 (TRUE)' : '0 (FALSE)' }));
          tbl.append(h('tr', null, cells));
        }
        const kind = trues === rows ? 'Tautology (always TRUE)' : trues === 0 ? 'Contradiction (always FALSE)' : `Satisfiable (${trues} of ${rows} rows TRUE)`;
        bOut.append(h('p', { class: 'dim', style: 'margin:6px 0', text: kind }), tbl);
      } catch (e) { bOut.append(h('p', { class: 'math-err', text: e.message })); }
    }
    bIn.addEventListener('input', runBool);
    bCard.append(h('div', { class: 'math-row' }, bIn), bOut);
    runBool();

    // 2. IPv4 / CIDR Subnet Calculator
    const nCard = h('div', { class: 'card' }, h('h2', { text: 'IPv4 / CIDR Subnet Calculator' }));
    const nIn = h('input', { type: 'text', class: 'math-in', value: '192.168.43.8/24', placeholder: 'e.g. 192.168.43.8/24 or 10.0.0.1/16' });
    const nOut = h('div');
    function runNet() {
      nOut.replaceChildren();
      try {
        const s = calcSubnet(nIn.value);
        nOut.append(
          h('div', { class: 'pt-props' },
            h('div', null, h('span', { class: 'dim', text: 'Network Address' }), h('strong', { text: `${s.net}/${s.prefix}` })),
            h('div', null, h('span', { class: 'dim', text: 'Broadcast Address' }), h('strong', { text: s.bcast })),
            h('div', null, h('span', { class: 'dim', text: 'Subnet Mask' }), h('strong', { text: s.mask })),
            h('div', null, h('span', { class: 'dim', text: 'Wildcard Mask' }), h('strong', { text: s.wild })),
            h('div', null, h('span', { class: 'dim', text: 'Usable Host Range' }), h('strong', { text: `${s.first} – ${s.last}` })),
            h('div', null, h('span', { class: 'dim', text: 'Usable / Total Hosts' }), h('strong', { text: `${s.usable.toLocaleString()} / ${s.total.toLocaleString()} (${s.scope})` })),
            h('div', { style: 'grid-column:1 / -1' }, h('span', { class: 'dim', text: 'Binary IP / Mask' }), h('strong', { style: 'font-family:ui-monospace,Consolas,monospace;font-size:.82rem', text: `${s.binIp}  /  ${s.binMask}` }))
          )
        );
      } catch (e) { nOut.append(h('p', { class: 'math-err', text: e.message })); }
    }
    nIn.addEventListener('input', runNet);
    nCard.append(h('div', { class: 'math-row' }, nIn), nOut);
    runNet();

    page.append(bCard, nCard);
    host.append(page);
  }

  // ---------------------------------------------------------------- 2. PRINTABLE STUDY-PACKET BUILDER
  function renderPacket(host, ctx) {
    const { h, download } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Printable Study-Packet & Handout Builder' }),
        h('p', { class: 'sub', text: 'Bundle a Course, Flashcard Sheet, Student Test, and Formula Cheat Sheet into one clean print/PDF-ready handout.' })
      )
    );
    const L = LC.learn ? LC.learn.state : { courses: [], decks: [], tests: [] };
    const titleIn = h('input', { type: 'text', class: 'math-in', value: 'LibraryCraft Study Packet' });
    const cSel = h('select', null, h('option', { value: '', text: 'No course' }), L.courses.map(c => h('option', { value: c.id, text: 'Course: ' + c.title })));
    const dSel = h('select', null, h('option', { value: '', text: 'No flashcard deck' }), L.decks.map(d => h('option', { value: d.id, text: 'Deck: ' + d.name })));
    const tSel = h('select', null, h('option', { value: '', text: 'No student test' }), L.tests.map(t => h('option', { value: t.id, text: 'Test: ' + t.title })));
    const fCats = LC.math ? Array.from(new Set(LC.math.FORMULAS.map(f => f.cat))) : [];
    const fSel = h('select', null, h('option', { value: '', text: 'No formula sheet' }), fCats.map(c => h('option', { value: c, text: 'Formulas: ' + c })));
    if (L.courses[0]) cSel.value = L.courses[0].id;
    if (L.decks[0]) dSel.value = L.decks[0].id;
    if (L.tests[0]) tSel.value = L.tests[0].id;
    const incKey = h('input', { type: 'checkbox', checked: true });

    function buildHtml() {
      const parts = [`<h1>${esc(titleIn.value || 'Study Packet')}</h1>`];
      const course = L.courses.find(c => c.id === cSel.value);
      if (course) {
        parts.push(`<h2>Course: ${esc(course.title)}</h2><p>${esc(course.desc)}</p>`);
        course.lessons.forEach(l => parts.push(`<h3>${esc(l.title)}</h3><p style="white-space:pre-wrap">${esc(l.body.replace(/\[\[([^\]]+)\]\]/g, '$1'))}</p>`));
      }
      const deck = L.decks.find(d => d.id === dSel.value);
      if (deck && deck.cards.length) {
        parts.push(`<h2>Flashcard Study Sheet: ${esc(deck.name)}</h2><table border="1" cellspacing="0" cellpadding="6" style="width:100%;border-collapse:collapse"><tr><th>Front</th><th>Back</th></tr>` +
          deck.cards.map(c => `<tr><td><b>${esc(c.front)}</b></td><td>${esc(c.back)}</td></tr>`).join('') + '</table>');
      }
      if (fSel.value && LC.math) {
        const fs = LC.math.FORMULAS.filter(f => f.cat === fSel.value);
        parts.push(`<h2>Formula Cheat Sheet (${esc(fSel.value)})</h2>` + fs.map(f => `<p><b>${esc(f.name)}:</b> <code>${esc(f.eq)}</code> — ${esc(f.desc)}</p>`).join(''));
      }
      const test = L.tests.find(t => t.id === tSel.value);
      if (test && test.questions.length) {
        parts.push(`<div style="page-break-before:always"><h2>Student Test: ${esc(test.title)}</h2><p>Name: __________________________ &nbsp; Date: ____________</p>` +
          test.questions.map((q, i) => `<p><b>${i + 1}. ${esc(q.prompt)}</b> (${q.points || 1} pt)</p>` + (q.choices && q.choices.length ? '<ul>' + q.choices.map(ch => `<li>☐ ${esc(ch)}</li>`).join('') + '</ul>' : '<p>Answer: ______________________________</p>')).join('') + '</div>');
        if (incKey.checked) {
          parts.push(`<div style="page-break-before:always"><h2>Scoring Key (${esc(test.keyCode || '')})</h2>` + test.questions.map((q, i) => `<p><b>${i + 1}.</b> ${esc(q.answer)} (${q.points || 1} pt)${q.explain ? ' — ' + esc(q.explain) : ''}</p>`).join('') + '</div>');
        }
      }
      return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(titleIn.value)}</title></head><body style="font:14px/1.5 Segoe UI,system-ui,sans-serif;max-width:800px;margin:20px auto;padding:0 16px;color:#111">${parts.join('\n')}</body></html>`;
    }

    const preview = h('div', { class: 'card', style: 'margin-top:12px' });
    const showPrev = () => {
      const html = buildHtml();
      const iframe = h('iframe', { style: 'width:100%;height:420px;border:1px solid var(--line2);border-radius:8px;background:#fff' });
      iframe.srcdoc = html;
      preview.replaceChildren(iframe);
    };

    const card = h('div', { class: 'card' },
      h('div', { class: 'math-row' }, h('span', { class: 'dim', text: 'Title:' }), titleIn),
      h('div', { class: 'math-row' }, cSel, dSel, tSel, fSel),
      h('div', { class: 'math-row' },
        h('label', { class: 'chk' }, incKey, ' Include Scoring Key page'),
        h('button', { type: 'button', class: 'btn pri', text: '👁 Preview Packet', onclick: showPrev }),
        h('button', { type: 'button', class: 'btn', text: '🖨 Print / Save PDF', onclick: () => { const w = window.open('', '_blank'); if (w) { w.document.write(buildHtml()); w.document.close(); w.print(); } } }),
        h('button', { type: 'button', class: 'btn sm', text: '⬇ Download .html', onclick: () => download((titleIn.value || 'study-packet').replace(/[^\w-]+/g, '_') + '.html', buildHtml(), 'text/html') })
      )
    );
    page.append(card, preview);
    host.append(page);
    showPrev();
  }

  // ---------------------------------------------------------------- 3. STUDENT ANSWER GRADER & ANALYTICS
  function renderGrader(host, ctx) {
    const { h, toast, download } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Student Answer Grader & Test Analytics' }),
        h('p', { class: 'sub', text: 'Score multiple student submissions against a LibraryCraft Test or loaded Scoring Key .json and export results to CSV.' })
      )
    );
    const L = LC.learn ? LC.learn.state : { tests: [] };
    let activeKey = L.tests[0] ? { testTitle: L.tests[0].title, keyCode: L.tests[0].keyCode, answers: L.tests[0].questions.map((q, i) => ({ num: i + 1, answer: q.answer, points: q.points || 1 })) } : { testTitle: 'Custom Key', keyCode: 'KEY', answers: [] };

    const tSel = h('select', {
      onchange: () => {
        const t = L.tests.find(x => x.id === tSel.value);
        if (t) { activeKey = { testTitle: t.title, keyCode: t.keyCode, answers: t.questions.map((q, i) => ({ num: i + 1, answer: q.answer, points: q.points || 1 })) }; gradeNow(); }
      }
    }, L.tests.map(t => h('option', { value: t.id, text: `${t.title} (${t.keyCode || ''})` })));

    const keyFile = h('input', {
      type: 'file', accept: '.json', hidden: true,
      onchange: async () => {
        try {
          const obj = JSON.parse(await keyFile.files[0].text());
          if (obj && Array.isArray(obj.answers)) { activeKey = obj; toast('Loaded Scoring Key: ' + (obj.testTitle || obj.keyCode)); gradeNow(); }
          else toast('Not a valid Scoring Key .json');
        } catch (e) { toast('Could not read key file'); }
      }
    });

    const subTa = h('textarea', { class: 'math-ta sharp-code', rows: 6, placeholder: 'One student per line: Student Name | ans1, ans2, ans3' });
    subTa.value = 'Alice | Gold, True, 404\nBen | Silver, True, 404\nCara | Gold, False, 500\nDevon | Gold, True, 404';
    const outBox = h('div');
    let lastCsv = '';

    function gradeNow() {
      outBox.replaceChildren();
      const keyAns = activeKey.answers || [];
      if (!keyAns.length) { outBox.append(h('p', { class: 'empty', text: 'Select a test or load a Scoring Key .json first.' })); return; }
      const totalPts = keyAns.reduce((s, a) => s + (Number(a.points) || 1), 0);
      const lines = subTa.value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const missCounts = new Array(keyAns.length).fill(0);
      const rows = [];
      const csv = ['Student,Score,Possible,Percent,Grade'];

      lines.forEach(line => {
        const [namePart, ansPart] = line.includes('|') ? line.split('|') : ['Student', line];
        const name = (namePart || 'Student').trim();
        const given = (ansPart || '').split(',').map(x => x.trim());
        let earned = 0;
        keyAns.forEach((k, i) => {
          const ok = String(given[i] || '').toLowerCase() === String(k.answer || '').toLowerCase();
          if (ok) earned += (Number(k.points) || 1);
          else missCounts[i]++;
        });
        const pct = totalPts ? Math.round((earned / totalPts) * 100) : 0;
        const gr = pct >= 90 ? 'A' : pct >= 80 ? 'B' : pct >= 70 ? 'C' : pct >= 60 ? 'D' : 'F';
        rows.push({ name, earned, totalPts, pct, gr });
        csv.push(`"${name.replace(/"/g, '""')}",${earned},${totalPts},${pct}%,${gr}`);
      });
      lastCsv = csv.join('\n') + '\n';

      if (!rows.length) return;
      const avg = Math.round(rows.reduce((s, r) => s + r.pct, 0) / rows.length);
      const pass = rows.filter(r => r.pct >= 70).length;
      const hardestIdx = missCounts.indexOf(Math.max(...missCounts));

      const tbl = h('table', { class: 'sweep-tbl' }, h('tr', null, h('th', { text: 'Student' }), h('th', { text: 'Score' }), h('th', { text: '%' }), h('th', { text: 'Grade' })));
      rows.forEach(r => tbl.append(h('tr', null, h('td', { style: 'font-family:inherit;font-weight:600', text: r.name }), h('td', { text: `${r.earned} / ${r.totalPts}` }), h('td', { text: r.pct + '%' }), h('td', { style: 'font-weight:700', text: r.gr }))));

      outBox.append(
        h('div', { class: 'stat-grid' },
          h('div', { class: 'card stat' }, h('b', { text: String(rows.length) }), h('span', { text: 'Students Graded' })),
          h('div', { class: 'card stat' }, h('b', { text: avg + '%' }), h('span', { text: 'Class Average' })),
          h('div', { class: 'card stat' }, h('b', { text: `${pass} / ${rows.length}` }), h('span', { text: 'Passing (≥ 70%)' })),
          h('div', { class: 'card stat' }, h('b', { text: missCounts[hardestIdx] ? `Q${hardestIdx + 1} (${missCounts[hardestIdx]} missed)` : 'None' }), h('span', { text: 'Most Missed Question' }))
        ),
        h('div', { class: 'card' }, tbl)
      );
    }

    subTa.addEventListener('input', gradeNow);
    page.append(
      h('div', { class: 'math-row' }, tSel, h('button', { type: 'button', class: 'btn sm', text: '📂 Load Key .json', onclick: () => keyFile.click() }), h('button', { type: 'button', class: 'btn pri sm', text: '⬇ Export Grades .csv', onclick: () => download('graded-results.csv', lastCsv, 'text/csv') }), keyFile),
      h('p', { class: 'dim', style: 'margin:4px 0', text: 'Format: Student Name | answer1, answer2, answer3 (one student per line)' }),
      subTa, outBox
    );
    host.append(page);
    gradeNow();
  }

  LC.protools = { renderNetLogic, renderPacket, renderGrader, evalBoolExpr, calcSubnet };
})();
