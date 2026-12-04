// Offline tests for translation, tone/style, and export. Run: node build/test_lang.js
const fs = require('fs');
const assert = require('assert');
global.window = global;
global.localStorage = (() => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; })();
for (const f of ['style', 'translate', 'docexport']) eval(fs.readFileSync('js/' + f + '.js', 'utf8'));
const LC = global.LC;

(async () => {
  // word translation
  assert.deepStrictEqual(LC.translate.word('Dogs', 'es'), ['perro']);
  assert.strictEqual(LC.translate.word('as', 'es'), null, 'short words are not de-pluralised');
  assert.strictEqual(LC.translate.word('zzzq', 'fr'), null);
  const g = LC.translate.gloss('Hello friend, the dog is big.', 'es');
  assert.strictEqual(g.text, 'Hola amigo, el perro es grande.');
  assert.strictEqual(LC.translate.gloss('Zebra', 'de').unknown[0], 'Zebra');

  // tone
  const urgent = LC.style.apply('Send the report.', null, { urgency: 2 });
  assert.strictEqual(urgent.text, 'Urgent: Send the report.');
  assert.strictEqual(LC.style.apply(urgent.text, null, { urgency: 2 }).text, urgent.text, 'urgency is idempotent');
  assert.ok(/URGENT: .*immediately!$/.test(LC.style.apply('Send it.', null, { urgency: 3 }).text));
  assert.strictEqual(LC.style.apply("I can't go and it's late.", null, { formality: 'formal' }).text, 'I cannot go and it is late.');
  assert.strictEqual(LC.style.apply('We do not know.', null, { formality: 'casual' }).text, "We don't know.");
  assert.strictEqual(LC.style.apply('Maybe we should go.', null, { confidence: 'assertive' }).text, 'We should go.');
  assert.strictEqual(LC.style.apply('We should go.', null, { confidence: 'hedged' }).text, 'I think we should go.');
  assert.strictEqual(LC.style.apply('Please sit.', null, { warmth: 'direct' }).text, 'Sit.');
  assert.ok(LC.style.apply('Sit.', null, { warmth: 'warm' }).text.endsWith('Thank you.'));

  // style
  const sl = LC.style.apply('Hello, my friend. It is very good food.', 'slang');
  assert.strictEqual(sl.text, 'Hey, my buddy. It is super good grub.');
  assert.strictEqual(sl.changes.length, 4);
  assert.strictEqual(LC.style.apply('We use tools. Uses vary.', 'technical').text, 'We utilize tools. Utilizes vary.');
  assert.strictEqual(LC.style.apply('We utilize it.', 'plain').text, 'We use it.');
  assert.strictEqual(LC.style.apply('Same text.', '').text, 'Same text.');

  // pipeline (offline)
  LC.translate.setConfig({ enabled: false });
  const r = await LC.translate.run('Hello, we need help.', { to: 'fr', style: 'formal', tone: { urgency: 1 } });
  assert.strictEqual(r.provider, 'offline');
  assert.strictEqual(r.text, 'Bient\u00f4t: Bonjour, nous avoir besoin aide.');
  assert.ok(r.notes.some(n => /English only/.test(n)));
  const none = await LC.translate.run('Hello.', { to: 'ja' });
  assert.strictEqual(none.text, 'Hello.');
  assert.ok(/AI/.test(none.notes[0]));

  // AI path uses the user's config and a supplied fetch; failure falls back offline
  LC.translate.setConfig({ enabled: true, backend: 'custom', url: 'https://example.invalid/v1', model: 'm', key: 'k' });
  let seen;
  const ok = await LC.translate.run('Hi', { to: 'es', style: 'slang', useAI: true, fetchFn: async (u, init) => { seen = JSON.parse(init.body); return { ok: true, json: async () => ({ choices: [{ message: { content: 'Hola!' } }] }) }; } });
  assert.strictEqual(ok.text, 'Hola!'); assert.strictEqual(ok.provider, 'ai');
  assert.ok(/Spanish/.test(seen.messages[0].content) && /slang/.test(seen.messages[0].content));
  const bad = await LC.translate.run('hello', { to: 'es', useAI: true, fetchFn: async () => ({ ok: false, status: 500 }) });
  assert.strictEqual(bad.provider, 'offline'); assert.strictEqual(bad.text, 'hola');
  const off = await LC.translate.run('hello', { to: 'es', useAI: false, fetchFn: async () => { throw new Error('should not be called'); } });
  assert.strictEqual(off.text, 'hola');

  // nothing chosen: auto picks an in-browser model, and falls back to the gloss when it cannot load
  LC.translate.setConfig({});
  assert.strictEqual(LC.translate.resolve().backend, 'wasm');
  const down = async () => { throw new Error('offline'); };
    const auto = await LC.translate.run('hello', { to: 'es', fetchFn: down });
    assert.strictEqual(auto.text, 'hola'); assert.ok(auto.notes.some(n => /Online lookup failed/.test(n)) && auto.notes.some(n => /AI failed/.test(n)));
    let qs;
    const web = await LC.translate.run('a bad penny', { to: 'es', fetchFn: async u => { qs = u; return { ok: true, json: async () => ({ responseStatus: 200, responseData: { translatedText: 'un mal penique' } }) }; } });
    assert.strictEqual(web.text, 'un mal penique'); assert.strictEqual(web.provider, 'online'); assert.ok(/langpair=en\|es/.test(qs));
    LC.translate.setConfig({ online: false });
    const noWeb = await LC.translate.run('hello', { to: 'es', fetchFn: down });
    assert.ok(!noWeb.notes.some(n => /Online lookup/.test(n)));
  const en = await LC.translate.run('hello', { to: 'en' });
  assert.strictEqual(en.provider, 'offline'); assert.ok(!en.notes.length);

  // export
  const doc = { text: 'Hola <b>', title: 'My File.docx', lang: 'es', encoding: 'sam', settings: { a: 1 }, provider: 'offline' };
  assert.strictEqual(LC.docexport.filename(doc, 'md'), 'my-file-es-sam.md');
  assert.strictEqual(LC.docexport.filename({ text: '', lang: 'en', encoding: 'text' }, 'txt'), 'document.txt');
  assert.ok(LC.docexport.format(doc, 'html').includes('Hola &lt;b&gt;'));
  assert.strictEqual(JSON.parse(LC.docexport.format(doc, 'json')).language, 'es');
  assert.ok(LC.docexport.format(doc, 'md').startsWith('# My File.docx'));
  assert.strictEqual(LC.docexport.encode('morse', 'SOS go'), '... --- ... / --. ---');
  assert.strictEqual(LC.docexport.encode('hex', 'Hi'), '48 69');
  assert.strictEqual(LC.docexport.encode('base64', 'Hi'), 'SGk=');
  assert.strictEqual(LC.docexport.encode('rot13', 'Hello'), 'Uryyb');
  assert.ok(LC.translate.wordAll('water').length >= 1);
  assert.ok(LC.translate.BACKENDS.ollama.url.includes('11434') && LC.translate.BACKENDS.llamacpp.url.includes('8080'));
  localStorage.setItem('lc.ai', JSON.stringify({ enabled: true, backend: 'webgpu' }));
  assert.ok(LC.translate.aiReady());
  localStorage.setItem('lc.ai', JSON.stringify({ enabled: true, backend: 'ollama', url: LC.translate.BACKENDS.ollama.url, model: 'm' }));
  const r2 = await LC.translate.run('hello', { to: 'es', useAI: true, fetchFn: async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'hola' } }] }) }) });
  assert.strictEqual(r2.text, 'hola');
  assert.ok(LC.translate.LANGS.every(l => l.code && l.name && l.native));
  console.log('lang tests passed');
})().catch(e => { console.error(e); process.exit(1); });
