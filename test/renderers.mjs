import { packUtilityScene } from '../packages/tokenized-svg/dist/packed.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';
import { compile } from 'tokenized-svg';
import { preview } from 'vite';
import { exampleCatalog } from '../examples/catalog.mjs';
import { trackFailedRequests } from './browser-requests.mjs';

function pauseAt(svg, progress) {
  return svg.replace(/<style>(.*?)<\/style>/su, (_style, css) => `<style>${css.replace(
    /([\w-]+) (\d+)ms ([\w-]+) \d+ms (?:\d+|infinite) both\b/gu,
    (_animation, name, duration, easing) => `${name} ${duration}ms ${easing} -${Math.round(Number(duration) * progress)}ms 1 both paused`,
  )}</style>`);
}

const scenes = await Promise.all(exampleCatalog.map(async ({ id, style }) => {
  const packet = await readFile(new URL('../examples/' + id + '.tokensvg', import.meta.url), 'utf8');
  const still = await readFile(new URL('../dist/gallery/' + id + '.svg', import.meta.url), 'utf8');
  const animated = compile(packet, { strict: true });
  return { id, style, packet, still, frames: [pauseAt(animated, 0), pauseAt(animated, .37)] };
}));

const server = await preview({
  root: fileURLToPath(new URL('../', import.meta.url)),
  configFile: false,
  base: '/tokenized-svg/',
  build: { outDir: 'dist/site' },
  preview: { host: '127.0.0.1', port: 0 },
});
const url = `http://127.0.0.1:${server.httpServer.address().port}/tokenized-svg/playground/`;
const source = '<svg class="canvas-160x80"><rect id="moving" x="30" y="30" width="22" height="22" fill="blue" ' +
  'transform="translate(22 3)" class="motion-drift-[12,-14] motion-ease-linear"/></svg>';
const animated = compile(packUtilityScene(source));
const still = compile(packUtilityScene(source), { motion: 'static' });
const midframe = pauseAt(animated, .5);

function compareRasters(page, scenes) {
  return page.evaluate(async sources => {
    async function render(svg) {
      // Use fresh image resources at the same raster dimensions on every engine.
      const image = new Image(720, 480);
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      try {
        image.src = url;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 720;
        canvas.height = 480;
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0, 720, 480);
        return context.getImageData(0, 0, 720, 480).data;
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    const [first, second] = await Promise.all(sources.map(render));
    let changed = 0;
    const colors = new Set();
    for (let i = 0; i < first.length; i += 4) {
      if (first[i] !== second[i] || first[i + 1] !== second[i + 1] ||
          first[i + 2] !== second[i + 2] || first[i + 3] !== second[i + 3]) changed++;
      if (second[i + 3]) colors.add(second[i] << 16 | second[i + 1] << 8 | second[i + 2]);
    }
    return { changed, colors: colors.size };
  }, scenes);
}

async function checkRenderer(browserType) {
  const browser = await browserType.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 880 }, reducedMotion: 'reduce' });
    const failures = [];
    const failedRequests = await trackFailedRequests(page);
    page.on('pageerror', error => failures.push(error.message));
    const response = await page.goto(url);
    assert.equal(response.status(), 200);
    const previewImage = page.locator('#image');
    let previousUrl;
    for (const { id, style, packet, still: expected } of scenes) {
      await page.getByRole('textbox', { name: 'Packed words' }).fill(packet);
      await page.waitForFunction(previous => {
        const image = document.querySelector('#image');
        return image.getAttribute('src') && image.src !== previous && !document.querySelector('#download').disabled;
      }, previousUrl);
      previousUrl = await previewImage.getAttribute('src');
      const { svg: actual, width } = await previewImage.evaluate(async image => {
        await image.decode();
        const svg = await (await fetch(image.src)).text();
        return { svg, width: image.naturalWidth };
      });
      assert.equal(width, 720, id);
      assert.ok(actual === expected, `${id} must produce the generated standalone SVG byte for byte.`);
      const pixels = await compareRasters(page, [expected, actual]);
      assert.equal(pixels.changed, 0, id);
      // Pixel art uses limited palettes and crisp edges.
      const minimumColors = style === 'pixel' ? 16 : 51;
      assert.ok(pixels.colors >= minimumColors, `${id} drew ${pixels.colors} colors, expected at least ${minimumColors}`);
    }
    assert.deepEqual([...failures, ...failedRequests()], []);
    await page.close();

    const motionPage = await browser.newPage({ reducedMotion: 'no-preference' });
    await motionPage.setContent(animated);
    const transform = await motionPage.locator('#moving').evaluate(async element => {
      const [animation] = element.getAnimations();
      if (!animation) return null;
      await animation.ready;
      animation.pause();
      animation.currentTime = 600;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const matrix = element.getCTM();
      return [matrix.e, matrix.f];
    });
    assert.deepEqual(transform, [34, -11], 'Drift should add to the authored transform.');
    await motionPage.emulateMedia({ reducedMotion: 'reduce' });
    await motionPage.waitForFunction(() => {
      const element = document.querySelector('#moving');
      const matrix = element.getCTM();
      return !element.getAnimations().length && matrix.e === 22 && matrix.f === 3;
    });
    await motionPage.emulateMedia({ reducedMotion: 'no-preference' });
    async function frame(markup) {
      const image = Buffer.from(markup).toString('base64');
      await motionPage.setContent(`<body style="margin:0"><img width="160" height="80" src="data:image/svg+xml;base64,${image}"></body>`);
      await motionPage.locator('img').evaluate(node => node.decode());
      return motionPage.locator('img').screenshot();
    }
    const stillFrame = await frame(still);
    const animatedFrame = await frame(midframe);
    assert.ok(!stillFrame.equals(animatedFrame), 'Animation should visibly move an exported SVG image.');
    for (const { id, frames } of scenes) {
      const { changed } = await compareRasters(motionPage, frames);
      assert.ok(changed > 10, `${id} must visibly animate in a standalone SVG image.`);
    }
    console.log(`${browserType.name()} ${browser.version()} — ${scenes.length} still exports and animated scenes, additive transforms and reduced motion`);
  } finally { await browser.close(); }
}

try {
  const results = await Promise.allSettled([chromium, firefox, webkit].map(checkRenderer));
  const errors = results.flatMap((result, index) => result.status === 'rejected' ?
    [new Error(`${[chromium, firefox, webkit][index].name()}: ${result.reason.stack ?? result.reason}`)] : []);
  if (errors.length) throw new AggregateError(errors, 'Renderer checks failed.');
} finally { await server.close(); }
