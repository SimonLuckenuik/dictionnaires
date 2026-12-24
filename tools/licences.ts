import { existsSync, readdirSync, readFileSync } from 'node:fs';

interface Manifest { name: string; version: string; license?: string; dependencies?: Record<string, string> }

/** Licence texts of this project and of the libraries inside the app, to ship with every download. */
export function licences(): string {
  const parts = [
    `DICTIONNAIRE
Source: https://github.com/SimonLuckenuik/dictionnaires

Code: GNU General Public License, version 3 or later. Text: https://www.gnu.org/licenses/gpl-3.0.html
Dictionaries (data): Creative Commons Attribution-ShareAlike 4.0. Text: https://creativecommons.org/licenses/by-sa/4.0/
The dictionaries come from the French Wiktionary (https://fr.wiktionary.org) and its contributors, extracted by
Kaikki.org. They were filtered, reorganized and, for some languages, completed. Some Dari words come from the English
Wiktionary (https://en.wiktionary.org) and its contributors, also extracted by Kaikki.org.

LIBRARIES INCLUDED IN THE APP`,
  ];
  const done = new Set<string>();
  const read = (dir: string) => JSON.parse(readFileSync(`${dir}/package.json`, 'utf8')) as Manifest;
  const visit = (name: string) => {
    const dir = `node_modules/${name}`;
    if (done.has(name) || !existsSync(`${dir}/package.json`)) return;
    done.add(name);
    const { version, license, dependencies } = read(dir);
    const file = readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
    parts.push(`${'-'.repeat(70)}\n${name} ${version} (${license ?? 'see text'})\n\n${file ? readFileSync(`${dir}/${file}`, 'utf8').trim() : ''}`);
    Object.keys(dependencies ?? {}).forEach(visit);
  };
  Object.keys(read('.').dependencies ?? {}).forEach(visit);
  return `${parts.join('\n\n')}\n`;
}
