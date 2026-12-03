import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { compile } from 'tokenized-svg';
import { exampleCatalog } from './examples/catalog.mjs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  appType: 'mpa',
  plugins: [{
    name: 'gallery-previews',
    async buildStart() {
      const folder = new URL('./dist/gallery/', import.meta.url);
      await mkdir(folder, { recursive: true });
      await Promise.all(exampleCatalog.map(async ({ id }) => {
        const packet = await readFile(new URL('./examples/' + id + '.tokensvg', import.meta.url), 'utf8');
        await writeFile(new URL(id + '.svg', folder), compile(packet, { strict: true, motion: 'static' }));
      }));
    },
  }],
  base: './',
  worker: { format: 'es' },
  build: {
    outDir: 'dist/site',
    rollupOptions: {
      input: {
        home: fileURLToPath(new URL('./index.html', import.meta.url)),
        playground: fileURLToPath(new URL('./playground/index.html', import.meta.url)),
      },
    },
  },
});
