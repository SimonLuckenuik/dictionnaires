let prev2 = new Uint8Array(64);
let prev = new Uint8Array(64);
let cur = new Uint8Array(64);

/** Edit distance counting adjacent swaps as one error. Returns max + 1 when the limit is exceeded. */
export function distance(a: string, b: string, max: number): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > max) return max + 1;
  if (n + 1 > cur.length) {
    prev2 = new Uint8Array(n + 32);
    prev = new Uint8Array(n + 32);
    cur = new Uint8Array(n + 32);
  }
  for (let j = 0; j <= n; j++) prev[j] = Math.min(j, 255);
  for (let i = 1; i <= m; i++) {
    cur[0] = Math.min(i, 255);
    let best = cur[0]!;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cb = b.charCodeAt(j - 1);
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (ca === cb ? 0 : 1));
      if (i > 1 && j > 1 && ca === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === cb) v = Math.min(v, prev2[j - 2]! + 1);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    const t = prev2;
    prev2 = prev;
    prev = cur;
    cur = t;
  }
  return Math.min(prev[n]!, max + 1);
}

/** Set of letters in a word as bits: a cheap test to skip words that cannot be close. */
export function letterMask(s: string): number {
  let mask = 0;
  for (let i = 0; i < s.length; i++) mask |= 1 << (s.charCodeAt(i) & 31);
  return mask;
}

export function bitCount(x: number): number {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}
