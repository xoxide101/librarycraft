/* LibraryCraft: tone and style rewriting with offline word and phrase rules. Word-level only; an AI backend can do full rewrites. */
(function () {
  'use strict';
  const LC = window.LC = window.LC || {};

  const STYLES = {
    slang: { label: 'Slang / casual', map: { hello: 'hey', goodbye: 'later', very: 'super', excellent: 'awesome', great: 'awesome', friend: 'buddy', money: 'cash', tired: 'beat', yes: 'yeah', 'going to': 'gonna', 'want to': 'wanna', 'a lot of': 'loads of', problem: 'hassle', boring: 'lame', children: 'kids', house: 'crib', food: 'grub', crazy: 'nuts', understand: 'get', terrible: 'rough', impressive: 'sick', mistake: 'oops' } },
    technical: { label: 'Technical', map: { use: 'utilize', start: 'initiate', end: 'terminate', fix: 'remediate', check: 'verify', show: 'display', make: 'generate', get: 'retrieve', help: 'assist', buy: 'procure', big: 'substantial', quickly: 'efficiently', problem: 'issue', change: 'modify', need: 'require', try: 'attempt', idea: 'concept', part: 'component', 'look at': 'inspect', send: 'transmit', save: 'persist', stop: 'halt' } },
    formal: { label: 'Formal', map: { get: 'obtain', buy: 'purchase', kids: 'children', ask: 'inquire', help: 'assist', need: 'require', about: 'regarding', enough: 'sufficient', show: 'demonstrate', start: 'commence', end: 'conclude', also: 'additionally', hi: 'hello', hey: 'hello', thanks: 'thank you', 'a lot of': 'numerous' } },
    plain: { label: 'Plain language', map: { utilize: 'use', commence: 'start', approximately: 'about', purchase: 'buy', assist: 'help', require: 'need', however: 'but', additional: 'more', obtain: 'get', sufficient: 'enough', demonstrate: 'show', regarding: 'about', terminate: 'end', initiate: 'start', subsequently: 'then' } }
  };

  const CONTRACT = [["do not", "don't"], ["does not", "doesn't"], ["did not", "didn't"], ["cannot", "can't"], ["will not", "won't"], ["is not", "isn't"], ["are not", "aren't"], ["was not", "wasn't"], ["could not", "couldn't"], ["would not", "wouldn't"], ["should not", "shouldn't"],
    ["it is", "it's"], ["that is", "that's"], ["there is", "there's"], ["let us", "let's"], ["I am", "I'm"], ["I will", "I'll"], ["I have", "I've"], ["we are", "we're"], ["they are", "they're"], ["you are", "you're"]];
  const HEDGES = /\b(maybe|perhaps|possibly|probably|sort of|kind of|i think|i guess|i suppose)\b,?\s*/gi;
  const URGENT = /\b(urgent|urgently|asap|immediately|critical|right now)\b/i;
  const POLITE = /\b(please|kindly|thank you|thanks)\b/i;

  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matchCase = (src, out) => src.length > 1 && src === src.toUpperCase() ? out.toUpperCase() : /^[A-Z]/.test(src) ? out.charAt(0).toUpperCase() + out.slice(1) : out;

  function swap(text, map, changes) {
    const keys = Object.keys(map).sort((a, b) => b.length - a.length);
    if (!keys.length) return text;
    const rx = new RegExp('(?<![\\p{L}\'])(' + keys.map(esc).join('|') + ')(es|s)?(?![\\p{L}\'])', 'giu');
    return text.replace(rx, (m, k, suf) => {
      const to = map[k.toLowerCase()];
      if (!to) return m;
      const out = matchCase(k, to) + (suf && !k.includes(' ') ? suf : '');
      if (suf && k.includes(' ')) return m;
      changes.push({ from: m, to: out });
      return out;
    });
  }

  function contractions(text, formal, changes) {
    CONTRACT.forEach(([full, short]) => {
      const [from, to] = formal ? [short, full] : [full, short];
      text = text.replace(new RegExp('(?<![\\p{L}\'])' + esc(from) + '(?![\\p{L}\'])', 'giu'), m => { const o = matchCase(m, to); changes.push({ from: m, to: o }); return o; });
    });
    return text;
  }

  const lowerFirst = s => /^I\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);
  // Prefix goes before the first letter of each paragraph, after any leading markup or space.
  const paragraphs = (text, fn) => text.split(/(\n{2,})/).map(p => /\n{2,}/.test(p) || !p.trim() ? p : fn(p)).join('');

  // tone: { urgency 0-3, formality 'formal'|'casual', confidence 'assertive'|'hedged', warmth 'warm'|'direct' }
  function applyTone(text, tone, changes) {
    tone = tone || {};
    if (tone.formality === 'formal' || tone.formality === 'casual') text = contractions(text, tone.formality === 'formal', changes);
    if (tone.confidence === 'assertive') {
      text = text.replace(HEDGES, m => { changes.push({ from: m.trim(), to: '' }); return ''; }).replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
    } else if (tone.confidence === 'hedged') {
      text = paragraphs(text, p => {
        if (/\b(i think|maybe|perhaps|probably)\b/i.test(p)) return p;
        const m = p.match(/^(\s*)(\S)([\s\S]*)$/);
        changes.push({ from: '', to: 'I think' });
        return m[1] + 'I think ' + lowerFirst(m[2] + m[3]);
      });
    }
    if (tone.warmth === 'direct') text = text.replace(/\b(please|kindly)\s+/gi, m => { changes.push({ from: m.trim(), to: '' }); return ''; }).replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
    else if (tone.warmth === 'warm' && !POLITE.test(text)) { text = text.replace(/\s*$/, '') + ' Thank you.'; changes.push({ from: '', to: 'Thank you.' }); }
    const u = Number(tone.urgency) || 0;
    if (u > 0 && !URGENT.test(text)) {
      const mark = ['', 'Soon: ', 'Urgent: ', 'URGENT: '][Math.min(3, u)];
      text = paragraphs(text, p => p.replace(/^(\s*)/, '$1' + mark));
      changes.push({ from: '', to: mark.trim() });
      if (u >= 3) { text = text.replace(/\s*$/, '') + ' Please respond immediately!'; changes.push({ from: '', to: 'respond immediately' }); }
    }
    return text;
  }

  function apply(text, style, tone) {
    const changes = [];
    let t = text;
    if (style && STYLES[style]) t = swap(t, STYLES[style].map, changes);
    t = applyTone(t, tone, changes);
    return { text: t, changes };
  }

  // Plain-English instructions for an AI backend.
  function describe(style, tone) {
    const out = [], t = tone || {};
    if (style && STYLES[style]) out.push('write in a ' + STYLES[style].label.toLowerCase() + ' style');
    if (Number(t.urgency) > 0) out.push(['', 'a little time-sensitive', 'urgent', 'critically urgent'][Math.min(3, Number(t.urgency))] + ' tone');
    if (t.formality) out.push(t.formality + ' register');
    if (t.confidence) out.push(t.confidence === 'hedged' ? 'tentative, hedged wording' : 'confident, assertive wording');
    if (t.warmth) out.push(t.warmth === 'warm' ? 'warm, friendly tone' : 'direct, no-frills tone');
    return out;
  }

  LC.style = { STYLES, apply, applyTone, describe };
})();
