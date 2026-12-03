import { compile } from 'tokenized-svg';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { exampleCatalog } from '../examples/catalog.mjs';

const directory = new URL('../landing/thumbnails/', import.meta.url);
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  for (const { id } of exampleCatalog.filter(example => example.style === 'showcase')) {
    const packet = await readFile(new URL(`../examples/${id}.tokensvg`, import.meta.url), 'utf8');
    const svg = Buffer.from(compile(packet, { strict: true, motion: 'static' }));
    const source = `data:image/svg+xml;base64,${svg.toString('base64')}`;
    const dataUrl = await page.evaluate(async url => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = Math.round(canvas.width * image.naturalHeight / image.naturalWidth);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', 0.92);
    }, source);
    const prefix = 'data:image/webp;base64,';
    if (!dataUrl.startsWith(prefix)) throw new Error('Chromium could not encode a WebP thumbnail.');
    await writeFile(new URL(`${id}-480.webp`, directory), Buffer.from(dataUrl.slice(prefix.length), 'base64'));
  }
} finally {
  await browser.close();
}
