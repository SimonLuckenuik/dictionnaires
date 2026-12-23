import { createReadStream, existsSync, renameSync, statSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { createGunzip } from 'node:zlib';
import { EXTRACT, RAW } from './config.ts';

/** Keeps only the French entries and the fields the packs need, so later steps are quick to rerun. */
const inputs = [RAW, 'tools/extract-worker.ts', 'tools/config.ts'];
if (existsSync(EXTRACT) && inputs.every((f) => statSync(f).mtimeMs < statSync(EXTRACT).mtimeMs)) {
  console.log('Extract is up to date');
} else {
  const MARK = Buffer.from('"lang_code": "fr"');
  const file = await open(`${EXTRACT}.part`, 'w');
  const idle: Worker[] = [];
  let wake = () => {};
  let failure: Error | undefined;
  const results = new Map<number, string>();
  let written = 0;
  const workers = Array.from({ length: Math.min(4, Math.max(1, availableParallelism() - 2)) }, () => {
    const w = new Worker(new URL('./extract-worker.ts', import.meta.url));
    w.on('error', (e) => { failure = e as Error; wake(); });
    idle.push(w);
    return w;
  });
  let sent = 0;
  let writing = Promise.resolve();
  // Results are written in source order so that builds are reproducible.
  const flush = () => {
    while (results.has(written)) {
      const text = results.get(written)!;
      results.delete(written++);
      writing = writing.then(async () => { await file.write(text); });
    }
  };
  const send = async (text: string) => {
    while (!idle.length && !failure) await new Promise<void>((r) => (wake = r));
    if (failure) throw failure;
    const w = idle.pop()!;
    const id = sent++;
    w.once('message', (out: string) => { results.set(id, out); flush(); idle.push(w); wake(); });
    w.postMessage(text);
  };

  let batch: Buffer[] = [];
  let bytes = 0;
  let tail: Buffer[] = [];
  const line = async (l: Buffer) => {
    if (!l.subarray(0, 400).includes(MARK)) return;
    batch.push(l, Buffer.from('\n'));
    bytes += l.length;
    if (bytes > 4e6) {
      await send(Buffer.concat(batch).toString('utf8'));
      batch = [];
      bytes = 0;
    }
  };
  for await (const chunk of createReadStream(RAW, { highWaterMark: 1 << 20 }).pipe(createGunzip({ chunkSize: 1 << 20 })) as AsyncIterable<Buffer>) {
    let start = 0;
    for (let end = chunk.indexOf(10); end >= 0; end = chunk.indexOf(10, start)) {
      const part = chunk.subarray(start, end);
      await line(tail.length ? Buffer.concat([...tail, part]) : part);
      tail = [];
      start = end + 1;
    }
    if (start < chunk.length) tail.push(Buffer.from(chunk.subarray(start)));
  }
  if (tail.length) await line(Buffer.concat(tail));
  if (batch.length) await send(Buffer.concat(batch).toString('utf8'));
  while (written < sent && !failure) await new Promise<void>((r) => (wake = r));
  if (failure) throw failure;
  await writing;
  await file.close();
  await Promise.all(workers.map((w) => w.terminate()));
  renameSync(`${EXTRACT}.part`, EXTRACT);
  console.log(`Extracted ${(statSync(EXTRACT).size / 1e6).toFixed(0)} MB`);
}
