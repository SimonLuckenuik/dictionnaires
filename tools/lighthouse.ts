import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import { preview } from 'vite';

/** Checks the website version with Lighthouse. Fails when accessibility, best practices or SEO fall below 100 / 95 / 90. */
const LEAST: Record<string, number> = { accessibility: 100, 'best-practices': 95, seo: 90 };
const port = 9333;
const server = await preview({ build: { outDir: 'dist/pwa' }, preview: { port: 4174, strictPort: true } });
const browser = await chromium.launch({ channel: 'chrome', args: [`--remote-debugging-port=${port}`] });
let failed = false;
try {
  mkdirSync('dist/reports', { recursive: true });
  const result = await lighthouse('http://localhost:4174/', { port, output: 'html', logLevel: 'error' });
  const { categories, audits } = result!.lhr;
  writeFileSync('dist/reports/lighthouse.html', result!.report as string);
  for (const c of Object.values(categories)) {
    const score = Math.round((c.score ?? 0) * 100);
    const low = score < (LEAST[c.id] ?? 0);
    failed ||= low;
    console.log(`${c.title}: ${score}${low ? ` (needs ${LEAST[c.id]})` : ''}`);
    for (const { id } of c.auditRefs) {
      const a = audits[id]!;
      if (a.score !== null && a.score < 0.9) console.log(`   ${a.title}${a.displayValue ? `: ${a.displayValue}` : ''}`);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = failed ? 1 : 0;
