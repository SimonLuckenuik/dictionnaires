import { expect, type Page } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const file = (path: string) => pathToFileURL(resolve('dist', path)).href;

/** Wide letters, as on some phones and on the test computers of GitHub. */
export const WIDE = '*{font-family:Verdana,"DejaVu Sans",sans-serif!important}';

export const search = (page: Page) => page.locator('#search');
export const options = (page: Page) => page.locator('[role=listbox] [role=option]');

export async function find(page: Page, typed: string, word: string) {
  await search(page).fill(typed);
  const option = options(page).filter({ has: page.locator('bdi').getByText(word, { exact: true }) }).first();
  await option.click();
  await expect(page.locator('h2')).toHaveText(word);
  // The list updates its active option just after the click; wait so that checks see the settled page.
  await page.waitForFunction(() => {
    const id = document.querySelector('#search')!.getAttribute('aria-activedescendant');
    return !id || document.getElementById(id);
  });
}

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

/** Static server whose folder can be changed, to simulate publishing a new version. */
export async function serve(root: string): Promise<{ url: string; setRoot: (r: string) => void; close: () => void }> {
  let current = root;
  const server: Server = createServer((req, res) => {
    const path = new URL(req.url!, 'http://x').pathname;
    const f = resolve(current, `.${path === '/' ? '/index.html' : path}`);
    if (!existsSync(f) || !statSync(f).isFile()) return void res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': TYPES[extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(readFileSync(f));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as { port: number };
  return { url: `http://127.0.0.1:${port}/`, setRoot: (r) => (current = r), close: () => { server.closeAllConnections(); server.close(); } };
}
