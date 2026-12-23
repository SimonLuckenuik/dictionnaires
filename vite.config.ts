import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { existsSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

/** Serves the built packs to the development server. */
const devPacks: Plugin = {
  name: 'dev-packs',
  configureServer(server) {
    server.middlewares.use('/data', (req, res, next) => {
      const file = `packs/full/${/^\/([\w-]+\.js)/.exec(req.url ?? '')?.[1]}`;
      if (!existsSync(file)) return next();
      res.setHeader('Content-Type', 'text/javascript');
      res.end(readFileSync(file));
    });
  },
};

// One classic script (no modules), so that pages also work from file://. tools/package.ts makes the editions.
export default defineConfig({
  plugins: [react(), tailwindcss(), devPacks],
  define: { __VERSION__: JSON.stringify(version) },
  publicDir: false,
  build: {
    outDir: 'dist/bundle',
    target: ['chrome111', 'safari16.4', 'firefox128'],
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: {
      input: 'src/main.tsx',
      output: { format: 'iife', entryFileNames: 'app.js', assetFileNames: 'app[extname]' },
    },
  },
});
