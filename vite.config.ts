import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

/** Files from `public` that the app needs without a connection. */
const KEEP = ['/', '/fonts/jost.woff2', '/fonts/jost-ext.woff2', '/fonts/gilda.woff2', '/fonts/gilda-ext.woff2', '/icon.svg', '/icon-192.png', '/manifest.webmanifest'];

export default defineConfig({
  server: { port: 4420, strictPort: true },
  preview: { port: 4421, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [
    {
      // Writes the offline worker with the names of the files this build made.
      name: 'offline',
      apply: 'build',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const made = Object.values(bundle), files = [...KEEP, ...made.filter((f) => /\.(js|css)$/.test(f.fileName)).map((f) => `/${f.fileName}`)];
          const hash = createHash('sha1');
          for (const f of made) hash.update(f.fileName).update(f.type === 'chunk' ? f.code : f.source);
          const source = readFileSync(resolve(import.meta.dirname, 'src/sw.js'), 'utf8')
            .replace('__FILES__', JSON.stringify(files))
            .replace('__VERSION__', hash.digest('hex').slice(0, 10));
          this.emitFile({ type: 'asset', fileName: 'sw.js', source });
        },
      },
    },
  ],
});
