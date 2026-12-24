import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { FORMAT, unpack, type Details, type LangData, type PivotData } from '../src/core/pack.ts';
import { MAX_PACK_BYTES, OUT } from './config.ts';
import { loadPacks } from './load-packs.ts';
import { measureQuality } from './quality.ts';
import { blockKey } from './tidy.ts';
import { isUnsuitable } from './unsuitable.ts';

/** Fails the build when packs look wrong. After reviewing an intended drop, run with --accept. */
const MIN_QUALITY = 0.85;
const BASELINE = 'data-overrides/baseline.json';
const LOCAL_WORDS = ['dépanneur', 'tuque', 'poutine', 'magasiner', 'traversier', 'cégep', 'tourtière', 'courriel'];
const problems: string[] = [];
const blocked = JSON.parse(readFileSync('data-overrides/blocked.json', 'utf8')) as Record<string, string[]>;
const baseline: Record<string, number> = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : {};
const counts: Record<string, number> = {};

for (const dir of ['full', 'core', 'exam-bilingual', 'exam-french']) {
  const { index, files, parts, dictionary } = await loadPacks(`${OUT}/${dir}`);
  const entries = (await unpack<PivotData>(files[0]!.data)).words.split('\n');
  const details = (await Promise.all(parts.flat().map((b) => unpack<Details[]>(b)))).flat();
  if (details.length !== entries.length) problems.push(`${dir}: definitions do not match the words`);
  details.forEach(([, senses], i) => {
    if (senses.some(([gloss]) => isUnsuitable(entries[i]!, gloss))) problems.push(`${dir}: unsuitable definition of "${entries[i]}"`);
  });
  for (const file of files) {
    const name = `${dir}/${file.lang}`;
    if (file.format !== FORMAT || file.build !== index.build) problems.push(`${name}: wrong format or build`);
    if (statSync(`${OUT}/${name}.js`).size > MAX_PACK_BYTES) problems.push(`${name}: file too large`);
    const data = await unpack<PivotData | LangData>(file.data);
    const words = data.words.split('\n');
    if (data.ph.split('\n').length !== words.length) problems.push(`${name}: columns differ in length`);
    const bad = new Set((blocked[file.lang] ?? []).map((w) => blockKey(w, file.lang)));
    for (const w of words) if (bad.has(blockKey(w, file.lang))) problems.push(`${name}: blocked word "${w}"`);
    if ('links' in data) {
      let e = 0;
      for (let i = 0; i < data.links.length; i += 3) {
        e += data.links[i]!;
        if (!details[e] || data.links[i + 1]! > details[e]![1].length || data.links[i + 2]! >= words.length) { problems.push(`${name}: broken link at ${i}`); break; }
      }
    } else for (const col of [data.pos, data.gender, data.pop]) if (col.length !== words.length) problems.push(`${name}: columns differ in length`);
    counts[name] = words.length;
    if (baseline[name] && words.length < baseline[name] * 0.95 && !process.argv.includes('--accept'))
      problems.push(`${name}: words dropped from ${baseline[name]} to ${words.length}`);
  }
  // The bilingual exam edition only has words with a translation.
  if (dir !== 'exam-bilingual') for (const w of LOCAL_WORDS) if (!entries.includes(w)) problems.push(`${dir}: Quebec word "${w}" is missing`);
  if (dir === 'exam-bilingual' && details.some(([, senses]) => senses.some(([gloss]) => gloss))) problems.push(`${dir}: contains definitions`);
  if (dir.startsWith('exam') && index.packs.some((p) => p.unreviewed)) problems.push(`${dir}: contains a language that has not been reviewed`);
  if (dir === 'exam-french' && files.length !== 1) problems.push(`${dir}: contains translations`);
  for (const q of measureQuality(dictionary)) {
    const score = q.hits / q.total;
    console.log(`${dir}/${q.lang}: ${counts[`${dir}/${q.lang}`]} words, search quality ${(score * 100).toFixed(0)}%`);
    if (score < MIN_QUALITY) problems.push(`${dir}/${q.lang}: search quality ${(score * 100).toFixed(0)}% is below target`);
  }
}
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n${problems.slice(0, 30).join('\n')}`);
  process.exit(1);
}
if (!existsSync(BASELINE) || process.argv.includes('--accept')) writeFileSync(BASELINE, JSON.stringify(counts, null, 2) + '\n');
console.log('Packs are valid');
