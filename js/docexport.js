/* LibraryCraft: turn a processed document into a saveable file (txt, md, html, json). PDF uses the browser's print dialog on the html form. */
(function () {
  'use strict';
  const LC = window.LC = window.LC || {};

  const FORMATS = {
    txt: { ext: 'txt', type: 'text/plain' },
    md: { ext: 'md', type: 'text/markdown' },
    html: { ext: 'html', type: 'text/html' },
    json: { ext: 'json', type: 'application/json' },
    ssml: { ext: 'ssml', type: 'application/ssml+xml' }
  };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const slug = s => String(s || '').toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'document';

  // doc: { text, title, lang, encoding, settings, provider }
  function filename(doc, fmt) {
    const f = FORMATS[fmt] || FORMATS.txt;
    return [slug(doc.title), doc.lang && doc.lang !== 'en' ? doc.lang : '', doc.encoding && doc.encoding !== 'text' ? doc.encoding : ''].filter(Boolean).join('-') + '.' + f.ext;
  }

  function toHTML(doc) {
    const dir = LC.translate && doc.lang && (LC.translate.byCode(doc.lang) || {}).rtl ? ' dir="rtl"' : '';
    const body = String(doc.text).split(/\n{2,}/).map(p => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('\n');
    return '<!doctype html>\n<html lang="' + esc(doc.lang || 'en') + '"' + dir + '><head><meta charset="utf-8"><title>' + esc(doc.title || 'Document') + '</title>'
      + '<style>body{font:16px/1.5 Georgia,serif;max-width:42rem;margin:2rem auto;padding:0 1rem}pre{white-space:pre-wrap}</style></head><body>\n'
      + (doc.encoding && doc.encoding !== 'text' ? '<pre>' + esc(doc.text) + '</pre>' : body) + '\n</body></html>\n';
  }

  function format(doc, fmt) {
    if (fmt === 'html') return toHTML(doc);
    if (fmt === 'json') return JSON.stringify({ title: doc.title || '', language: doc.lang || 'en', encoding: doc.encoding || 'text', settings: doc.settings || {}, provider: doc.provider || 'offline', text: doc.text }, null, 2) + '\n';
    if (fmt === 'md') return (doc.title ? '# ' + doc.title + '\n\n' : '') + doc.text + '\n';
    return String(doc.text);
  }

  // Simple text encodings for the Convert view. All are reversible by the matching standard tool.
  const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..',
    0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', "'": '.----.', ':': '---...', '-': '-....-', '/': '-..-.' };
  const bytes = s => Array.from(new TextEncoder().encode(s));
  const ENCODERS = {
    morse: { label: 'Morse code', fn: t => t.toLowerCase().split(/\s+/).filter(Boolean).map(w => Array.from(w).map(c => MORSE[c]).filter(Boolean).join(' ')).join(' / ') },
    binary: { label: 'Binary (UTF-8)', fn: t => bytes(t).map(b => b.toString(2).padStart(8, '0')).join(' ') },
    hex: { label: 'Hex (UTF-8)', fn: t => bytes(t).map(b => b.toString(16).padStart(2, '0')).join(' ') },
    base64: { label: 'Base64 (UTF-8)', fn: t => btoa(bytes(t).map(b => String.fromCharCode(b)).join('')) },
    rot13: { label: 'ROT13', fn: t => t.replace(/[a-z]/gi, c => String.fromCharCode((c <= 'Z' ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26)) }
  };
  const encode = (kind, text) => ENCODERS[kind].fn(String(text));

  LC.docexport = { FORMATS, ENCODERS, encode, filename, format, toHTML, slug };
})();
