// Scans the words that have no definition and looks for a likely match among the words that do:
// another spelling (hyphen / space / and / &), a base form (plural, -ed, -ing ...), or the same letters without the hyphen.
// Writes data/mined.js (loaded by the Fill in tab, Mined matches). Run: node build/mine_stubs.js
const fs = require('fs');
global.window = global; global.document = {};
eval(fs.readFileSync('js/data.js', 'utf8'));
eval(fs.readFileSync('data/index.js', 'utf8'));
eval(fs.readFileSync('data/lists.js', 'utf8'));
LC.provider = { loadIndex: async () => LC._index, getLists: async () => LC._lists };
const DEF = 1 | 2 | 4 | 8 | 256 | 512;
(async () => {
  await LC.init();
  const n = LC.count();
  const isDef = w => LC.has(w) && (LC.flagsOf(w) & DEF) !== 0;
  const variants = w => {
    const toks = w.replace(/&/g, ' and ').split(/[\s-]+/).filter(Boolean);
    if (toks.length < 2) return [];
    const f = [toks.join(' '), toks.join('-')];
    if (toks.includes('and')) { const a = toks.map(t => t === 'and' ? '&' : t); f.push(a.join(' '), a.join(' ').replace(/ & /g, '&')); }
    return f.filter((v, i) => v !== w && f.indexOf(v) === i);
  };
  const items = {};
  const stats = { stubs: 0, matched: 0, alt: 0, form: 0, closed: 0, unmatched: 0, unmatchedKinds: { hyphenated: 0, phrase: 0, apostrophe: 0, digits: 0, plain: 0, other: 0 } };
  for (let i = 0; i < n; i++) {
    const w = LC.wordAt(i);
    if (LC.flagsAt(i) & DEF) continue;
    stats.stubs++;
    let hit = null;
    const v = variants(w).find(isDef);
    if (v) hit = [v, 'alt'];
    if (!hit) { const b = LC.baseForms(w).find(x => x !== w && isDef(x)); if (b) hit = [b, 'form']; }
    if (!hit && /[-\s]/.test(w)) { const c = w.replace(/[-\s]/g, ''); if (c !== w && isDef(c)) hit = [c, 'closed']; }
    if (hit) { items[w] = hit; stats.matched++; stats[hit[1]]++; }
    else {
      stats.unmatched++;
      const k = /\d/.test(w) ? 'digits' : /'/.test(w) ? 'apostrophe' : /\s/.test(w) ? 'phrase' : /-/.test(w) ? 'hyphenated' : /^[a-z]+$/.test(w) ? 'plain' : 'other';
      stats.unmatchedKinds[k]++;
    }
  }
  fs.writeFileSync('data/mined.js', 'LC.mined(' + JSON.stringify({ v: 1, built: new Date().toISOString().slice(0, 10), stats, items }) + ');\n');
  console.log(JSON.stringify(stats), (fs.statSync('data/mined.js').size / 1e6).toFixed(1) + ' MB');
})();
