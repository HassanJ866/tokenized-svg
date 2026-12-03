import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { compile, pack } from 'tokenized-svg';
import { compileXml } from '../packages/tokenized-svg/dist/compiler.js';
import { exampleCatalog } from '../examples/catalog.mjs';
import { galleryFixtures, rawBaseline } from '../scripts/benchmark.mjs';
import { trackFailedRequests } from './browser-requests.mjs';

const server = await preview({
  root: fileURLToPath(new URL('../', import.meta.url)),
  base: '/tokenized-svg/',
  build: { outDir: 'dist/site' },
  configFile: false,
  preview: { host: '127.0.0.1', port: 0 },
});
let browser;

async function checkPageStylesBeforeAppScripts(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.addInitScript(() => localStorage.setItem('tokenized-svg-theme', 'dark'));
    await page.route(/\/assets\/[^/]+\.js$/u, route => route.abort());
    await page.goto(`${origin}/tokenized-svg/`);
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.equal(await page.getByRole('navigation', { name: 'Main navigation' }).isVisible(), false);
    await page.getByRole('link', { name: 'Open playground', exact: true }).first().click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.equal(await page.locator('.workspace').evaluate(element => getComputedStyle(element).display), 'grid');
    assert.equal(await page.getByLabel('Packed words').isVisible(), true);
    await page.locator('.brand').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.equal(await page.locator('.hero').evaluate(element => getComputedStyle(element).display), 'grid');
  } finally {
    await page.close();
  }
}

async function checkStyleFilters(page, gallery) {
  const filters = page.getByRole('group', { name: 'Example styles' });
  assert.equal(await filters.getByRole('button', { name: 'Light & materials', exact: true }).count(), 1);
  for (const chip of await filters.getByRole('button').all()) {
    const label = await chip.textContent();
    if (label === 'All') continue;
    await chip.click();
    const cards = gallery.locator('[data-example]:visible');
    const count = await cards.count();
    assert.ok(count >= 5, `${label} should have at least five examples`);
    assert.equal(await cards.locator('.gallery-token-stat').count(), count, label);
    if (label === 'Light & materials') {
      assert.deepEqual(await cards.evaluateAll(items => items.map(item => item.dataset.example)),
        ['spectral', 'arc', 'deep-signal', 'prism', 'materials']);
    }
  }
  await filters.getByRole('button', { name: 'All', exact: true }).click();
  const all = await gallery.locator('[data-example]:visible').evaluateAll(cards => cards.map(card => card.dataset.style));
  assert.equal(all.length, exampleCatalog.length);
  assert.equal(all.lastIndexOf('tropical'), 4);
  assert.ok(all.slice(0, 5).every(style => style === 'tropical'));
}

async function checkWrapping(field) {
  assert.ok(await field.evaluate(node => {
    node.scrollLeft = 1000;
    return node.scrollLeft === 0 && node.scrollWidth === node.clientWidth;
  }), 'Packed words must wrap inside the editor.');

}

async function checkPreviewInView(page) {
  await page.waitForFunction(() => {
    const panel = document.querySelector('#live-preview');
    const { top, bottom } = panel.getBoundingClientRect();
    return panel === document.activeElement && top >= 0 && bottom <= innerHeight;
  }, undefined, { timeout: 5000 });
}

try {
  const executablePath = process.argv[2];
  browser = await chromium.launch({ executablePath });
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  await checkPageStylesBeforeAppScripts(browser, origin);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const failures = [];
  const failedRequests = await trackFailedRequests(page);
  page.on('pageerror', error => failures.push(error.message));
  page.on('console', message => { if (message.type() === 'error') failures.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
  await page.goto(`${origin}/tokenized-svg/`);
  await page.getByRole('heading', { name: /Small code\.\s*Big SVG\./u }).waitFor();
  const landingGallery = page.locator('#landing-example-list');
  await landingGallery.getByRole('link', { name: /Tropic Press/u }).waitFor();
  assert.equal(await landingGallery.getByRole('link').count(), exampleCatalog.length);
  assert.equal(await landingGallery.locator('img').last().getAttribute('src'), null);
  const tokenLabels = await landingGallery.locator('.gallery-token-stat').allTextContents();
  assert.equal(tokenLabels.length, exampleCatalog.length);
  const tokenUsage = JSON.parse(await readFile(new URL('../examples/token-usage.json', import.meta.url), 'utf8'));
  const summary = tokenUsage.summary[tokenUsage.tokenizer];
  assert.equal(summary.sceneCount, exampleCatalog.length);
  assert.equal(await page.locator('.proof-number').textContent(), `${summary.directSavingsPercent.toFixed(1)}%`);
  const tropic = tokenUsage.counts['tropic-press'];
  const tropicDecrease = (100 * (tropic.nativeTokens - tropic.packedTokens) / tropic.nativeTokens).toFixed(1);
  assert.equal(await landingGallery.locator('[data-example="tropic-press"] .gallery-token-stat').textContent(), `${tropicDecrease}% fewer tokens`);
  await checkStyleFilters(page, landingGallery);
  await page.getByRole('button', { name: 'Happy Art Tropical', exact: true }).click();
  await landingGallery.getByRole('link', { name: /Tropic Press/u }).click();
  assert.equal(new URL(page.url()).searchParams.get('example'), 'tropic-press');
  await page.waitForFunction(() => document.querySelector('#source').value.startsWith('TOKENSVG1 ') &&
    !document.querySelector('#download').disabled);
  const exampleGallery = page.locator('#example-list');
  assert.equal(await exampleGallery.getByRole('button', { name: /Tropic Press/u }).getAttribute('aria-pressed'), 'true');
  await page.getByLabel('SVG motion').selectOption('enabled');
  await waitForMotion(true);
  const animating = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export SVG' }).click();
  const animation = await animating;
  assert.equal(animation.suggestedFilename(), 'tropic-press.svg');
  assert.equal(await readFile(await animation.path(), 'utf8'), compile(await page.locator('#source').inputValue()));
  await checkStyleFilters(page, exampleGallery);
  assert.deepEqual(await exampleGallery.locator('.gallery-token-stat').allTextContents(), tokenLabels);
  assert.equal(await exampleGallery.getByText('Show', { exact: true }).count(), exampleCatalog.length);
  await page.locator('#image').evaluate(image => image.decode());
  await page.goto(`${origin}/tokenized-svg/`);
  await page.getByRole('link', { name: 'Open playground', exact: true }).first().click();
  assert.equal(new URL(page.url()).pathname, '/tokenized-svg/playground/');
  const source = page.getByRole('textbox', { name: 'Packed words' });
  const save = page.getByRole('button', { name: 'Export SVG' });
  await page.waitForFunction(() => document.querySelector('#image').naturalWidth === 720);
  assert.equal(await save.isEnabled(), true);
  assert.equal(await page.getByLabel('SVG motion').inputValue(), 'static');
  assert.match(await page.locator('#status').textContent(), /Ready/u);
  assert.equal(await page.locator('#filename').textContent(), 'deep-signal.tokensvg');
  await checkWrapping(source);
  const artifacts = new URL('../test-results/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  await page.screenshot({ path: fileURLToPath(new URL('playground-desktop.png', artifacts)), fullPage: true });

  for (const [id, title] of [['deep-signal', 'Deep signal'], ['prism', 'Prism No. 7'], ['arc', 'Arc Studio headphones']]) {
    const example = exampleGallery.getByRole('button', { name: `Show ${title} in live preview` });
    await example.scrollIntoViewIfNeeded();
    const thumbnail = example.locator('img[src]');
    assert.match(await thumbnail.getAttribute('src'), /\.webp$/u);
    assert.ok(await thumbnail.evaluate(async image => {
      await image.decode();
      const card = image.closest('button').getBoundingClientRect();
      return image.naturalWidth === 480 && image.clientWidth >= card.width - 4 && image.clientHeight > card.height * .65;
    }));
    await example.getByText('Show', { exact: true }).click();
    await page.waitForFunction(id => document.querySelector('#filename').textContent === `${id}.tokensvg` &&
      !document.querySelector('#download').disabled, id);
    await page.locator('#image').evaluate(image => image.decode());
    assert.equal(await example.getAttribute('aria-pressed'), 'true');
    await checkPreviewInView(page);
    const exporting = page.waitForEvent('download');
    await save.click();
    const exported = await exporting;
    assert.equal(exported.suggestedFilename(), `${id}.svg`);
    const standalone = await readFile(new URL(`../dist/gallery/${id}.svg`, import.meta.url), 'utf8');
    assert.equal(await readFile(await exported.path(), 'utf8'), standalone.trimEnd());
  }

  async function waitForMotion(enabled) {
    await page.waitForFunction(async enabled => {
      const image = document.querySelector('#image');
      if (!image.src || document.querySelector('#download').disabled) return false;
      const svg = await (await fetch(image.src)).text();
      return svg.includes('@keyframes') === enabled;
    }, enabled);
  }

  await page.getByRole('button', { name: /Deep signal/u }).click();
  await page.waitForFunction(() => document.querySelector('#filename').textContent === 'deep-signal.tokensvg' &&
    !document.querySelector('#download').disabled);
  await page.getByLabel('SVG motion').selectOption('enabled');
  await waitForMotion(true);
  const additive = await page.locator('#image').evaluate(async image =>
    (await (await fetch(image.src)).text()).includes('animation-composition:add'));
  assert.ok(additive, 'Deep Signal should render additive motion.');
  await page.getByLabel('SVG motion').selectOption('static');
  await waitForMotion(false);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await waitForMotion(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await waitForMotion(false);

  const material = page.getByRole('button', { name: /Material studies/u });
  await material.click();
  await page.waitForFunction(() => document.querySelector('#filename').textContent === 'materials.tokensvg' &&
    !document.querySelector('#download').disabled);
  await page.locator('#image').evaluate(image => image.decode());
  assert.equal(await material.getAttribute('aria-pressed'), 'true');
  await page.screenshot({ path: fileURLToPath(new URL('playground-materials.png', artifacts)) });

  await source.fill('TSVG1 old packet');
  await page.getByRole('alert').waitFor();
  assert.match(await page.getByRole('alert').textContent(), /Expected a TOKENSVG1 document/u);
  assert.equal(await save.isEnabled(), false);
  assert.equal(await page.getByRole('button', { name: 'Show SVG', exact: true }).isEnabled(), false);
  assert.equal(await page.locator('#status').textContent(), 'Last valid preview');

  const svg = '<svg width="64" height="64"><circle id="imported" class="r-14" cx="32" cy="32" r="15"/>' +
    '<text><tspan>One</tspan><tspan> two</tspan></text></svg>';
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open file' }).click();
  await (await chooser).setFiles({ name: 'imported.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
  await page.waitForFunction(() => document.querySelector('#filename').textContent === 'imported.tokensvg' &&
    !document.querySelector('#download').disabled);
  assert.equal(await source.inputValue(), pack(svg));
  await page.waitForFunction(() => document.querySelector('#image').naturalWidth === 64);
  assert.equal(await page.getByRole('alert').isVisible(), false);

  const originalPacket = await source.inputValue();
  const validPreview = await page.locator('#image').getAttribute('src');
  const swapPositions = new Set();
  for (let trial = 0; trial < 3; trial++) {
    await page.getByRole('button', { name: 'Test swap' }).click();
    await page.waitForFunction(() => /in a test copy\. .+/u.test(document.querySelector('#word-change').textContent));
    const change = await page.locator('#word-change').textContent();
    const positions = [...change.matchAll(/word (\d+) \(/gu)].map(match => Number(match[1]));
    assert.equal(positions.length, 2);
    for (const position of positions) {
      assert.ok(!swapPositions.has(position), 'Swaps should use fresh word positions.');
      swapPositions.add(position);
    }
  }
  assert.equal(await source.inputValue(), originalPacket);
  assert.equal(await page.locator('#image').getAttribute('src'), validPreview);
  assert.equal(await page.locator('#image').isVisible(), false);
  assert.equal(await page.getByRole('alert').isVisible(), false);
  assert.equal(await page.getByRole('button', { name: 'Export original SVG' }).isEnabled(), true);

  const removalPositions = new Set();
  for (let trial = 0; trial < 3; trial++) {
    await page.getByRole('button', { name: 'Test removal' }).click();
    await page.waitForFunction(() => document.querySelector('#word-change').textContent.includes('1 bit remains'));
    const change = await page.locator('#word-change').textContent();
    const position = Number(change.match(/Removed word (\d+) \(/u)?.[1]);
    assert.ok(Number.isInteger(position) && !removalPositions.has(position), 'Removals should use fresh word positions.');
    removalPositions.add(position);
  }
  assert.equal(await source.inputValue(), originalPacket);
  assert.equal(await page.locator('#image').getAttribute('src'), validPreview);
  assert.equal(await page.locator('#image').isVisible(), false);
  assert.equal(await page.getByRole('alert').isVisible(), false);
  await page.getByRole('button', { name: 'Show original' }).click();
  assert.equal(await page.locator('#image').isVisible(), true);
  assert.equal(await save.isEnabled(), true);

  const removed = originalPacket.split(' ');
  removed.splice(6, 1);
  await source.fill(removed.join(' '));
  await page.getByRole('alert').waitFor();
  assert.match(await page.getByRole('alert').textContent(), /1 bit remains/u);
  assert.equal(await save.isEnabled(), false);
  const restore = page.getByRole('button', { name: 'Restore packet' });
  await restore.click();
  await page.waitForFunction(() => !document.querySelector('#download').disabled);
  assert.equal(await source.inputValue(), originalPacket);
  assert.equal(await page.getByRole('alert').isVisible(), false);

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy' }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), pack(svg));

  const previewBeforeToggle = await page.locator('#image').getAttribute('src');
  await page.getByRole('button', { name: 'Show SVG', exact: true }).click();
  const svgCode = page.getByRole('textbox', { name: 'SVG code' });
  assert.equal(await svgCode.inputValue(), compile(originalPacket));
  assert.equal(await svgCode.isEditable(), false);
  assert.equal(await source.isVisible(), false);
  assert.equal(await page.getByRole('button', { name: 'Test swap' }).isVisible(), false);
  assert.equal(await page.locator('#filename').textContent(), 'imported.svg');
  assert.equal(await page.locator('#image').getAttribute('src'), previewBeforeToggle);
  await page.getByRole('button', { name: 'Copy' }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), compile(originalPacket));
  await page.getByRole('button', { name: 'Show packed words' }).click();
  assert.equal(await svgCode.isVisible(), false);
  assert.equal(await source.inputValue(), originalPacket);
  assert.equal(await page.getByRole('button', { name: 'Test swap' }).isVisible(), true);
  assert.equal(await page.locator('#filename').textContent(), 'imported.tokensvg');

  await page.getByRole('button', { name: 'Edit SVG', exact: true }).click();
  const draft = page.getByRole('textbox', { name: 'SVG source' });
  await draft.waitFor();
  assert.equal(await draft.isEditable(), true);
  assert.match(await draft.inputValue(), /\n  <circle/u);
  const apply = page.getByRole('button', { name: 'Apply & repack' });
  await draft.fill('<svg><circle></svg>');
  await apply.click();
  await page.getByRole('alert').waitFor();
  assert.equal(await draft.inputValue(), '<svg><circle></svg>');
  assert.equal(await save.isEnabled(), false);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('#download').disabled);
  assert.equal(await source.inputValue(), originalPacket);

  await page.getByRole('button', { name: 'Edit SVG', exact: true }).click();
  const amended = (await draft.inputValue()).replace('r="15"', 'r="21"');
  await draft.fill(amended);
  await apply.click();
  await page.waitForFunction(() => !document.querySelector('#download').disabled);
  const editedPacket = await source.inputValue();
  assert.equal(editedPacket, pack(amended));
  assert.notEqual(editedPacket, originalPacket);
  const editedSvg = await page.locator('#image').evaluate(async image => {
    await image.decode();
    return (await fetch(image.src)).text();
  });
  assert.equal(editedSvg, compile(editedPacket));
  assert.match(editedSvg, /r="21"/u);
  assert.match(editedSvg, /<tspan>One<\/tspan><tspan> two<\/tspan>/u);

  const bytes = Buffer.from(editedPacket);
  await page.reload();
  await page.locator('#file').setInputFiles({ name: 'restored.tokensvg', mimeType: 'text/plain', buffer: bytes });
  await page.waitForFunction(() => document.querySelector('#filename').textContent === 'restored.tokensvg' &&
    !document.querySelector('#download').disabled);
  const downloading = page.waitForEvent('download');
  await save.click();
  const download = await downloading;
  assert.equal(download.suggestedFilename(), 'restored.svg');
  assert.equal(await readFile(await download.path(), 'utf8'), editedSvg);
  await page.getByLabel('Preview backdrop').selectOption('light');
  assert.equal(await page.locator('#preview-stage').getAttribute('data-backdrop'), 'light');

  const bars = '<svg viewBox="0 0 160 60">' + Array.from({ length: 16 }, (_, i) =>
    `<rect x="${i * 10}" width="10" height="60" fill="${i % 2 ? '#ff4081' : '#00e5ff'}"/>`).join('') + '</svg>';
  await page.locator('#file').setInputFiles({ name: 'bars.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(bars) });
  await page.waitForFunction(() => document.querySelector('#filename').textContent === 'bars.tokensvg' &&
    !document.querySelector('#download').disabled);
  const barsPreview = await page.locator('#image').getAttribute('src');
  for (const id of ['swap-words', 'remove-word']) {
    await page.locator('#' + id).evaluate(button => {
      const random = Math.random;
      try {
        Math.random = () => .8;
        button.click();
      } finally { Math.random = random; }
    });
    const trialImage = page.locator('#trial-image');
    await trialImage.waitFor();
    assert.equal(await page.locator('#status').textContent(), 'Partial SVG recovered');
    assert.equal(await page.locator('#image').isVisible(), false);
    const partial = await trialImage.evaluate(async image => {
      await image.decode();
      return (await fetch(image.src)).text();
    });
    const recovered = partial.match(/<rect/g)?.length ?? 0;
    assert.ok(recovered > 0 && recovered < 16, 'The recovered image should contain only the bars before the edit.');
    assert.equal(await source.inputValue(), pack(bars));
    await page.getByRole('button', { name: 'Show original' }).click();
    assert.equal(await page.locator('#image').getAttribute('src'), barsPreview);
    assert.equal(await page.locator('#image').isVisible(), true);
    assert.equal(await trialImage.isVisible(), false);
  }
  await page.getByRole('button', { name: 'Test removal' }).evaluate(button => {
    const random = Math.random;
    try {
      Math.random = () => 0;
      button.click();
    } finally { Math.random = random; }
  });
  await page.getByText('No image decoded', { exact: true }).first().waitFor();
  assert.equal(await page.locator('#image').isVisible(), false);
  assert.equal(await page.locator('#trial-image').isVisible(), false);
  await page.getByRole('button', { name: 'Show original' }).click();

  const comparisons = [];
  for (const { title, packet } of await galleryFixtures()) {
    comparisons.push([title, compile(packet, { strict: true, motion: 'static' }), compile(pack(rawBaseline(packet)))]);
  }
  const simple = (classes, x = 20) => compileXml(`<svg class="canvas-360x160">
    <rect class="x-${x} y-45 w-88 h-65 ${classes}"/></svg>`);
  const probes = [
    ['Seeded grain', simple('fill-slate texture-grain seed-13'), simple('fill-slate texture-grain seed-5')],
    ['Clip and mask', simple('fill-slate'), simple('fill-slate clip-diamond mask-fade-b')],
    ['Shadow and lighting', simple('material-gold light-top'), simple('material-gold light-left shadow-lift')],
    ['Pattern paint', simple('fill-none', 240), simple('pattern-grid', 240)],
    ['Pattern overlay', simple('fill-slate', 240), simple('fill-slate pattern-grid', 240)],
  ];
  const pixelEvidence = await page.evaluate(async cases => {
    async function pixels(svg) {
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      try {
        const svgImage = new Image();
        svgImage.src = url;
        await svgImage.decode();
        const canvas = new OffscreenCanvas(svgImage.naturalWidth, svgImage.naturalHeight);
        const context = canvas.getContext('2d');
        context.drawImage(svgImage, 0, 0);
        return context.getImageData(0, 0, canvas.width, canvas.height).data;
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    const results = [];
    for (const [title, a, b] of cases) {
      const [first, second] = await Promise.all([pixels(a), pixels(b)]);
      let changed = 0;
      for (let i = 0; i < first.length; i += 4) {
        if (first[i] !== second[i] || first[i + 1] !== second[i + 1] ||
            first[i + 2] !== second[i + 2] || first[i + 3] !== second[i + 3]) changed++;
      }
      results.push({ title, changed, sameDimensions: first.length === second.length });
    }
    return results;
  }, [...comparisons, ...probes]);
  for (const evidence of pixelEvidence) {
    assert.ok(evidence.sameDimensions, evidence.title);
    if (comparisons.some(([title]) => title === evidence.title)) {
      assert.equal(evidence.changed, 0, `Benchmark pixels differ for ${evidence.title}`);
    } else assert.ok(evidence.changed > 10, `No visible effect for ${evidence.title}`);
    console.log(`${evidence.title}: ${evidence.changed} pixels differ`);
  }

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const mobileFailedRequests = await trackFailedRequests(mobile);
  mobile.on('pageerror', error => failures.push(error.message));
  await mobile.goto(page.url());
  await mobile.waitForFunction(() => !document.querySelector('#download').disabled);
  await mobile.getByRole('button', { name: 'Show Spectral valley in live preview' }).press('Enter');
  await mobile.waitForFunction(() => document.querySelector('#filename').textContent === 'spectral.tokensvg' &&
    !document.querySelector('#download').disabled);
  await mobile.locator('#image').evaluate(image => image.decode());
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 390);
  await checkPreviewInView(mobile);
  await checkWrapping(mobile.getByRole('textbox', { name: 'Packed words' }));
  await mobile.screenshot({ path: fileURLToPath(new URL('playground-mobile.png', artifacts)), fullPage: true });
  await mobile.close();
  assert.deepEqual([...failures, ...failedRequests(), ...mobileFailedRequests()], []);
  console.log(`Playground and pixel checks passed in Chromium ${browser.version()}.`);
} finally {
  await browser?.close();
  await server.close();
}
