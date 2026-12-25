import { createHash } from 'node:crypto';
import { licences } from './licences.ts';
import { writeReviewLists } from './review-lists.ts';
import { filesOf, type PackIndex } from '../src/core/pack.ts';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';

/** Makes every edition from the packs and the same bundle (dist/bundle). The exam editions have their own, with less in it. */
const read = (f: string) => readFileSync(f, 'utf8');
const embed = (file: string) => read(file).replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');
const js = embed('dist/bundle/app.js');
const examJs = embed('dist/bundle-examen/app.js');
const css = read('dist/bundle/app.css');
const icon = `data:image/svg+xml;base64,${Buffer.from(read('public/icon.svg')).toString('base64')}`;
for (const d of ['pwa', 'folder', 'single', 'exam']) {
  rmSync(`dist/${d}`, { recursive: true, force: true });
  mkdirSync(`dist/${d}`, { recursive: true });
}

interface Page { edition: string; exam?: string; head: string; scripts: string }
const page = ({ edition, exam, head, scripts }: Page) => `<!doctype html>
<!-- Code: GPL-3.0-or-later. Dictionaries: CC BY-SA 4.0, from the French Wiktionary. Source: https://github.com/SimonLuckenuik/dictionnaires -->
<html lang="fr" data-edition="${edition}"${exam ? ` data-exam="${exam}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head}
<title>Dictionnaire</title>
</head>
<body>
<div id="root"></div>
${scripts}
</body>
</html>
`;
const style = `<style>${css}</style>\n<link rel="icon" href="${icon}">`;
const inline = (code: string) => `<script>${code}</script>`;
const packs = (dir: string) =>
  ['index.js', ...readdirSync(dir).filter((f) => f !== 'index.js')].map((f) => inline(read(`${dir}/${f}`).trim())).join('\n');

// PWA
cpSync('packs/full', 'dist/pwa/data', { recursive: true });
writeFileSync('dist/pwa/app.js', read('dist/bundle/app.js'));
writeFileSync('dist/pwa/app.css', css);
cpSync('public', 'dist/pwa', { recursive: true });
writeFileSync(
  'dist/pwa/manifest.webmanifest',
  JSON.stringify({
    id: './', name: 'Dictionnaire', short_name: 'Dictionnaire', lang: 'fr', start_url: './', scope: './', display: 'standalone',
    background_color: '#e9f0f4', theme_color: '#0a5768',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  }),
);
writeFileSync(
  'dist/pwa/index.html',
  page({
    edition: 'pwa',
    head: '<meta name="description" content="Dictionnaire multilingue gratuit pour les écoles du Québec, utilisable hors connexion.">\n<meta name="theme-color" content="#0a5768">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon.svg">\n<link rel="apple-touch-icon" href="icon-192.png">\n<link rel="stylesheet" href="app.css">',
    scripts: '<script src="app.js"></script>',
  }),
);
const shell = ['./', 'app.js', 'app.css', 'data/index.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];
const template = read('tools/sw-template.js');
const hash = createHash('sha256').update(template);
for (const f of shell) hash.update(readFileSync(`dist/pwa/${f === './' ? 'index.html' : f}`));
const packIndex = JSON.parse(/\["index",(.*)\]\);/.exec(read('packs/full/index.js'))![1]!) as PackIndex;
const packFiles = Object.fromEntries(packIndex.packs.map((p) => [p.lang, filesOf(p)]));
writeFileSync('dist/pwa/sw.js', template.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__SHELL__', JSON.stringify(shell)).replace('__PACK_VERSION__', packIndex.build).replace('__PACKS__', JSON.stringify(packFiles)));

// Validation game: a page of the website only, in its own folder and with its own code
await writeReviewLists('packs/full', 'dist/pwa/valider/data');
for (const f of ['app.js', 'app.css']) cpSync(`dist/bundle-valider/${f}`, `dist/pwa/valider/${f}`);
const { api } = JSON.parse(read('valider/config.json')) as { api: string };
if (!['', 'reponses'].includes(api)) throw new Error('valider/config.json: "api" must be "reponses", or empty while no database is connected');
writeFileSync(
  'dist/pwa/valider/index.html',
  page({
    edition: 'pwa',
    head: '<meta name="description" content="Un jeu pour vérifier les mots des dictionnaires.">\n<meta name="theme-color" content="#0b2b36">\n<link rel="icon" href="../icon.svg">\n<link rel="stylesheet" href="app.css">',
    scripts: '<script src="app.js"></script>',
  })
    .replace('data-edition="pwa"', `data-edition="pwa" data-api="${api}"`)
    .replace('<title>Dictionnaire</title>', '<title>La mosaïque des mots</title>'),
);

// Folder and single file
cpSync('packs/full', 'dist/folder/data', { recursive: true });
writeFileSync('dist/folder/dictionnaire.html', page({ edition: 'folder', head: style, scripts: inline(js) }));
writeFileSync('dist/single/dictionnaire-simple.html', page({ edition: 'single', head: style, scripts: `${packs('packs/core')}\n${inline(js)}` }));

// Exam editions: one file each, and the browser itself blocks every connection.
const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'">`;
for (const [exam, name] of [['bilingual', 'bilingue'], ['french', 'francais']])
  writeFileSync(`dist/exam/dictionnaire-examen-${name}.html`, page({ edition: 'single', exam, head: `${csp}\n${style}`, scripts: `${packs(`packs/exam-${exam}`)}\n${inline(examJs)}` }));

for (const d of ['pwa', 'folder', 'exam']) writeFileSync(`dist/${d}/LICENCES.txt`, licences());

for (const f of ['folder/dictionnaire.html', 'single/dictionnaire-simple.html', 'exam/dictionnaire-examen-bilingue.html', 'exam/dictionnaire-examen-francais.html', 'pwa/app.js'])
  console.log(f.padEnd(44), `${(statSync(`dist/${f}`).size / 1e6).toFixed(2)} MB`);
