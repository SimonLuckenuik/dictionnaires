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
    // Made by tools/package.ts: run the build once before working on the validation game.
    server.middlewares.use('/valider/data', (req, res, next) => {
      const file = `dist/pwa/valider/data/${/^\/([\w-]+\.json)/.exec(req.url ?? '')?.[1]}`;
      if (!existsSync(file)) return next();
      res.setHeader('Content-Type', 'application/json');
      res.end(readFileSync(file));
    });
  },
};

// One classic script (no modules), so that pages also work from file://. tools/package.ts makes the editions.
// `--mode valider` builds the validation game, a separate page of the website, and `--mode examen` the exam editions.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), devPacks],
  define: { __VERSION__: JSON.stringify(version), __EXAM__: String(mode === 'examen') },
  publicDir: false,
  build: {
    outDir: mode === 'valider' || mode === 'examen' ? `dist/bundle-${mode}` : 'dist/bundle',
    target: ['chrome111', 'safari16.4', 'firefox128'],
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: {
      input: mode === 'valider' ? 'src/review/main.tsx' : 'src/main.tsx',
      output: { format: 'iife', entryFileNames: 'app.js', assetFileNames: 'app[extname]' },
    },
  },
}));
