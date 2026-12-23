import { Dictionary } from '../core/dictionary.ts';
import { filesOf, FORMAT, FORMS, partName, PIVOT, type PackFile, type PackIndex } from '../core/pack.ts';

/*
 * The only code that knows where packs come from. Pack files are classic scripts that push
 * [name, content] onto self.__dict. They are either already in the page (single-file version)
 * or added as <script> tags, because fetch() does not work on file:// pages.
 */
type Edition = 'pwa' | 'folder' | 'single' | 'dev';
export const edition = (document.documentElement.dataset.edition ?? 'dev') as Edition;

/** Ministry exam editions: 'bilingual' has no definitions, 'french' has no translations. Set at build time. */
export const exam = document.documentElement.dataset.exam as 'bilingual' | 'french' | undefined;

export class PackError extends Error {
  readonly reason: 'missing' | 'mismatch';
  constructor(reason: 'missing' | 'mismatch') {
    super(reason);
    this.reason = reason;
  }
}

function take(name: string): unknown {
  const queue = ((self as unknown as { __dict?: [string, unknown][] }).__dict ??= []);
  const i = queue.findIndex(([n]) => n === name);
  return i < 0 ? undefined : queue.splice(i, 1)[0]![1];
}

function addScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => { s.remove(); resolve(); };
    s.onerror = () => { s.remove(); reject(new PackError('missing')); };
    document.head.append(s);
  });
}

async function read(name: string, version = ''): Promise<unknown> {
  const ready = take(name);
  if (ready !== undefined) return ready;
  await addScript(`data/${name}.js${version}`);
  const loaded = take(name);
  if (loaded === undefined) throw new PackError('missing');
  return loaded;
}

let index: Promise<PackIndex> | undefined;
export function loadIndex(): Promise<PackIndex> {
  index ??= read('index').then((i) => {
    if ((i as PackIndex).format !== FORMAT) throw new PackError('mismatch');
    return i as PackIndex;
  });
  index.catch(() => (index = undefined));
  return index;
}

/** The version lets the service worker keep packs from different builds apart. */
const versionOf = (build: string) => (edition === 'pwa' ? `?v=${build}` : '');

/** Files read later must come from the same build: a website may have been updated since the page opened. */
async function readExtra<T>(name: string, build: string): Promise<T> {
  const content = (await read(name, versionOf(build))) as T & { build: string };
  if (content.build !== build) throw new PackError('mismatch');
  return content;
}

async function loadPack(lang: string): Promise<PackFile> {
  const { build } = await loadIndex();
  const pack = (await read(lang, versionOf(build))) as PackFile;
  if (pack.format !== FORMAT || pack.build !== build) throw new PackError('mismatch');
  return pack;
}

let dictionary: Promise<Dictionary> | undefined;
const loading = new Map<string, Promise<void>>();

/** Loads the packs needed for these languages, once each. */
export async function loadDictionary(langs: string[]): Promise<Dictionary> {
  dictionary ??= loadPack(PIVOT).then((p) => Dictionary.open(p, async (part) => (await readExtra<{ blocks: string[] }>(partName(part), p.build)).blocks));
  dictionary.catch(() => (dictionary = undefined));
  await Promise.all(
    langs.filter((l) => l !== PIVOT).map((lang) => {
      let job = loading.get(lang);
      if (!job) {
        job = Promise.all([dictionary!, loadPack(lang)]).then(([d, pack]) => d.add(pack));
        loading.set(lang, job);
        job.catch(() => loading.delete(lang));
      }
      return job;
    }),
  );
  return dictionary;
}

/** Lets the search recognize inflected forms. Call it once the search is usable. */
export async function loadForms(target: Dictionary): Promise<void> {
  await target.addForms((await readExtra<{ forms: string }>(FORMS, target.build)).forms);
}

/** Addresses of every file these languages need, for downloading ahead of use. */
export async function packUrls(langs: string[]): Promise<string[]> {
  const { build, packs } = await loadIndex();
  return packs
    .filter((p) => p.lang === PIVOT || langs.includes(p.lang))
    .flatMap(filesOf)
    .map((name) => new URL(`data/${name}.js${versionOf(build)}`, document.baseURI).href);
}
