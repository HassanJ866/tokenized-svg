import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  appType: 'mpa',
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
