/**
 * Builds the MV3 extension into extension/dist. Run twice (classic scripts can't share chunks):
 *   EXT_ENTRY=background vite build -c vite.extension.config.ts
 *   EXT_ENTRY=content    vite build -c vite.extension.config.ts
 */
import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

const entry = process.env.EXT_ENTRY === 'content' ? 'content' : 'background';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  publicDir: false,
  build: {
    outDir: 'extension/dist',
    emptyOutDir: entry === 'background',
    minify: false,
    lib: {
      entry: fileURLToPath(new URL(`./extension/src/${entry}.ts`, import.meta.url)),
      formats: ['iife'],
      name: `vtopEnhancer_${entry}`,
      fileName: () => `${entry}.js`,
    },
  },
});
