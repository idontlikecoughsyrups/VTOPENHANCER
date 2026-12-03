/**
 * Emits dist/sw.js with a precache list of every built asset plus a content hash as the
 * cache version, so each deploy gets a fresh cache and old ones are cleaned up.
 * Hand-written (no Workbox) to keep the offline logic small and auditable.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

export function serviceWorkerPlugin(): Plugin {
  return {
    name: 'vtop-enhancer-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const assets = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const publicFiles = ['/', '/index.html', '/offline.html', '/manifest.json', '/icons/icon.svg'];
      const urls = [...new Set([...publicFiles, ...assets.map((a) => `/${a}`)])];
      const version = createHash('sha256').update(urls.join('|')).digest('hex').slice(0, 12);
      const template = readFileSync(fileURLToPath(new URL('./sw-template.js', import.meta.url)), 'utf8');
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template.replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify(urls)),
      });
    },
  };
}
