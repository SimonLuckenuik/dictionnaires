import { defineConfig } from 'vitest/config';
export default defineConfig({
  define: { __VERSION__: '"test"', __EXAM__: 'false' }, test: { include: ['tests/unit/**/*.test.ts'] } });
