const MARKS = /\p{M}+/gu;
const LATIN: Record<string, string> = { œ: 'oe', æ: 'ae', ß: 'ss', "'": ' ', '’': ' ', '-': ' ' };
for (const c of 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ') LATIN[c] = c.normalize('NFD')[0]!;

/** Reduces text to a comparison key: no case, accents, ligatures, Arabic vowel marks or punctuation. */
export function normalize(text: string): string {
  let s = text.toLowerCase();
  if (/^[a-z]+$/.test(s)) return s;
  // Fast path: covers nearly all French, English and Spanish words.
  if (/^[a-zà-öù-ýÿœßæ'’-]+$/.test(s)) return s.replace(/[^a-z]/g, (c) => LATIN[c] ?? c).trim();
  s = s
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(MARKS, '')
    // Letters without a decomposition: Vietnamese d with stroke, Ukrainian g.
    .replace(/đ/g, 'd')
    .replace(/ґ/g, 'г')
    .replace(/[\u0640\u200e\u200f]/g, '')
    .replace(/\u0671/g, '\u0627')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u0649\u06cc]/g, '\u064a')
    .replace(/\u06a9/g, '\u0643')
    .replace(/\u200c/g, '')
    .replace(/[’'ʼ‘`´\-‐‑–.,;:!?¿¡()«»"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // The Arabic article is optional in searches.
  if (s.length > 4 && s.startsWith('\u0627\u0644')) s = s.slice(2);
  return s;
}
