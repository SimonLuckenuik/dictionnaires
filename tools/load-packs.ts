import { readFileSync } from 'node:fs';
import { Dictionary } from '../src/core/dictionary.ts';
import { FORMS, partName, type PackFile, type PackIndex } from '../src/core/pack.ts';

/** Reads built packs from disk, for validation and tests. */
export async function loadPacks(dir: string): Promise<{ index: PackIndex; files: PackFile[]; parts: string[][]; dictionary: Dictionary }> {
  const read = (name: string) => {
    const text = readFileSync(`${dir}/${name}.js`, 'utf8');
    return (JSON.parse(text.slice(text.indexOf('push(') + 5, text.lastIndexOf(')'))) as [string, unknown])[1];
  };
  const index = read('index') as PackIndex;
  const files = index.packs.map((p) => read(p.lang) as PackFile);
  const parts = Array.from({ length: index.packs[0]!.parts }, (_, i) => (read(partName(i)) as { blocks: string[] }).blocks);
  const dictionary = await Dictionary.open(files[0]!, async (i) => parts[i]!);
  await dictionary.addForms((read(FORMS) as { forms: string }).forms);
  for (const f of files.slice(1)) await dictionary.add(f);
  return { index, files, parts, dictionary };
}
