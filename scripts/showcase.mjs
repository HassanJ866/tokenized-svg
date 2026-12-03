import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const tracks = [
  ['studio', 'Studio product imagery', [['prism', 'Prism No. 7'], ['arc', 'Arc Studio headphones'], ['materials', 'Material studies']]],
  ['cinematic', 'Cinematic illustration', [['deep-signal', 'Deep Signal'], ['spectral', 'Spectral Valley'], ['koi', 'Ink and Ember']]],
];
const folder = new URL('../docs/images/', import.meta.url);
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ executablePath: process.argv[2] });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 350 }, deviceScaleFactor: 1 });
  for (const [id, title, scenes] of tracks) {
    const artwork = await Promise.all(scenes.map(async ([name, caption]) =>
      [caption, (await readFile(new URL(`../examples/${name}.svg`, import.meta.url))).toString('base64')]));
    await page.setContent(`<!doctype html><meta charset="UTF-8"><style>
      *{box-sizing:border-box}body{margin:0;background:#141721;color:#f1eef9;font:500 17px/1.3 system-ui,sans-serif}
      main{padding:21px 24px}h1{font-size:23px;margin:0 0 15px;letter-spacing:-.3px}
      .art{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
      figure{margin:0;overflow:hidden;border:1px solid #343546;border-radius:10px;background:#1f2332}
      img{display:block;width:100%;aspect-ratio:3/2}figcaption{padding:10px 12px;font-size:15px}
    </style><main><h1></h1><div class="art"></div></main>`);
    await page.evaluate(async ({ title, artwork }) => {
      document.querySelector('h1').textContent = title;
      for (const [label, svg] of artwork) {
        const figure = document.createElement('figure');
        const image = new Image();
        const caption = document.createElement('figcaption');
        caption.textContent = label;
        image.src = `data:image/svg+xml;base64,${svg}`;
        figure.append(image, caption);
        document.querySelector('.art').append(figure);
        await image.decode();
      }
    }, { title, artwork });
    await page.locator('main').screenshot({ path: fileURLToPath(new URL(`${id}.png`, folder)) });
  }
} finally { await browser.close(); }
