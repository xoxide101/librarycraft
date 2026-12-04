/* LibraryCraft data layer: the word index (always in memory), search helpers, and pluggable entry providers.
 *   static  - built-in script shards in data/s/ (default; no server needed, also works from file://)
 *   api     - PHP + SQLite/MariaDB/MySQL (see api/), configured in the Data tab
 * A provider only has to supply: loadIndex(), getEntry(word), getLists().
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});
  const V = window.LC_V || '1';
  const BASE = window.LC_BASE || '';   // where data/ is, when another Craft app loads the engine (craft-words.js sets '../librarycraft/')
  const F = { W: 1, O: 2, T: 4, G: 8, L: 16, M: 32, R: 64, V: 128, X: 256, U: 512 };
  LC.F = F;

  // ---- script-tag loading (so shards work from file://) -------------------------------------------------------
  const shards = {};
  const inflight = new Map();
  LC.s = (key, body) => { shards[key] = body; };
  LC.index = o => { LC._index = o; };
  LC.lists = o => { LC._lists = o; };
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.charset = 'utf-8';
      s.onload = () => { s.remove(); resolve(); };
      s.onerror = () => { s.remove(); reject(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }

  // ---- the in-memory index ------------------------------------------------------------------------------------
  let words = [], flags = '', splits = new Set();
  LC.stats = {};
  const ak = ch => {
    const d = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return /^[a-z]+$/.test(d) ? d : '_';
  };
  const prefix = (w, n) => Array.from(w).slice(0, n).map(ak).join('').padEnd(n, '_');
  LC.shardKey = w => {
    let d = 2, p = prefix(w, d);
    while (splits.has(p)) {
      if (Array.from(w).length > d) { d++; p = prefix(w, d); } else return p + '_';
    }
    return p;
  };
  const lowerBound = q => {
    let lo = 0, hi = words.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (words[m] < q) lo = m + 1; else hi = m; }
    return lo;
  };
  LC.indexOf = q => { const i = lowerBound(q); return words[i] === q ? i : -1; };
  LC.has = q => LC.indexOf(q) >= 0;
  LC.flagsOf = q => { const i = LC.indexOf(q); return i < 0 ? 0 : flags.charCodeAt(i) - 48; };
  LC.wordAt = i => words[i];
  LC.flagsAt = i => flags.charCodeAt(i) - 48;
  LC.count = () => words.length;
  LC.nearby = (q, before, after) => {
    const i = lowerBound(q);
    return { words: words.slice(Math.max(0, i - before), i + after), at: Math.min(i, words.length - 1), start: Math.max(0, i - before) };
  };
  LC.norm = s => (s || '').normalize('NFC').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  LC.stripPunct = s => s.replace(/^[\s"'\u201c\u201d.,;:!?()\[\]]+|[\s"'\u201c\u201d.,;:!?()\[\]]+$/g, '');

  const score = f => ((f & (F.O | F.T | F.L)) ? 2 : 0) + ((f & (F.W | F.G)) ? 1 : 0);

  LC.complete = (q, n = 8) => {
    q = LC.norm(q);
    if (!q) return [];
    let i = lowerBound(q);
    const out = [];
    for (; i < words.length && words[i].startsWith(q) && out.length < 600; i++) out.push(i);
    out.sort((a, b) => score(flags.charCodeAt(b) - 48) - score(flags.charCodeAt(a) - 48) || words[a].length - words[b].length || a - b);
    return out.slice(0, n).map(i => words[i]);
  };

  // pattern: ? = one letter, * = any run of letters (crossword style)
  const rxEscape = s => s.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  const letters = s => s.replace(/[^a-z]/g, '').split('').sort().join('');
  LC.find = (o, limit = 2000) => {
    const rx = [];
    if (o.pattern) rx.push('^' + rxEscape(LC.norm(o.pattern)).replace(/\?/g, '.').replace(/\*/g, '.*') + '$');
    const pieces = [];
    if (o.starts) pieces.push('^' + rxEscape(LC.norm(o.starts)));
    if (o.ends) pieces.push(rxEscape(LC.norm(o.ends)) + '$');
    if (o.contains) pieces.push(rxEscape(LC.norm(o.contains)));
    const tests = rx.map(r => new RegExp(r));
    const starts = o.starts && LC.norm(o.starts), ends = o.ends && LC.norm(o.ends), contains = o.contains && LC.norm(o.contains);
    const anag = o.anagram ? letters(LC.norm(o.anagram)) : '';
    const sub = o.subanagram;                     // true: any word that can be made from these letters
    const mask = o.sources || 0;
    const listSet = o.list && LC.listSet(o.list);
    const out = [];
    let total = 0;
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (o.min && w.length < o.min) continue;
      if (o.max && w.length > o.max) continue;
      if (starts && !w.startsWith(starts)) continue;
      if (ends && !w.endsWith(ends)) continue;
      if (contains && !w.includes(contains)) continue;
      if (tests.length && !tests[0].test(w)) continue;
      if (mask && !((flags.charCodeAt(i) - 48) & mask)) continue;
      if (listSet && !listSet.has(w)) continue;
      if (anag) {
        if (w.length > anag.length + 4 || (!sub && w.length < anag.length)) continue;
        const lw = letters(w);
        if (!lw) continue;
        if (sub) {
          if (lw.length > anag.length || lw.length < 2) continue;
          let ok = true, p = 0;
          for (let k = 0; k < lw.length; k++) { const j = anag.indexOf(lw[k], p); if (j < 0) { ok = false; break; } p = j + 1; }
          if (!ok) continue;
        } else if (lw !== anag) continue;
      }
      total++;
      if (out.length < limit) out.push(w);
    }
    return { words: out, total };
  };

  // ---- spelling suggestions -----------------------------------------------------------------------------------
  // Damerau-Levenshtein (adjacent swaps count as one edit) with an early exit once the row minimum passes `max`.
  function lev(a, b, max) {
    const al = a.length, bl = b.length;
    if (Math.abs(al - bl) > max) return max + 1;
    let p2 = null, p1 = Array.from({ length: bl + 1 }, (_, j) => j), cur;
    for (let i = 1; i <= al; i++) {
      cur = new Array(bl + 1); cur[0] = i;
      let rowMin = i;
      for (let j = 1; j <= bl; j++) {
        const c = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + c);
        if (p2 && i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) v = Math.min(v, p2[j - 2] + 1);
        cur[j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
      p2 = p1; p1 = cur;
    }
    return p1[bl];
  }  LC.suggest = (q, n = 12) => {
    q = LC.norm(q);
    if (!q || q.length > 30) return [];
    const max = q.length <= 4 ? 1 : 2;
    const hits = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (Math.abs(w.length - q.length) > max) continue;
      const d = lev(q, w, max);
      if (d <= max) hits.push([d, i]);
    }
    hits.sort((a, b) => a[0] - b[0] || score(flags.charCodeAt(b[1]) - 48) - score(flags.charCodeAt(a[1]) - 48) || words[a[1]].length - words[b[1]].length);
    return hits.slice(0, n).map(h => words[h[1]]);
  };

  // ---- word forms: running -> run, cities -> city ----------------------------------------------------------------
  const IRREG = {
    went: 'go', gone: 'go', goes: 'go', was: 'be', were: 'be', been: 'be', is: 'be', are: 'be', am: 'be', had: 'have', has: 'have', did: 'do', done: 'do', does: 'do',
    children: 'child', men: 'man', women: 'woman', feet: 'foot', teeth: 'tooth', mice: 'mouse', geese: 'goose', people: 'person', lives: 'life', knives: 'knife', wives: 'wife',
    better: 'good', best: 'good', worse: 'bad', worst: 'bad', ran: 'run', ate: 'eat', eaten: 'eat', saw: 'see', seen: 'see', took: 'take', taken: 'take', gave: 'give', given: 'give',
    came: 'come', got: 'get', gotten: 'get', made: 'make', said: 'say', thought: 'think', told: 'tell', found: 'find', knew: 'know', known: 'know', left: 'leave', felt: 'feel',
    kept: 'keep', brought: 'bring', bought: 'buy', caught: 'catch', taught: 'teach', wrote: 'write', written: 'write', spoke: 'speak', spoken: 'speak', drove: 'drive', driven: 'drive',
    rose: 'rise', risen: 'rise', fell: 'fall', fallen: 'fall', began: 'begin', begun: 'begin', sang: 'sing', sung: 'sing', swam: 'swim', swum: 'swim', flew: 'fly', flown: 'fly',
    broke: 'break', broken: 'break', chose: 'choose', chosen: 'choose', stood: 'stand', sat: 'sit', slept: 'sleep', sold: 'sell', sent: 'send', built: 'build', lost: 'lose', won: 'win'
  };
  LC.baseForms = w => {
    const out = [];
    const add = x => { if (x && x !== w && x.length > 1 && !out.includes(x)) out.push(x); };
    if (IRREG[w]) add(IRREG[w]);
    const m = (re, f) => { const r = w.match(re); if (r) f(r); };
    m(/^(.*[^aeiou])ies$/, r => add(r[1] + 'y'));
    m(/^(.*[^aeiou])ied$/, r => add(r[1] + 'y'));
    m(/^(.+)ves$/, r => { add(r[1] + 'f'); add(r[1] + 'fe'); });
    m(/^(.+)(?:ses|xes|zes|ches|shes)$/, r => add(w.slice(0, -2)));
    m(/^(.+)s$/, r => add(r[1]));
    m(/^(.+)ing$/, r => { add(r[1]); add(r[1] + 'e'); m2(r[1]); });
    m(/^(.+)ed$/, r => { add(r[1]); add(r[1] + 'e'); m2(r[1]); });
    m(/^(.+)er$/, r => { add(r[1]); add(r[1] + 'e'); m2(r[1]); });
    m(/^(.+)est$/, r => { add(r[1]); add(r[1] + 'e'); m2(r[1]); });
    m(/^(.+)ier$/, r => add(r[1] + 'y'));
    m(/^(.+)iest$/, r => add(r[1] + 'y'));
    m(/^(.+)ly$/, r => { add(r[1]); add(r[1] + 'le'); });
    m(/^(.+)ily$/, r => add(r[1] + 'y'));
    m(/^(.+)ness$/, r => add(r[1]));
    return out;
    function m2(stem) { if (/([^aeiou])\1$/.test(stem)) add(stem.slice(0, -1)); }
  };
  LC.stemOf = q => {
    for (const b of LC.baseForms(q)) { const f = LC.flagsOf(b); if (f & (F.O | F.T | F.W)) return b; }
    return null;
  };

  // ---- lists ---------------------------------------------------------------------------------------------------
  LC.listNames = {
    ox3: 'Oxford 3000', ox5: 'Oxford 5000 (extra words)', lm: 'Longman Communication 3000', opw: 'OPAL written', ops: 'OPAL spoken'
  };
  const sets = {};
  LC.listSet = key => {
    if (sets[key]) return sets[key];
    const d = (LC.listData || {});
    const s = new Set();
    const [name, band] = key.split(':');
    const src = d[name] || {};
    Object.keys(src).forEach(b => { if (!band || band === b) src[b].forEach(w => s.add(w)); });
    return (sets[key] = s);
  };

  // ---- providers -----------------------------------------------------------------------------------------------
  LC.providers = {
    static: {
      id: 'static',
      label: 'Built-in files (works offline)',
      async loadIndex() {
        await loadScript(BASE + 'data/index.js?v=' + V);
        return LC._index;
      },
      async getLists() {
        await loadScript(BASE + 'data/lists.js?v=' + V);
        return LC._lists;
      },
      async getEntry(word) {
        if (LC.flagsOf(word) === F.V) return { word, v: 1 };
        const key = LC.shardKey(word);
        if (!shards[key]) {
          if (!inflight.has(key)) inflight.set(key, loadScript(BASE + 'data/s/' + key + '.js?v=' + V).finally(() => inflight.delete(key)));
          await inflight.get(key);
        }
        const e = shards[key] && shards[key][word];
        return e ? Object.assign({ word }, e) : null;
      }
    }
  };
  LC.provider = LC.providers.static;

  LC.init = async () => {
    const t0 = performance.now();
    const idx = await LC.provider.loadIndex();
    words = idx.words.split('\n');
    flags = idx.flags;
    splits = new Set(idx.splits || []);
    LC.stats = idx.stats || {};
    try { LC.listData = await LC.provider.getLists(); } catch (e) { LC.listData = {}; }
    LC.ready = true;
    LC.loadMs = Math.round(performance.now() - t0);
  };
  LC.entry = word => LC.flagsOf(word) === F.V ? Promise.resolve({ word, v: 1 }) : LC.provider.getEntry(word);
})();
