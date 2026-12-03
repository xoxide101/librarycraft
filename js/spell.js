/* Spell checking against the library's own word list (no network). Needs data.js (LC.has, LC.norm, LC.flagsOf). */
(function () {
  'use strict';
  const LC = window.LC;
  const SKIP = '(?:https?:\\/\\/\\S+|www\\.\\S+|[\\w.+-]+@[\\w-]+\\.[\\w.-]+)';
  const WORD = "[\\p{L}\\p{M}](?:[\\p{L}\\p{M}\\p{N}'\\u2019-]*[\\p{L}\\p{M}\\p{N}])?";
  const SUFFIX = /(?:'s|'d|'ll|'re|'ve|'m|'t)$/;

  // Every candidate word in the text: {w, start, end}. URLs, emails and anything with digits are skipped.
  function tokens(text) {
    const rx = new RegExp(SKIP + '|(' + WORD + ')', 'gu'), out = [];
    let m;
    while ((m = rx.exec(text))) {
      if (!m[1] || /\p{N}/u.test(m[1])) continue;
      out.push({ w: m[1], start: m.index, end: m.index + m[1].length });
    }
    return out;
  }

  const plain = s => LC.norm(s).replace(/^['-]+|['-]+$/g, '');

  function knownLower(n, mine, strict) {
    if (!n) return true;
    if (mine.has(n) || (strict ? (LC.flagsOf(n) & ~128) : LC.has(n))) return true;
    if (n.endsWith("s'") && (knownLower(n.slice(0, -1), mine, strict))) return true;
    if (SUFFIX.test(n)) { const b = n.replace(SUFFIX, ''); if (b && knownLower(b, mine, strict)) return true; }
    if (n.includes('-')) { const parts = n.split('-').filter(Boolean); return parts.length > 1 && parts.every(p => knownLower(p, mine, strict)); }
    return false;
  }

  // opts: {caps: ignore ALL CAPS words, cap: ignore Capitalised words}
  function check(text, ignore, mine, opts) {
    const cache = new Map(), issues = [], toks = tokens(text);
    opts = opts || {};
    for (const t of toks) {
      const n = plain(t.w);
      if (ignore.has(n)) continue;
      if (opts.caps && t.w.length > 1 && t.w === t.w.toUpperCase() && t.w !== t.w.toLowerCase()) continue;
      if (opts.cap && /^\p{Lu}/u.test(t.w) && t.w !== t.w.toUpperCase()) continue;
      let ok = cache.get(n);
      if (ok === undefined) { ok = knownLower(n, mine, opts.strict); cache.set(n, ok); }
      if (!ok) issues.push({ w: t.w, n, start: t.start, end: t.end });
    }
    return { issues, words: toks.length };
  }

  const ALPHA = "abcdefghijklmnopqrstuvwxyz'-";
  function edits1(w) {
    const out = new Set(), n = w.length;
    for (let i = 0; i < n; i++) out.add(w.slice(0, i) + w.slice(i + 1));
    for (let i = 0; i < n - 1; i++) out.add(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2));
    for (let i = 0; i < n; i++) for (const c of ALPHA) out.add(w.slice(0, i) + c + w.slice(i + 1));
    for (let i = 0; i <= n; i++) for (const c of ALPHA) out.add(w.slice(0, i) + c + w.slice(i));
    out.delete(w);
    return out;
  }

  function applyCase(rep, like) {
    if (rep !== rep.toLowerCase()) return rep;
    if (like.length > 1 && like === like.toUpperCase()) return rep.toUpperCase();
    if (/^\p{Lu}/u.test(like)) return rep[0].toUpperCase() + rep.slice(1);
    return rep;
  }

  // Likely corrections, best first (lower case): one edit away, else two; real definitions outrank bare word-list entries.
  function suggest(word, max) {
    max = max || 8;
    const w = plain(word);
    if (!w) return [];
    const pool = new Map();
    const take = (c, d) => {
      if (pool.has(c) || !LC.has(c)) return;
      const f = LC.flagsOf(c), len = Math.abs(c.length - w.length);
      pool.set(c, d * 10 - ((f & ~128) ? 4 : 0) - ((f & 18) ? 2 : 0) + len * 0.5 + (c[0] === w[0] ? 0 : 3) + (c.length === w.length && [...c].sort().join('') !== [...w].sort().join('') ? 1.5 : 0));
    };
    const e1 = edits1(w);
    e1.forEach(c => take(c, 1));
    if (w.length > 4) for (let i = 1; i < w.length; i++) take(w.slice(0, i) + ' ' + w.slice(i), 1);
    if (pool.size < 4 && w.length <= 14) e1.forEach(c => { if (c.length < 20) edits1(c).forEach(d => take(d, 2)); });
    return [...pool.entries()].filter(([c]) => !/^[-']|[-']$/.test(c)).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).slice(0, max).map(x => x[0]);
  }

  // ---- reading documents
  const ent = s => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp);/gi, (m, e) => {
    const k = e.toLowerCase();
    if (k === 'amp') return '&'; if (k === 'lt') return '<'; if (k === 'gt') return '>'; if (k === 'quot') return '"'; if (k === 'apos') return "'"; if (k === 'nbsp') return ' ';
    const cp = k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    try { return String.fromCodePoint(cp); } catch (er) { return m; }
  });

  function htmlText(s) {
    return ent(s.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|li|h[1-6]|tr|table|blockquote|pre)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
      .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  }

  function rtfText(s) {
    return s.replace(/\\par[d]?\b/g, '\n').replace(/\\tab\b/g, '\t').replace(/\\'([0-9a-f]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/\\u(-?\d+)\??/g, (m, n) => String.fromCharCode(n < 0 ? +n + 65536 : +n))
      .replace(/\{\\\*[^{}]*\}/g, '').replace(/\{\\(?:fonttbl|colortbl|stylesheet|info)[\s\S]*?\}\s*\}/g, '').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '');
  }

  // Reads a zip (docx, xlsx, pptx, odt, epub...) and returns {name: async () => text} for its entries.
  function zipEntries(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder(), out = {};
    let e = u8.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('That file is not a valid zip-based document.');
    let p = dv.getUint32(e + 16, true);
    const n = dv.getUint16(e + 10, true);
    for (let i = 0; i < n; i++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      out[name] = async () => {
        const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = u8.subarray(start, start + csize);
        if (method === 0) return dec.decode(raw);
        return await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      };
    }
    return out;
  }
  const names = (z, rx) => Object.keys(z).filter(k => rx.test(k)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const xml2text = x => ent(x.replace(/<[^>]+>/g, ''));

  async function readDocx(z) {
    if (!z['word/document.xml']) throw new Error('No Word text found in that file.');
    let out = await z['word/document.xml'](), extra = '';
    for (const n of names(z, /^word\/(footnotes|endnotes)\.xml$/)) extra += '\n' + xml2text((await z[n]()).replace(/<\/w:p>/g, '\n'));
    return ent(out.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>/g, '\n').replace(/<[^>]+>/g, '')) + extra;
  }
  async function readPptx(z) {
    let out = '';
    for (const n of names(z, /^ppt\/slides\/slide\d+\.xml$/)) out += xml2text((await z[n]()).replace(/<\/a:p>/g, '\n')) + '\n';
    for (const n of names(z, /^ppt\/notesSlides\/notesSlide\d+\.xml$/)) out += '[Notes] ' + xml2text((await z[n]()).replace(/<\/a:p>/g, '\n')) + '\n';
    return out;
  }
  async function readXlsx(z) {
    const shared = z['xl/sharedStrings.xml'] ? [...(await z['xl/sharedStrings.xml']()).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => ent(m[1].replace(/<[^>]+>/g, ''))) : [];
    let out = '';
    for (const n of names(z, /^xl\/worksheets\/sheet\d+\.xml$/)) {
      const x = await z[n]();
      for (const row of x.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
        const cells = [...row[1].matchAll(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(c => {
          const v = (c[2] || '').match(/<v>([\s\S]*?)<\/v>/), isStr = /t="s"/.test(c[1]), inl = (c[2] || '').match(/<is>([\s\S]*?)<\/is>/);
          return inl ? ent(inl[1].replace(/<[^>]+>/g, '')) : v ? (isStr ? shared[+v[1]] || '' : /t="str"/.test(c[1]) ? ent(v[1]) : '') : '';
        }).filter(Boolean);
        if (cells.length) out += cells.join('\t') + '\n';
      }
      out += '\n';
    }
    return out;
  }
  async function readOpenDoc(z) {
    if (!z['content.xml']) throw new Error('No text found in that file.');
    return ent((await z['content.xml']()).replace(/<\/text:(p|h)>|<\/table:table-row>/g, '\n').replace(/<\/table:table-cell>/g, '\t').replace(/<text:tab\/>/g, '\t').replace(/<text:line-break\/>/g, '\n').replace(/<[^>]+>/g, ''));
  }
  async function readEpub(z) {
    let out = '';
    for (const n of names(z, /\.(xhtml|html|htm)$/i)) out += htmlText(await z[n]()) + '\n\n';
    return out;
  }

  // Old Word .doc files (binary): best effort. Pulls out the long runs of readable text.
  function readOldDoc(buf) {
    const u8 = new Uint8Array(buf), found = [];
    let run = '';
    const flush = () => { if (run.trim().length >= 25 && /\s/.test(run) && /[a-z]{3}/i.test(run)) found.push(run.trim()); run = ''; };
    for (let i = 0; i < u8.length; i++) {
      const c = u8[i];
      if ((c >= 32 && c < 127) || c === 9 || c === 10 || c === 13 || (c >= 0xa0)) run += c === 13 ? '\n' : String.fromCharCode(c);
      else flush();
    }
    flush();
    // text kept as UTF-16 (Word 97+ in some cases)
    let w = '';
    const flushW = () => { if (w.trim().length >= 25 && /\s/.test(w) && /[a-z]{3}/i.test(w)) found.push(w.trim()); w = ''; };
    for (let i = 0; i + 1 < u8.length; i += 2) {
      const c = u8[i] | (u8[i + 1] << 8);
      if ((c >= 32 && c < 0x2fff) || c === 13 || c === 9) w += c === 13 ? '\n' : String.fromCharCode(c); else flushW();
    }
    flushW();
    const keep = found.filter(t => !/^(Microsoft|Normal\.dotm?|Times New Roman|Arial|Calibri|Root Entry)/i.test(t) && (t.match(/[A-Za-z ,.'-]/g) || []).length / t.length > 0.85);
    if (!keep.length) throw new Error('No readable text found in that .doc file. Save it as .docx first.');
    return keep.join('\n\n');
  }

  let pdfjs = null;
  async function readPdf(file) {
    if (!pdfjs) {
      pdfjs = await import(new URL('vendor/pdfjs/pdf.min.mjs', document.baseURI).href);
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.mjs', document.baseURI).href;
    }
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    let out = '';
    for (let n = 1; n <= doc.numPages; n++) {
      const tc = await (await doc.getPage(n)).getTextContent();
      let line = '';
      tc.items.forEach(it => { line += it.str; if (it.hasEOL) line += '\n'; else if (it.str && !/\s$/.test(it.str)) line += ' '; });
      out += line.replace(/[ \t]+\n/g, '\n').replace(/-\n(?=[a-z])/g, '') + '\n\n';
    }
    if (out.replace(/\s/g, '').length < 20) throw new Error('That PDF has no text layer (it is probably a scan), so there is nothing to read.');
    return out;
  }

  function emlText(s) {
    const [head, ...rest] = s.split(/\r*\n\r*\n/);
    const subj = (head.match(/^Subject:\s*(.*)$/mi) || [])[1];
    let body = rest.join('\n\n');
    if (/Content-Transfer-Encoding:\s*quoted-printable/i.test(s)) body = body.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
    if (/<html/i.test(body)) body = htmlText(body);
    return (subj ? subj + '\n\n' : '') + body;
  }

  const FORMATS = 'txt md markdown csv tsv log json xml html htm xhtml rtf docx docm dotx odt ott pptx potx odp xlsx xlsm ods epub pdf doc eml';
  async function readFile(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (ext === 'pdf') return await readPdf(file);
    if (ext === 'doc') return readOldDoc(await file.arrayBuffer());
    if (['docx', 'docm', 'dotx'].includes(ext)) return await readDocx(zipEntries(await file.arrayBuffer()));
    if (ext === 'pptx' || ext === 'potx') return await readPptx(zipEntries(await file.arrayBuffer()));
    if (ext === 'xlsx' || ext === 'xlsm') return await readXlsx(zipEntries(await file.arrayBuffer()));
    if (['odt', 'ott', 'odp', 'ods'].includes(ext)) return await readOpenDoc(zipEntries(await file.arrayBuffer()));
    if (ext === 'epub') return await readEpub(zipEntries(await file.arrayBuffer()));
    const s = await file.text();
    if (['html', 'htm', 'xhtml'].includes(ext)) return htmlText(s);
    if (ext === 'xml') return xml2text(s);
    if (ext === 'rtf') return rtfText(s);
    if (ext === 'eml') return emlText(s);
    return s;
  }

  LC.spell = { FORMATS, accept: FORMATS.split(' ').map(x => '.' + x).join(',') + ',text/*', tokens, check, suggest, applyCase, plain, readFile, htmlText, rtfText };
})();
