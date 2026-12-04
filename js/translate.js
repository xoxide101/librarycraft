/* LibraryCraft: translation. Offline word glosses from small bilingual packs, plus an optional AI backend the user configures in the browser. */
(function () {
  'use strict';
  const LC = window.LC = window.LC || {};

  // code, English name, native name, right-to-left, offline pack available
  const LANGS = [
    ['en', 'English', 'English', 0, 0], ['es', 'Spanish', 'Espa\u00f1ol', 0, 1], ['fr', 'French', 'Fran\u00e7ais', 0, 1], ['de', 'German', 'Deutsch', 0, 1],
    ['it', 'Italian', 'Italiano', 0, 1], ['pt', 'Portuguese', 'Portugu\u00eas', 0, 1], ['nl', 'Dutch', 'Nederlands', 0, 0], ['sv', 'Swedish', 'Svenska', 0, 0],
    ['ru', 'Russian', '\u0420\u0443\u0441\u0441\u043a\u0438\u0439', 0, 0], ['ar', 'Arabic', '\u0627\u0644\u0639\u0631\u0628\u064a\u0629', 1, 0], ['hi', 'Hindi', '\u0939\u093f\u0928\u094d\u0926\u0940', 0, 0],
    ['zh', 'Chinese', '\u4e2d\u6587', 0, 0], ['ja', 'Japanese', '\u65e5\u672c\u8a9e', 0, 0], ['ko', 'Korean', '\ud55c\uad6d\uc5b4', 0, 0]
  ].map(([code, name, native, rtl, pack]) => ({ code, name, native, rtl: !!rtl, pack: !!pack }));
  const byCode = c => LANGS.find(l => l.code === c) || null;

  // Starter pack: English | es | fr | de | it | pt. Larger packs load from data/lang/<code>.js (see register).
  const SEED_ORDER = ['es', 'fr', 'de', 'it', 'pt'];
  const SEED = `hello|hola|bonjour|hallo|ciao|ol\u00e1
goodbye|adi\u00f3s|au revoir|auf Wiedersehen|arrivederci|adeus
please|por favor|s'il vous pla\u00eet|bitte|per favore|por favor
thanks|gracias|merci|danke|grazie|obrigado
yes|s\u00ed|oui|ja|s\u00ec|sim
no|no|non|nein|no|n\u00e3o
water|agua|eau|Wasser|acqua|\u00e1gua
food|comida|nourriture|Essen|cibo|comida
house|casa|maison|Haus|casa|casa
friend|amigo|ami|Freund|amico|amigo
love|amor|amour|Liebe|amore|amor
time|tiempo|temps|Zeit|tempo|tempo
day|d\u00eda|jour|Tag|giorno|dia
night|noche|nuit|Nacht|notte|noite
good|bueno|bon|gut|buono|bom
bad|malo|mauvais|schlecht|cattivo|mau
big|grande|grand|gro\u00df|grande|grande
small|peque\u00f1o|petit|klein|piccolo|pequeno
new|nuevo|nouveau|neu|nuovo|novo
old|viejo|vieux|alt|vecchio|velho
man|hombre|homme|Mann|uomo|homem
woman|mujer|femme|Frau|donna|mulher
child|ni\u00f1o|enfant|Kind|bambino|crian\u00e7a
dog|perro|chien|Hund|cane|c\u00e3o
cat|gato|chat|Katze|gatto|gato
book|libro|livre|Buch|libro|livro
library|biblioteca|biblioth\u00e8que|Bibliothek|biblioteca|biblioteca
word|palabra|mot|Wort|parola|palavra
language|idioma|langue|Sprache|lingua|l\u00edngua
work|trabajo|travail|Arbeit|lavoro|trabalho
today|hoy|aujourd'hui|heute|oggi|hoje
tomorrow|ma\u00f1ana|demain|morgen|domani|amanh\u00e3
now|ahora|maintenant|jetzt|adesso|agora
soon|pronto|bient\u00f4t|bald|presto|em breve
urgent|urgente|urgent|dringend|urgente|urgente
important|importante|important|wichtig|importante|importante
help|ayuda|aide|Hilfe|aiuto|ajuda
immediately|inmediatamente|imm\u00e9diatement|sofort|immediatamente|imediatamente
meeting|reuni\u00f3n|r\u00e9union|Besprechung|riunione|reuni\u00e3o
document|documento|document|Dokument|documento|documento
the|el|le|der|il|o
a|un|un|ein|un|um
and|y|et|und|e|e
or|o|ou|oder|o|ou
but|pero|mais|aber|ma|mas
with|con|avec|mit|con|com
for|para|pour|f\u00fcr|per|para
in|en|dans|in|in|em
on|en|sur|auf|su|em
is|es|est|ist|\u00e8|\u00e9
are|son|sont|sind|sono|s\u00e3o
i|yo|je|ich|io|eu
you|t\u00fa|tu|du|tu|tu
we|nosotros|nous|wir|noi|n\u00f3s
they|ellos|ils|sie|loro|eles
he|\u00e9l|il|er|lui|ele
she|ella|elle|sie|lei|ela
it|lo|il|es|esso|isso
my|mi|mon|mein|mio|meu
your|tu|ton|dein|tuo|teu
what|qu\u00e9|quoi|was|che|o qu\u00ea
where|d\u00f3nde|o\u00f9|wo|dove|onde
when|cu\u00e1ndo|quand|wann|quando|quando
why|por qu\u00e9|pourquoi|warum|perch\u00e9|por qu\u00ea
how|c\u00f3mo|comment|wie|come|como
who|qui\u00e9n|qui|wer|chi|quem
need|necesitar|avoir besoin|brauchen|avere bisogno|precisar
want|querer|vouloir|wollen|volere|querer
have|tener|avoir|haben|avere|ter
go|ir|aller|gehen|andare|ir
come|venir|venir|kommen|venire|vir
see|ver|voir|sehen|vedere|ver
know|saber|savoir|wissen|sapere|saber
think|pensar|penser|denken|pensare|pensar
say|decir|dire|sagen|dire|dizer
eat|comer|manger|essen|mangiare|comer
drink|beber|boire|trinken|bere|beber
read|leer|lire|lesen|leggere|ler
write|escribir|\u00e9crire|schreiben|scrivere|escrever
speak|hablar|parler|sprechen|parlare|falar
send|enviar|envoyer|senden|inviare|enviar`;

  const packs = {};      // code -> { english: translation | [translations] }
  const loading = {};
  function register(code, map) { packs[code] = Object.assign(packs[code] || {}, map); }
  SEED.split('\n').forEach(line => {
    const p = line.split('|'), en = p[0];
    SEED_ORDER.forEach((c, i) => { (packs[c] = packs[c] || {})[en] = p[i + 1]; });
  });

  // Loads data/lang/<code>.js if the site ships it (it calls LC.translate.register). Always resolves.
  function loadPack(code) {
    if (loading[code] || typeof document === 'undefined' || !document.createElement || !document.head) return Promise.resolve();
    return loading[code] = new Promise(res => {
      const s = document.createElement('script');
      s.src = 'data/lang/' + encodeURIComponent(code) + '.js?v=' + (window.LC_V || '1');
      s.onload = s.onerror = () => res();
      document.head.append(s);
    });
  }

  const norm = w => w.toLowerCase().replace(/\u2019/g, "'");
  function candidates(w) {
    const n = norm(w), out = [n];
    if (n.length < 4) return out;
    if (n.endsWith('ies')) out.push(n.slice(0, -3) + 'y');
    if (n.endsWith('es')) out.push(n.slice(0, -2));
    if (n.endsWith('s')) out.push(n.slice(0, -1));
    return out;
  }
  // All known translations of one English word, or null.
  function word(w, code) {
    const p = packs[code]; if (!p) return null;
    for (const c of candidates(w)) if (Object.prototype.hasOwnProperty.call(p, c)) return [].concat(p[c]);
    return null;
  }
  function matchCase(src, out) {
    if (src.length > 1 && src === src.toUpperCase()) return out.toUpperCase();
    return /^[A-Z]/.test(src) ? out.charAt(0).toUpperCase() + out.slice(1) : out;
  }

  // Word-by-word gloss. Not fluent: word order and grammar stay English.
  function gloss(text, code) {
    if (!packs[code]) return { text, known: 0, unknown: [], provider: 'offline', gloss: true };
    let known = 0; const unknown = new Set();
    const out = text.replace(/[\p{L}][\p{L}'\u2019-]*/gu, w => {
      const t = word(w, code);
      if (t) { known++; return matchCase(w, t[0]); }
      unknown.add(w); return w;
    });
    return { text: out, known, unknown: [...unknown], provider: 'offline', gloss: true };
  }

  // ---- optional AI backend (OpenAI-style chat completions). Address and key come only from the user's own settings in this browser.
  const CFG_KEY = 'lc.ai';
  function getConfig() { try { return JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); } catch (e) { return {}; } }
  function setConfig(c) { try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch (e) { /* storage unavailable */ } }
  // Nothing chosen means "auto": an in-browser model, WebGPU when the browser has it, otherwise the CPU/WASM translator.
  function resolve(c) {
    c = Object.assign({}, c || getConfig());
    c.enabled = c.enabled !== false;
    if (!c.backend || c.backend === 'auto') {
      const gpu = typeof navigator !== 'undefined' && !!navigator.gpu;
      const b = BACKENDS[gpu ? 'webgpu' : 'wasm'];
      return Object.assign(c, { backend: gpu ? 'webgpu' : 'wasm', model: b.model, lib: b.lib, auto: true });
    }
    return c;
  }
  const aiReady = c => { c = resolve(c); return !!(c.enabled && (BROWSER[c.backend] || (c.url && c.model))); };

  // Where each backend runs. Ollama and llama.cpp are servers on the user's own machine; webgpu and wasm run inside this browser.
  const BACKENDS = {
    auto: { label: 'Automatic (best for translation in this browser)' },
    custom: { label: 'Custom (OpenAI-style address)', url: '', model: '' },
    ollama: { label: 'Ollama (local)', url: 'http://localhost:11434/v1/chat/completions', model: 'llama3.2' },
    llamacpp: { label: 'llama.cpp server (local)', url: 'http://localhost:8080/v1/chat/completions', model: 'local' },
    webgpu: { label: 'In this browser (WebGPU)', model: 'Qwen2.5-3B-Instruct-q4f16_1-MLC', lib: 'https://esm.run/@mlc-ai/web-llm' },
    wasm: { label: 'In this browser (no GPU, translation only)', model: 'Xenova/nllb-200-distilled-600M', lib: 'https://cdn.jsdelivr.net/npm/@huggingface/transformers' }
  };
  const BROWSER = { webgpu: true, wasm: true };
  const NLLB = { en: 'eng_Latn', es: 'spa_Latn', fr: 'fra_Latn', de: 'deu_Latn', it: 'ita_Latn', pt: 'por_Latn', nl: 'nld_Latn', sv: 'swe_Latn', ru: 'rus_Cyrl', ar: 'arb_Arab', hi: 'hin_Deva', zh: 'zho_Hans', ja: 'jpn_Jpan', ko: 'kor_Hang' };
  const engines = {};

  async function askWebGPU(text, o, cfg) {
    if (typeof navigator === 'undefined' || !navigator.gpu) throw new Error('This browser has no WebGPU; pick the no-GPU option');
    const key = 'webgpu:' + cfg.model;
    if (!engines[key]) {
      const lib = await import(/* webpackIgnore: true */ cfg.lib || BACKENDS.webgpu.lib);
      engines[key] = lib.CreateMLCEngine(cfg.model, { initProgressCallback: p => { if (o.onProgress) o.onProgress(p.text || ''); } });
    }
    const eng = await engines[key], p = buildPrompt(text, o);
    const r = await eng.chat.completions.create({ messages: [{ role: 'system', content: p.system }, { role: 'user', content: p.user }] });
    return String(r.choices[0].message.content || '').trim();
  }
  // CPU/WASM path: a small translation model, so it translates but cannot restyle.
  async function askWasm(text, o, cfg) {
    const src = NLLB.en, tgt = NLLB[o.to];
    if (!tgt || o.to === 'en') throw new Error('The no-GPU model translates English into another language');
    const key = 'wasm:' + cfg.model;
    if (!engines[key]) {
      const lib = await import(/* webpackIgnore: true */ cfg.lib || BACKENDS.wasm.lib);
      engines[key] = lib.pipeline('translation', cfg.model, { progress_callback: p => { if (o.onProgress && p.status) o.onProgress(p.status + (p.file ? ' ' + p.file : '')); } });
    }
    const pipe = await engines[key];
    const parts = text.split(/(\n+)/), out = [];
    for (const s of parts) out.push(/\S/.test(s) && !/^\n+$/.test(s) ? (await pipe(s, { src_lang: src, tgt_lang: tgt }))[0].translation_text : s);
    return out.join('');
  }

  function buildPrompt(text, o) {
    const lines = ['You are a careful editor and translator. Return only the resulting text, with no commentary.'];
    const tgt = byCode(o.to);
    if (tgt && tgt.code !== 'en') lines.push('Translate the text into ' + tgt.name + '.');
    if (o.instructions && o.instructions.length) lines.push('Apply these changes: ' + o.instructions.join('; ') + '.');
    lines.push('Keep the meaning, paragraphs and formatting.');
    return { system: lines.join(' '), user: text };
  }
  // Quick lookup for short text with nothing to download: a free public service (MyMemory), no key. Used only in Automatic mode.
  const ONLINE_MAX = 500;
  async function askOnline(text, to, fetchFn) {
    const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=en|' + encodeURIComponent(to);
    const r = await (fetchFn || fetch)(url);
    if (!r.ok) throw new Error('service answered ' + r.status);
    const j = await r.json(), t = j && j.responseData && j.responseData.translatedText;
    if (!t || Number(j.responseStatus) !== 200 || /MYMEMORY WARNING|INVALID/i.test(t)) throw new Error('no usable answer');
    const dec = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
        return String(t).replace(/&#(\d+);|&#x([0-9a-f]+);|&(amp|lt|gt|quot|apos);/gi, (m, a, b, c) => c ? dec[c.toLowerCase()] : String.fromCodePoint(a ? +a : parseInt(b, 16))).trim();
  }

  async function askAI(text, o, cfg, fetchFn) {
    if (cfg.backend === 'webgpu') return askWebGPU(text, o, cfg);
    if (cfg.backend === 'wasm') return askWasm(text, o, cfg);
    const p = buildPrompt(text, o);
    const headers = { 'Content-Type': 'application/json' };
    if (cfg.key) headers.Authorization = 'Bearer ' + cfg.key;
    const r = await (fetchFn || fetch)(cfg.url, { method: 'POST', headers, body: JSON.stringify({ model: cfg.model, messages: [{ role: 'system', content: p.system }, { role: 'user', content: p.user }] }) });
    if (!r.ok) throw new Error('The AI service answered ' + r.status);
    const j = await r.json(), c = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if (!c) throw new Error('The AI service sent no text');
    return String(c).trim();
  }

  // Full document pipeline: style/tone (offline) then translation. With AI on, one request does everything.
  // opts: { to, style, tone, useAI, fetchFn }
  async function run(text, opts) {
    opts = opts || {};
    const to = opts.to || 'en', cfg = resolve();
    const res = { text, source: text, to, provider: 'offline', changes: [], notes: [], unknown: [] };
    const instr = LC.style ? LC.style.describe(opts.style, opts.tone) : [];
    if (cfg.auto && cfg.enabled && cfg.online !== false && to !== 'en' && NLLB[to] && !instr.length && text.length <= ONLINE_MAX && opts.online !== false) {
      try {
        res.text = await askOnline(text, to, opts.fetchFn);
        res.provider = 'online'; res.sent = true;
        res.notes.push('Translated by a free public service (MyMemory). Untick the online lookup in the Translation engine section to keep text on this device.');
        return res;
      } catch (e) { res.notes.push('Online lookup failed (' + e.message + ').'); }
    }
    if ((opts.useAI || cfg.auto) && aiReady(cfg) && !(cfg.auto && to === 'en' && !(cfg.backend === 'webgpu' && instr.length))) {
      try {
        res.text = await askAI(text, { to, instructions: instr, onProgress: opts.onProgress }, cfg, opts.fetchFn);
        res.provider = 'ai'; res.sent = !BROWSER[cfg.backend];
        if (cfg.backend === 'wasm' && instr.length) res.notes.push('The no-GPU model only translates; style and tone were not applied.');
        return res;
      } catch (e) { res.notes.push('AI failed (' + e.message + '); used offline rules instead.'); }
    }
    let t = text;
    if (LC.style) {
      const keepStyle = to === 'en' ? opts.style : '';
      if (opts.style && !keepStyle) res.notes.push('Offline style swaps work on English only; use the AI option to restyle other languages.');
      const s = LC.style.apply(t, keepStyle, opts.tone); t = s.text; res.changes = s.changes;
    }
    if (to !== 'en') {
      await loadPack(to);
      const g = gloss(t, to);
      t = g.text; res.unknown = g.unknown; res.gloss = true;
      res.notes.push(packs[to] ? 'Offline translation is a word-by-word gloss; ' + g.unknown.length + ' distinct words had no entry and were left in English.' : 'No offline word list for ' + ((byCode(to) || {}).name || to) + '. Turn on the AI option to translate it.');
    }
    res.text = t;
    return res;
  }

  // Every offline translation of one word: [{ code, name, words }].
  function wordAll(w) {
    return Object.keys(packs).map(code => ({ code, name: (byCode(code) || {}).name || code, words: word(w, code) })).filter(x => x.words);
  }

  LC.translate = { LANGS, BACKENDS, byCode, register, word, wordAll, gloss, loadPack, getConfig, setConfig, resolve, aiReady, buildPrompt, askAI, run, hasPack: c => !!packs[c] };
})();
