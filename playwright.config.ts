import { defineConfig } from '@playwright/test';

// Uses the installed Chrome. Set BROWSER_CHANNEL=msedge to test Edge.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  expect: { timeout: 15_000 },
  use: { channel: process.env.BROWSER_CHANNEL ?? 'chrome', locale: 'fr-CA' },
});
