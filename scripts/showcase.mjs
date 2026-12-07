import { compile } from 'tokenized-svg';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { exampleCatalog } from '../examples/catalog.mjs';

const root = new URL('../', import.meta.url);
const styles = [
  ['swiss', 'Swiss modernist', '--color-yellow'],
  ['pixel', 'Pixel art', '--color-blue'],
  ['woodblock', 'Woodblock', '--color-teal'],
  ['isometric', 'Isometric', '--lavender'],
  ['paper', 'Paper cut', '--color-orange'],
];
const boards = [
  {
    file: 'happy-art-tropical.png',
    scenes: exampleCatalog.filter(example => example.style === 'tropical'),
    accents: ['--color-pink', '--color-yellow', '--color-blue', '--color-teal', '--lavender'],
  },
  {
    file: 'light-and-materials.png',
    scenes: exampleCatalog.filter(example => example.style === 'showcase'),
    accents: ['--lavender', '--color-blue', '--color-teal', '--color-yellow', '--color-pink'],
  },
  {
    file: 'example-styles.png',
    scenes: styles.map(([style, label, accent]) => ({
      ...exampleCatalog.find(example => example.style === style), label, accent,
    })),
  },
];

const themeSource = await readFile(new URL('landing/theme.css', root), 'utf8');
const fontPaths = [...themeSource.matchAll(/url\('(\.\/fonts\/[^']+\.woff2)'\)/gu)].map(match => match[1]);
const fonts = new Map(await Promise.all(fontPaths.map(async path => {
  const font = await readFile(new URL(path, new URL('landing/', root)));
  return [path, `data:font/woff2;base64,${font.toString('base64')}`];
})));
const theme = themeSource.replace(/url\('(\.\/fonts\/[^']+\.woff2)'\)/gu, (_url, path) => `url('${fonts.get(path)}')`);

const folder = new URL('docs/images/', root);
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ executablePath: process.argv[2] });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 820 }, reducedMotion: 'reduce' });
  for (const { file, scenes, accents } of boards) {
    const artwork = await Promise.all(scenes.map(async ({ id, title, label, accent }, index) => {
      const packet = await readFile(new URL(`examples/${id}.tokensvg`, root), 'utf8');
      const svg = Buffer.from(compile(packet, { strict: true, motion: 'static' }));
      return { title, label, accent: accent ?? accents[index % accents.length], source: `data:image/svg+xml;base64,${svg.toString('base64')}` };
    }));
    await page.setContent(`<!doctype html><meta charset="UTF-8"><style>
      ${theme}
      * { box-sizing: border-box; }
      body { margin: 0; background: var(--cream); color: var(--ink); font-family: var(--font-body); }
      main { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 22px; padding: 22px 26px 28px; }
      figure { grid-column: span 2; display: flex; flex-direction: column; overflow: hidden; margin: 0;
        border: 3px solid var(--ink); border-radius: var(--border-radius); box-shadow: var(--shadow-ink);
        background: var(--card); }
      figure:nth-child(-n+2) { grid-column: span 3; }
      img { display: block; width: 100%; aspect-ratio: 3 / 2; object-fit: contain; background: var(--ink); }
      figcaption { flex: 1; border-top: 3px solid var(--ink); padding: 10px 15px 11px;
        font: 600 24px/1.1 var(--font-rounded); }
      small { display: block; margin-top: 3px; font: 800 15px/1.2 var(--font-body); }
    </style><main></main>`);
    await page.evaluate(async artwork => {
      const grid = document.querySelector('main');
      for (const { title, label, accent, source } of artwork) {
        const figure = document.createElement('figure');
        const image = new Image();
        const caption = document.createElement('figcaption');
        image.src = source;
        caption.textContent = title;
        if (label) {
          const description = document.createElement('small');
          description.textContent = label;
          caption.append(description);
        }
        figure.style.setProperty('--card', `var(${accent})`);
        figure.append(image, caption);
        grid.append(figure);
      }
      await Promise.all([...grid.querySelectorAll('img')].map(image => image.decode()));
      await document.fonts.ready;
    }, artwork);
    await page.locator('main').screenshot({ path: fileURLToPath(new URL(file, folder)) });
  }
} finally {
  await browser.close();
}
