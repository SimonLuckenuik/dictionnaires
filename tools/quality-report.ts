import { loadPacks } from './load-packs.ts';
import { measureQuality } from './quality.ts';
for (const dir of ['packs/full']) {
  let t = performance.now();
  const { dictionary, index } = await loadPacks(dir);
  console.log(`\n${dir}: loaded in ${(performance.now() - t).toFixed(0)} ms, ${(process.memoryUsage().heapUsed / 1e6).toFixed(0)} MB heap`);
  for (const p of index.packs) for (let i = 0; i < 5; i++) dictionary.index(p.lang).search('elephamt');
  t = performance.now();
  const results = measureQuality(dictionary);
  const total = results.reduce((n, r) => n + r.total, 0);
  console.log(`average search ${((performance.now() - t) / total).toFixed(1)} ms`);
  console.log('in pairs:', measureQuality(dictionary, true).map((r) => `${r.lang} ${((100 * r.hits) / r.total).toFixed(0)}%`).join(', '));
  for (const r of results) {
    console.log(`${r.lang}: ${r.hits}/${r.total} = ${((100 * r.hits) / r.total).toFixed(0)}%  not in pack: ${r.missing.join(', ')}`);
    if (dir.endsWith('full')) for (const m of r.misses) console.log('   ', m);
  }
}
