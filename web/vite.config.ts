import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// Built pages only: the dev server injects inline styles. 'unsafe-inline' styles stay until the progress bars stop using style attributes.
const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'; object-src 'none'";
const csp = (): Plugin => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head' }],
});

// The game serves the built page on port 8787; `npm run dev` serves this source with hot reload and passes /api through to it.
export default defineConfig({
  plugins: [svelte(), csp()],
  server: { proxy: { '/api': 'http://localhost:8787' } },
  build: {
    modulePreload: false,
    rolldownOptions: { output: { entryFileNames: 'app.js', assetFileNames: '[name][extname]' } },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
