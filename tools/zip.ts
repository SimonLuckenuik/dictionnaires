import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync, type Zippable } from 'fflate';

/** Puts the downloads of a release in dist/release: ZIP files and the single-file version. */
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const out = 'dist/release';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

function files(dir: string, prefix: string, into: Zippable = {}): Zippable {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, `${prefix}${name}/`, into);
    else into[`${prefix}${name}`] = new Uint8Array(readFileSync(path));
  }
  return into;
}

for (const [dir, name] of [['folder', 'dictionnaire'], ['exam', 'dictionnaire-examens'], ['pwa', 'dictionnaire-site-web']])
  writeFileSync(`${out}/${name}-${version}.zip`, zipSync(files(`dist/${dir}`, `${name}-${version}/`), { level: 6 }));
copyFileSync('dist/single/dictionnaire-simple.html', `${out}/dictionnaire-simple-${version}.html`);
for (const f of readdirSync(out)) console.log(f.padEnd(40), `${(statSync(`${out}/${f}`).size / 1e6).toFixed(1)} MB`);
