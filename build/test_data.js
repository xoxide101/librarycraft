const fs = require('fs');
global.window = global; global.document = {};
eval(fs.readFileSync('js/data.js', 'utf8'));
eval(fs.readFileSync('data/index.js', 'utf8'));
eval(fs.readFileSync('data/lists.js', 'utf8'));
LC.provider = { loadIndex: async () => LC._index, getLists: async () => LC._lists };
(async () => {
  await LC.init();
  const t = (n, f) => { const t0 = process.hrtime.bigint(); const r = f(); console.log(n.padEnd(34), (Number(process.hrtime.bigint() - t0) / 1e6).toFixed(1) + 'ms', JSON.stringify(r).slice(0, 150)); };
  console.log('words', LC.count(), 'stats', JSON.stringify(LC.stats));
  t('has serendipity / zzzq', () => [LC.has('serendipity'), LC.has('zzzq')]);
  t('complete "seren"', () => LC.complete('seren', 8));
  t('complete "run"', () => LC.complete('run', 8));
  t('suggest "fone"', () => LC.suggest('fone'));
  t('suggest "recieve"', () => LC.suggest('recieve'));
  t('suggest "definately"', () => LC.suggest('definately'));
  t('stemOf running/cities/went', () => ['running', 'cities', 'went', 'happier', 'carried', 'boxes', 'quickly'].map(w => [w, LC.stemOf(w)]));
  t('find c?t', () => LC.find({ pattern: 'c?t' }).words);
  t('find pattern s?r*ty ends', () => LC.find({ pattern: 's*dipity' }).words);
  t('anagram listen', () => LC.find({ anagram: 'listen' }).words);
  t('sub-anagram "retsina" min4', () => LC.find({ anagram: 'retsina', subanagram: true, min: 6 }).words);
  t('oxford3000 B1 contains "ee"', () => { const r = LC.find({ list: 'ox3:B1', contains: 'ee' }); return [r.total, r.words.slice(0, 8)]; });
  t('shardKey abc/co/xx/qüi', () => ['abc', 'co', 'a', 'qüick', "'hood", 'pa', 'pat', 'pa-'].map(w => [w, LC.shardKey(w)]));
  t('nearby serene', () => LC.nearby('serene', 3, 3).words);
  // every word's shard file must exist and contain it
  const miss = []; let n = 0;
  for (let i = 0; i < LC.count(); i += 97) { const w = LC.wordAt(i); if (LC.flagsOf(w) === LC.F.V) continue; const k = LC.shardKey(w); n++;
    if (!fs.existsSync('data/s/' + k + '.js')) { miss.push([w, k, 'nofile']); continue; } }
  console.log('sampled', n, 'words; missing shard files:', miss.slice(0, 5), miss.length);
})();
