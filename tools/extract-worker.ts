import { parentPort } from 'node:worker_threads';
import { isLocal, LANGS, type Form, type Lemma } from './config.ts';

interface Raw {
  word: string;
  pos?: string;
  tags?: string[];
  sounds?: { ipa?: string }[];
  senses?: { glosses?: string[]; tags?: string[]; raw_tags?: string[]; topics?: string[]; form_of?: { word: string }[] }[];
  translations?: { lang_code?: string; word?: string; sense?: string; sense_index?: string | number }[];
}

/** Languages that read each source code: Persian serves both Persian and Dari. */
const LANGS_OF = new Map<string, string[]>();
for (const [lang, codes] of Object.entries(LANGS)) for (const c of codes) LANGS_OF.set(c, [...(LANGS_OF.get(c) ?? []), lang]);

function convert(d: Raw): Lemma | Form | undefined {
  const senses = d.senses ?? [];
  const of = [...new Set(senses.flatMap((s) => s.form_of?.map((f) => f.word) ?? []))];
  if (of.length) return { f: d.word, of };
  const all = (d.translations ?? []).filter((t) => t.word && t.lang_code);
  const t = all.filter((x) => LANGS_OF.has(x.lang_code!));
  const tags = d.tags ?? [];
  const entry: Lemma = {
    w: d.word,
    p: d.pos ?? '',
    g: (tags.includes('masculine') ? 'm' : '') + (tags.includes('feminine') ? 'f' : ''),
    i: (d.sounds?.find((s) => s.ipa)?.ipa ?? '').replace(/^[\\[/]|[\\\]/]$/g, ''),
    s: senses.filter((s) => s.glosses?.length).map((s) => [s.glosses!.at(-1)!, [...(s.tags ?? []), ...(s.raw_tags ?? []), ...(s.topics ?? [])]]),
    t: t.flatMap((x) => LANGS_OF.get(x.lang_code!)!.map((lang): Lemma['t'][number] => [lang, x.word!.trim(), x.sense?.trim() ?? '', String(x.sense_index ?? '')])),
    n: new Set(all.map((x) => x.lang_code)).size,
  };
  // Everything is kept, except proper nouns without a translation: mostly surnames and villages.
  if (entry.s.length && (entry.t.length || entry.p !== 'name' || isLocal(entry))) return entry;
}

parentPort!.on('message', (lines: string) => {
  let out = '';
  for (const line of lines.split('\n')) {
    const r = line && convert(JSON.parse(line));
    if (r) out += JSON.stringify(r) + '\n';
  }
  parentPort!.postMessage(out);
});
