/* Turns text into speech-ready forms: tone analysis, SSML with IPA phonemes, plain IPA, and a package for AI input/translation.
   Needs spell.js (tokens). Pronunciations are looked up by the page and passed in as a Map(word -> IPA). */
(function () {
  'use strict';
  const LC = window.LC;
  const PS = '\uE000', PE = '\uE001';     // emphasis markers inserted while reading *word* / _word_

  const TONES = [
    ['laughing', /\b(lol|lmao|rofl|haha+|hehe+|lmfao)\b|[\u{1F602}\u{1F923}\u{1F606}\u{1F604}]|(^|\s)(xd|:d)(\s|$)/iu, { rate: 8, pitch: 8 }],
    ['love', /<3|[\u2764\u{1F60D}\u{1F970}\u{1F618}]/u, { rate: -5, pitch: 6 }],
    ['sad', /\b(sigh|sob|sadly|unfortunately)\b|[\u{1F622}\u{1F62D}\u{1F61E}]|(^|\s):\((\s|$)/iu, { rate: -15, pitch: -10 }],
    ['angry', /\b(ugh|damn|furious|angry)\b|[\u{1F621}\u{1F620}\u{1F92C}]/iu, { rate: 8, pitch: 4, volume: 'loud' }],
    ['surprised', /\b(omg|wow|whoa|no way)\b|[\u{1F62E}\u{1F632}\u{1F92F}]/iu, { rate: 5, pitch: 12 }],
    ['sarcastic', /(^|\s)\/s(\s|$)|\u{1F644}|\byeah,? right\b|\boh,? sure\b/iu, { rate: -10, pitch: -6 }],
    ['hesitant', /\b(um+|uh+|er+|hmm+|well,)\s|\u2026|\.\.\./i, { rate: -10, pitch: -2 }]
  ];

  function splitSentences(text) {
    const out = [];
    text.split(/\n{2,}/).forEach((para, pi) => {
      const sents = para.replace(/\n/g, ' ').match(/[^.!?\u2026]+(?:[.!?\u2026]+["'\u201d)\]]*|$)/g) || [];
      sents.map(s => s.trim()).filter(Boolean).forEach((s, i) => out.push({ text: s, para: pi, first: i === 0 }));
    });
    return out;
  }

  function toneOf(s) {
    const t = { tags: [], rate: 0, pitch: 0, volume: null, kind: 'statement', breakAfter: 0 };
    const bare = s.replace(/[\uE000\uE001]/g, '');
    if (/\?["'\u201d)\]]*$/.test(bare)) { t.kind = 'question'; t.tags.push('question'); t.pitch += 8; }
    const bangs = (bare.match(/!/g) || []).length;
    if (bangs) { t.kind = 'exclamation'; t.tags.push(bangs > 1 ? 'strong excitement' : 'excitement'); t.pitch += bangs > 1 ? 14 : 8; t.rate += bangs > 1 ? 10 : 5; t.volume = 'loud'; }
    if (/(\u2026|\.\.\.)["'\u201d)\]]*$/.test(bare)) { t.tags.push('trailing off'); t.rate -= 10; t.breakAfter = 600; }
    const caps = (bare.match(/\b[A-Z]{3,}\b/g) || []).length;
    if (caps >= 2) { t.tags.push('shouting'); t.volume = 'x-loud'; t.rate += 5; }
    else if (caps === 1) t.tags.push('emphasis');
    if (/\u2014|--/.test(bare)) t.tags.push('pause');
    if (/^["\u201c]/.test(bare)) t.tags.push('quoted speech');
    for (const [name, rx, v] of TONES) {
      if (rx.test(bare)) { t.tags.push(name); t.rate += v.rate || 0; t.pitch += v.pitch || 0; if (v.volume) t.volume = v.volume; }
    }
    t.rate = Math.max(-30, Math.min(30, t.rate)); t.pitch = Math.max(-25, Math.min(25, t.pitch));
    return t;
  }

  // Marks *x*, **x**, _x_ as emphasis and returns the text without the punctuation.
  const markEmphasis = s => s.replace(/(\*\*|\*|__|_)(?=\S)([^*_\n]+?)(?<=\S)\1/g, PS + '$2' + PE);
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cleanIpa = i => (i || '').replace(/[\/\[\]]/g, '').replace(/\./g, '').trim();

  // which words get a phoneme: 'all', 'hard' (not in a built-in word list), or 'none'
  function wantsPhoneme(w, mode) {
    if (mode === 'none') return false;
    if (mode === 'all') return true;
    const n = LC.norm(w);
    if (n.length <= 2 || (LC.flagsOf(n) & LC.F.L)) return false;
    return !(LC.baseForms ? LC.baseForms(n) : []).some(b => LC.flagsOf(b) & LC.F.L);
  }


  // ---- intent, sentiment and attitude: a simple word-cue reading, meant as hints for a person or an AI, not a verdict.
  const POS = /\b(good|great|love|loved|lovely|excellent|happy|glad|thanks|thank|nice|wonderful|amazing|awesome|perfect|best|enjoy|enjoyed|pleased|brilliant|fantastic|beautiful|helpful|win|won)\b|[\u{1F60A}\u{1F600}\u{1F603}\u{1F44D}\u2764\u{1F60D}\u{1F389}]|:\)/iu;
  const NEG = /\b(bad|worst|hate|hated|terrible|awful|horrible|angry|sad|sorry|problem|fail|failed|failure|wrong|broken|annoying|annoyed|disappointed|disappointing|never|useless|poor|ugly|worse|upset|unfortunately|can't|cannot|won't)\b|[\u{1F622}\u{1F62D}\u{1F621}\u{1F44E}\u{1F620}]|:\(/iu;
  const HEDGE = /\b(maybe|perhaps|possibly|probably|might|could|seems?|appears?|somewhat|sort of|kind of|i think|i guess|i suppose|not sure|apparently)\b/i;
  const BOOST = /\b(definitely|certainly|absolutely|always|never|clearly|obviously|undoubtedly|must|guarantee[d]?|without (a )?doubt|for sure)\b/i;
  const URGENT = /\b(urgent|urgently|asap|immediately|right now|at once|deadline|critical|emergency|hurry|now!)\b/i;
  const POLITE = /\b(please|kindly|would you|could you|would you mind|thank you|thanks|appreciate|sorry|excuse me|pardon)\b/i;
  const INTENTS = [
    ['greeting', /^(hi|hello|hey|good (morning|afternoon|evening)|dear\b|greetings)/i],
    ['thanks', /\b(thank you|thanks|much appreciated|grateful)\b/i],
    ['apology', /\b(sorry|apologi[sz]e|my bad|forgive me|excuse me)\b/i],
    ['warning', /\b(warning|careful|beware|danger|do not|don't|never|must not|caution)\b/i],
    ['request', /\b(please|could you|would you|can you|can we|may i|i('d| would) like (you )?to|i need you to|let me know|send me)\b/i],
    ['offer', /\b(i can|i will|i'll|let me|shall i|happy to|we can offer|i('d| would) be glad)\b/i],
    ['complaint', /\b(complain|unacceptable|disappointed|still not|again and again|fed up|not working|doesn't work|isn't working)\b/i],
    ['opinion', /\b(i think|i feel|i believe|in my opinion|i guess|i suppose|to me)\b/i],
    ['agreement', /^(yes|yeah|yep|sure|agreed|exactly|right|of course|absolutely)\b/i],
    ['refusal', /^(no\b|nope|i can't|i cannot|i won't|not possible|unfortunately)/i]
  ];
  function intentOf(text, tone) {
    const t = text.replace(/[\uE000\uE001]/g, '');
    if (tone.kind === 'question') return /\b(can|could|would|will|may|might)\s+(you|we|i)\b|\bplease\b/i.test(t) ? 'request (asked as a question)' : 'question';
    for (const [name, rx] of INTENTS) if (rx.test(t)) return name;
    if (/^(please\s+)?(go|do|make|send|check|use|try|run|read|open|close|take|put|bring|call|tell|stop|start|keep|give|follow|remember|don't)\b/i.test(t)) return 'instruction or command';
    if (tone.kind === 'exclamation') return 'exclamation';
    return 'statement';
  }
  function attitudeOf(text) {
    const t = text.replace(/[\uE000\uE001]/g, '');
    const pos = POS.test(t), neg = NEG.test(t);
    const a = { sentiment: pos && neg ? 'mixed' : pos ? 'positive' : neg ? 'negative' : 'neutral' };
    a.certainty = HEDGE.test(t) ? 'hedged' : BOOST.test(t) ? 'confident' : '';
    a.urgency = URGENT.test(t);
    a.politeness = POLITE.test(t) ? 'polite' : '';
    a.contraction = /\b\w+'(s|t|re|ve|ll|d|m)\b/.test(t);
    return a;
  }
  function profile(sents) {
    const n = sents.length || 1, count = (f) => sents.filter(f).length, by = {};
    sents.forEach(s => { by[s.intent] = (by[s.intent] || 0) + 1; });
    const sent = k => count(s => s.attitude.sentiment === k);
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + ' (' + v + ')');
    const casual = count(s => s.attitude.contraction) / n, polite = count(s => s.attitude.politeness) / n;
    return {
      sentences: sents.length, intents: top,
      sentiment: 'positive ' + sent('positive') + ', negative ' + sent('negative') + ', mixed ' + sent('mixed') + ', neutral ' + sent('neutral'),
      questions: count(s => s.tone.kind === 'question'), exclamations: count(s => s.tone.kind === 'exclamation'),
      hedged: count(s => s.attitude.certainty === 'hedged'), confident: count(s => s.attitude.certainty === 'confident'), urgent: count(s => s.attitude.urgency),
      register: (casual > 0.3 ? 'casual' : 'neutral/formal') + (polite > 0.15 ? ', polite' : '')
    };
  }

  function analyze(text) {
    const sents = splitSentences(text.replace(/\r/g, ''));
    return sents.map(s => {
      const marked = markEmphasis(s.text);
      const t = toneOf(marked);
      return Object.assign(s, { marked, tone: t, intent: intentOf(s.text, t), attitude: attitudeOf(s.text) });
    });
  }

  function wordsToLookup(sents, mode) {
    const set = new Set();
    sents.forEach(s => LC.spell.tokens(s.marked).forEach(tk => { const n = LC.spell.plain(tk.w); if (n && wantsPhoneme(tk.w, mode)) set.add(n); }));
    return [...set];
  }

  // Walks one sentence's words and calls fn(token, emphasised) for words, text(gap) for the rest.
  function walk(s, text, word) {
    let pos = 0, emph = false;
    const gap = g => { g.split(/([\uE000\uE001])/).forEach(part => { if (part === PS) emph = true; else if (part === PE) emph = false; else if (part) text(part); }); };
    LC.spell.tokens(s.marked).forEach(tk => { gap(s.marked.slice(pos, tk.start)); word(tk.w, emph); pos = tk.end; });
    gap(s.marked.slice(pos));
  }


  function walkWords(s, gapFn, wordFn) { walk(s, gapFn, wordFn); }

  // ---- SAM (Software Automatic Mouth) phoneme text: ARPAbet-style codes, stress digits after vowels, ./?/,/- for inflection and pauses.
  const SAM_VOWELS = { 'i': 'IY', '\u026a': 'IH', '\u025b': 'EH', '\u00e6': 'AE', '\u0251': 'AA', '\u0252': 'AA', '\u028c': 'AH', '\u0254': 'AO', '\u028a': 'UH', '\u0259': 'AX', '\u0250': 'AX', 'u': 'UW', '\u025d': 'ER', '\u025a': 'ER', '\u025c': 'ER', 'e': 'EY', 'o': 'OW', 'a': 'AE', '\u0268': 'IX', '\u0289': 'UW', '\u0275': 'OW', '\u0264': 'AH', '\u025e': 'EH' };
  const SAM_DIPH = { 'a\u026a': 'AY', '\u0254\u026a': 'OY', 'a\u028a': 'AW', 'e\u026a': 'EY', 'o\u028a': 'OW', '\u0259\u028a': 'OW', '\u026a\u0259': 'IYAX', '\u025b\u0259': 'EHER', '\u028a\u0259': 'UHER', '\u025b\u0259': 'EHER', 'e\u0259': 'EHER' };
  const SAM_CONS = { 'p': 'P', 'b': 'B', 't': 'T', 'd': 'D', 'k': 'K', 'g': 'G', '\u0261': 'G', 'f': 'F', 'v': 'V', '\u03b8': 'TH', '\u00f0': 'DH', 's': 'Z', 'z': 'Z', '\u0283': 'SH', '\u0292': 'ZH', 'h': '/H', 'm': 'M', 'n': 'N', '\u014b': 'NX', 'l': 'L', '\u0279': 'R', 'r': 'R', 'j': 'Y', 'w': 'W', '\u027e': 'T', '\u0281': 'R', 'x': 'K', '\u028d': 'W' };
  SAM_CONS.s = 'S';
  const SAM_AFF = { 't\u0283': 'CH', 'd\u0292': 'J', 't\u0361\u0283': 'CH', 'd\u0361\u0292': 'J' };

  function ipaToSam(ipa, emph) {
    const s = LC.speech.cleanIpa(ipa).replace(/[\u02d0\u0329\u032f\u0303\u0361\u02b0\u02b2\u02b7]/g, '').replace(/\u0261/g, '\u0261');
    let out = '', stress = 0, i = 0;
    const vowelCode = (code) => {
      let d = '';
      if (stress) { d = emph ? '2' : (stress === 1 ? '4' : '6'); stress = 0; }
      out += code + d;
    };
    while (i < s.length) {
      const c = s[i], two = s.slice(i, i + 2);
      if (c === '\u02c8') { stress = 1; i++; continue; }
      if (c === '\u02cc') { if (!stress) stress = 2; i++; continue; }
      if (SAM_AFF[two]) { out += SAM_AFF[two]; i += 2; continue; }
      if (SAM_DIPH[two]) { vowelCode(SAM_DIPH[two]); i += 2; continue; }
      if (SAM_VOWELS[c]) { vowelCode(SAM_VOWELS[c]); i++; continue; }
      if (SAM_CONS[c]) { out += SAM_CONS[c]; i++; continue; }
      i++;      // marks and symbols with no SAM equivalent (glottal stop, syllable breaks)
    }
    return out;
  }

  const ONES = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN'];
  const TENS = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'];
  function numberWords(n) {
    if (n < 20) return [ONES[n]];
    if (n < 100) return [TENS[Math.floor(n / 10)]].concat(n % 10 ? [ONES[n % 10]] : []);
    if (n < 1000) return [ONES[Math.floor(n / 100)], 'HUNDRED'].concat(n % 100 ? numberWords(n % 100) : []);
    if (n < 1e6) return numberWords(Math.floor(n / 1000)).concat(['THOUSAND'], n % 1000 ? numberWords(n % 1000) : []);
    return String(n).split('').map(d => ONES[+d]);
  }

  // Rough letter-to-sound rules for words the library has no pronunciation for. Returns SAM text.
  function guessSam(word) {
    let w = word.toLowerCase().replace(/[^a-z]/g, ''), out = '';
    const longE = /^[a-z]*[aeiou][^aeiouy]e$/.test(w) && w.length > 3;
    const at = (i, str) => w.startsWith(str, i);
    const VOW = 'aeiouy';
    for (let i = 0; i < w.length;) {
      const c = w[i], nx = w[i + 1] || '';
      const D = [['tch', 'CH'], ['th', 'TH'], ['sh', 'SH'], ['ch', 'CH'], ['ph', 'F'], ['ng', 'NX'], ['ck', 'K'], ['qu', 'KW'], ['wh', 'W'], ['kn', 'N'], ['wr', 'R'], ['gh', ''], ['oo', 'UW'], ['ee', 'IY'], ['ea', 'IY'], ['ai', 'EY'], ['ay', 'EY'], ['oa', 'OW'], ['ou', 'AW'], ['ow', 'OW'], ['oi', 'OY'], ['oy', 'OY'], ['au', 'AO'], ['aw', 'AO'], ['ie', 'IY'], ['er', 'ER'], ['ir', 'ER'], ['ur', 'ER'], ['ar', 'AAR'], ['or', 'AOR']];
      const d = D.find(([k]) => at(i, k));
      if (d) { out += d[1]; i += d[0].length; continue; }
      if (c === 'e' && i === w.length - 1 && w.length > 2) { i++; continue; }
      const final = i === w.length - 1;
      if (c === 'a') out += longE && i === w.length - 3 ? 'EY' : 'AE';
      else if (c === 'e') out += longE && i === w.length - 3 ? 'IY' : 'EH';
      else if (c === 'i') out += longE && i === w.length - 3 ? 'AY' : 'IH';
      else if (c === 'o') out += longE && i === w.length - 3 ? 'OW' : 'AA';
      else if (c === 'u') out += longE && i === w.length - 3 ? 'UW' : 'AH';
      else if (c === 'y') out += (i === 0 ? 'Y' : final ? 'IY' : 'IH');
      else if (c === 'c') out += 'eiy'.includes(nx) ? 'S' : 'K';
      else if (c === 'g') out += 'eiy'.includes(nx) ? 'J' : 'G';
      else if (c === 'x') out += 'KS';
      else if (c === 'q') out += 'K';
      else if (c === 'h') out += '/H';
      else if (c === 'j') out += 'J';
      else if (c === 'w') out += 'W';
      else if (c === 's' && !final && VOW.includes(w[i - 1] || '') && VOW.includes(nx)) out += 'Z';
      else if (c === 's' && final && i > 1 && 'aeioubdglmnrvwyz'.includes(w[i - 1])) out += 'Z';
      else out += c.toUpperCase();
      i++;
    }
    return out;
  }

  // Returns { text, lines, guessed } where lines are the SAM strings per sentence (each at most 255 characters, SAM's input limit).
  function toSAM(sents, ipa, o) {
    o = o || {};
    const guessed = new Set(), lines = [];
    const wordSam = (raw, emph) => {
      const n = LC.spell.plain(raw);
      if (/^\d+$/.test(raw)) return numberWords(+raw).map(x => wordSam(x.toLowerCase(), emph)).join(' ');
      let p = ipa.get(n);
      if (!p && n.includes('-')) return n.split('-').filter(Boolean).map(x => wordSam(x, emph)).join(' ');
      if (!p) { const b = n.replace(/'(s|d|ll|re|ve|m|t)$/, ''); if (b !== n && ipa.get(b)) p = ipa.get(b) + ({ s: 'z', d: 'd', ll: 'l', re: '\u0259\u0279', ve: 'v', m: 'm', t: 't' })[n.slice(b.length + 1)]; }
      if (p) return ipaToSam(p, emph);
      guessed.add(n); return guessSam(n);
    };
    const by = [];
    sents.forEach(s0 => {
      const s = Object.assign({}, s0, { marked: s0.marked.replace(/\b\d{1,6}\b/g, n => numberWords(+n).join(' ').toLowerCase()) });
      const first = lines.length;
      let out = '', last = '';
      const nums = /\d+/g;
      const push = x => { if (x) { out += (out && !/[ ]$/.test(out) && !/^[.,?\-]/.test(x) ? ' ' : '') + x; } };
      walkWords(s, (gap) => {
        const m = gap.replace(/[\uE000\uE001]/g, '');
        if (/\u2026|\.\.\./.test(m)) push('-'); else if (/\u2014|--/.test(m)) push('-'); else if (/[,;:]/.test(m)) push(',');
      }, (w, emph) => {
        const e = emph || (/^[A-Z]{3,}$/.test(w));
        push(wordSam(w, e));
      });
      const kind = s.tone.kind;
      out = out.replace(/[ ]+(?=[,.\-?])/g, '');
      out += kind === 'question' ? '?' : s.tone.tags.includes('trailing off') ? (out.endsWith('-') ? '' : '-') : '.';
      // SAM reads at most 255 characters per line
      while (out.length > 255) { const cut = out.lastIndexOf(' ', 250); lines.push({ s, text: out.slice(0, cut > 0 ? cut : 250) }); out = out.slice(cut > 0 ? cut + 1 : 250); }
      lines.push({ s, text: out });
      by.push(lines.slice(first).map(l => l.text).join(' '));
    });
    const text = lines.map(l => (o.comments && l.s.tone.tags.length ? '; ' + l.s.tone.tags.join(', ') + '\n' : '') + l.text).join('\n') + '\n';
    return { text, lines: lines.map(l => l.text), by, guessed: [...guessed] };
  }

  function toSSML(sents, ipa, o) {
    o = o || {};
    const lang = o.lang || 'en-US', mode = o.phonemes || 'hard';
    let out = '<?xml version="1.0"?>\n<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="' + lang + '">\n', para = -1;
    sents.forEach(s => {
      if (s.para !== para) { if (para >= 0) out += '  </p>\n  <break time="700ms"/>\n'; out += '  <p>\n'; para = s.para; }
      let body = '';
      walk(s, g => { body += esc(g).replace(/\u2014|--/g, '<break time="250ms"/>').replace(/(\u2026|\.\.\.)/g, '$1<break time="500ms"/>'); }, (w, emph) => {
        const p = wantsPhoneme(w, mode) && ipa && ipa.get(LC.spell.plain(w));
        let x = p ? '<phoneme alphabet="ipa" ph="' + esc(cleanIpa(p)) + '">' + esc(w) + '</phoneme>' : esc(w);
        if (emph || (s.tone.tags.includes('emphasis') && /^[A-Z]{3,}$/.test(w))) x = '<emphasis level="strong">' + x + '</emphasis>';
        body += x;
      });
      const t = s.tone, at = [];
      if (t.rate) at.push('rate="' + (t.rate > 0 ? '+' : '') + t.rate + '%"');
      if (t.pitch) at.push('pitch="' + (t.pitch > 0 ? '+' : '') + t.pitch + '%"');
      if (t.volume) at.push('volume="' + t.volume + '"');
      out += '    <s>' + (o.comments && t.tags.length ? '<!-- ' + t.tags.join(', ') + ' -->' : '') + (at.length ? '<prosody ' + at.join(' ') + '>' + body + '</prosody>' : body) + (t.breakAfter ? '<break time="' + t.breakAfter + 'ms"/>' : '') + '</s>\n';
    });
    return out + (para >= 0 ? '  </p>\n' : '') + '</speak>\n';
  }

  // Phonemic transcription: known words as IPA, others left as written in [brackets].
  function toIPAText(sents, ipa) {
    let last = -1, out = '';
    sents.forEach(s => {
      if (s.para !== last) { if (last >= 0) out += '\n\n'; last = s.para; } else out += ' ';
      walk(s, g => { out += g; }, w => { const p = ipa.get(LC.spell.plain(w)); out += p ? cleanIpa(p) : '[' + w + ']'; });
    });
    return out + '\n';
  }

  const PURPOSE = {
    ai: 'Use the tone notes and pronunciations below to understand how this text is meant to sound, then respond to it.',
    translate: 'Translate the text below. Keep the tone cues: carry over emphasis, questions, excitement, hesitation and sarcasm in a natural way for the target language. Pronunciations are given only to resolve unusual words, names or terms.',
    explain: 'Explain the tone and intent of each sentence in the text below, using the tone notes as hints.'
  };

  function toAIPackage(sents, ipa, o) {
    o = o || {};
    const purpose = o.purpose || 'ai';
    const pf = profile(sents);
    let out = '# Task\n' + PURPOSE[purpose] + (purpose === 'translate' ? '\nTarget language: ' + (o.target || '(choose one)') + '\n' : '\n') + '\n# Overview (cue-based reading, treat as hints)\n- sentences: ' + pf.sentences + '; questions: ' + pf.questions + '; exclamations: ' + pf.exclamations + '\n- main intents: ' + pf.intents.join(', ') + '\n- sentiment: ' + pf.sentiment + '\n- certainty: ' + pf.hedged + ' hedged, ' + pf.confident + ' confident; urgent: ' + pf.urgent + '\n- register: ' + pf.register + '\n\n# Text with tone notes\n';
    const samLines = o.sam ? toSAM(sents, ipa, {}) : null;
    let li = 0;
    sents.forEach((s, i) => {
      const t = s.tone, pr = [];
      if (t.rate) pr.push('speed ' + (t.rate > 0 ? '+' : '') + t.rate + '%');
      if (t.pitch) pr.push('pitch ' + (t.pitch > 0 ? '+' : '') + t.pitch + '%');
      out += (s.first && i ? '\n' : '') + (i + 1) + '. ' + s.text.replace(/[\uE000\uE001]/g, '') + '\n   intent: ' + s.intent + '; sentiment: ' + s.attitude.sentiment + [s.attitude.certainty, s.attitude.urgency ? 'urgent' : '', s.attitude.politeness].filter(Boolean).map(x => '; ' + x).join('') + (t.tags.length ? '\n   tone: ' + t.tags.join(', ') + (pr.length ? ' (' + pr.join(', ') + ')' : '') : '') + (samLines ? '\n   sam: ' + samLines.by[i] : '') + '\n';
    });
    const seen = new Map();
    sents.forEach(s => LC.spell.tokens(s.marked).forEach(tk => { const n = LC.spell.plain(tk.w); const p = ipa.get(n); if (p && wantsPhoneme(tk.w, o.phonemes || 'hard') && !seen.has(n)) seen.set(n, cleanIpa(p)); }));
    if (seen.size) out += '\n# Pronunciations (IPA)\n' + [...seen].map(([w, p]) => '- ' + w + ': /' + p + '/').join('\n') + '\n';
    return out;
  }

  // Tone summary used for the on-page table and for read-aloud settings.
  const speakParams = t => ({ rate: Math.max(0.5, Math.min(2, 1 + t.rate / 100)), pitch: Math.max(0, Math.min(2, 1 + t.pitch / 50)), volume: t.volume === 'x-loud' ? 1 : t.volume === 'loud' ? 0.95 : 0.8 });

  LC.speech = { profile, intentOf, attitudeOf, toSAM, ipaToSam, guessSam, analyze, wordsToLookup, toSSML, toIPAText, toAIPackage, toneOf, speakParams, splitSentences, cleanIpa };
})();
