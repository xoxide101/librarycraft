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

  function analyze(text) {
    const sents = splitSentences(text.replace(/\r/g, ''));
    return sents.map(s => {
      const marked = markEmphasis(s.text);
      const t = toneOf(marked);
      return Object.assign(s, { marked, tone: t });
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
    let out = '# Task\n' + PURPOSE[purpose] + (purpose === 'translate' ? '\nTarget language: ' + (o.target || '(choose one)') + '\n' : '\n') + '\n# Text with tone notes\n';
    sents.forEach((s, i) => {
      const t = s.tone, pr = [];
      if (t.rate) pr.push('speed ' + (t.rate > 0 ? '+' : '') + t.rate + '%');
      if (t.pitch) pr.push('pitch ' + (t.pitch > 0 ? '+' : '') + t.pitch + '%');
      out += (s.first && i ? '\n' : '') + (i + 1) + '. ' + s.text.replace(/[\uE000\uE001]/g, '') + (t.tags.length ? '\n   tone: ' + t.tags.join(', ') + (pr.length ? ' (' + pr.join(', ') + ')' : '') : '') + '\n';
    });
    const seen = new Map();
    sents.forEach(s => LC.spell.tokens(s.marked).forEach(tk => { const n = LC.spell.plain(tk.w); const p = ipa.get(n); if (p && wantsPhoneme(tk.w, o.phonemes || 'hard') && !seen.has(n)) seen.set(n, cleanIpa(p)); }));
    if (seen.size) out += '\n# Pronunciations (IPA)\n' + [...seen].map(([w, p]) => '- ' + w + ': /' + p + '/').join('\n') + '\n';
    return out;
  }

  // Tone summary used for the on-page table and for read-aloud settings.
  const speakParams = t => ({ rate: Math.max(0.5, Math.min(2, 1 + t.rate / 100)), pitch: Math.max(0, Math.min(2, 1 + t.pitch / 50)), volume: t.volume === 'x-loud' ? 1 : t.volume === 'loud' ? 0.95 : 0.8 });

  LC.speech = { analyze, wordsToLookup, toSSML, toIPAText, toAIPackage, toneOf, speakParams, splitSentences, cleanIpa };
})();
