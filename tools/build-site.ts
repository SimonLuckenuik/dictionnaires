import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { unzipSync } from 'fflate';

/*
 * `npm run build:site`, used by Cloudflare. The dictionaries do not exist there, because making them needs a
 * 720 MB download. So this fetches the website of the latest release: exactly the files GitHub built and tested.
 */
const REPOSITORY = 'SimonLuckenuik/dictionnaires';

async function useLatestRelease(): Promise<void> {
  const api = await fetch(`https://api.github.com/repos/${REPOSITORY}/releases/latest`, { headers: { 'User-Agent': 'site-build' } });
  // The web page also gives the version, for when the shared build servers have used up the API limit.
  const tag = api.ok
    ? ((await api.json()) as { tag_name: string }).tag_name
    : (await fetch(`https://github.com/${REPOSITORY}/releases/latest`)).url.split('/').at(-1)!;
  const version = tag.replace(/^v/, '');
  const name = `dictionnaire-site-web-${version}`;
  const response = await fetch(`https://github.com/${REPOSITORY}/releases/download/${tag}/${name}.zip`);
  if (!response.ok) throw new Error(`Cannot download release ${tag}: HTTP ${response.status}`);
  const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
  rmSync('dist/pwa', { recursive: true, force: true });
  let count = 0;
  for (const [path, data] of Object.entries(files)) {
    if (!path.startsWith(`${name}/`) || path.includes('..') || path.endsWith('/')) continue;
    const target = `dist/pwa/${path.slice(name.length + 1)}`;
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data);
    count++;
  }
  if (!count) throw new Error(`Release ${tag} has no website files`);
  console.log(`Website of release ${tag}: ${count} files in dist/pwa`);
}

await useLatestRelease();
