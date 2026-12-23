import { createWriteStream, existsSync, mkdirSync, renameSync, statSync, writeFileSync, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { CACHE, RAW, SOURCE } from './config.ts';

/** Downloads the source unless the cached copy has the size the server reports. Use --refresh to force it. */
mkdirSync(CACHE, { recursive: true });
const meta = `${CACHE}/source.json`;
const head = await fetch(SOURCE.url, { method: 'HEAD' });
if (!head.ok) throw new Error(`Source unavailable: HTTP ${head.status}`);
const size = Number(head.headers.get('content-length'));
const date = new Date(head.headers.get('last-modified') ?? Date.now()).toISOString().slice(0, 10);
const cached = existsSync(RAW) && statSync(RAW).size === size;
const known = existsSync(meta) ? JSON.parse(readFileSync(meta, 'utf8')).date : date;

if (cached && known === date && !process.argv.includes('--refresh')) console.log(`Source is up to date (${date})`);
else {
  console.log(`Downloading ${(size / 1e6).toFixed(0)} MB...`);
  const res = await fetch(SOURCE.url);
  if (!res.ok || !res.body) throw new Error(`Download failed: HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body as never), createWriteStream(`${RAW}.part`));
  if (size && statSync(`${RAW}.part`).size !== size) throw new Error('Download is incomplete');
  renameSync(`${RAW}.part`, RAW);
}
writeFileSync(meta, JSON.stringify({ url: SOURCE.url, date, size }));
