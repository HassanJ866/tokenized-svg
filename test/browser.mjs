import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { compile } from 'tailwind-svg';
import { exampleCatalog } from '../examples/catalog.mjs';
import { compactSource, fixtures, galleryFixtures, rawBaseline } from '../scripts/benchmark.mjs';
import { trackFailedRequests } from './browser-requests.mjs';

const server = await preview({
  root: fileURLToPath(new URL('../', import.meta.url)),
  base: '/tailwind-svg/',
  build: { outDir: 'dist/site' },
  configFile: false,
  preview: { host: '127.0.0.1', port: 0 },
});
let browser;

async function checkPageStylesBeforeAppScripts(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.addInitScript(() => localStorage.setItem('tailwind-svg-theme', 'dark'));
    await page.route(/\/assets\/[^/]+\.js$/u, route => route.abort());
    await page.goto(`${origin}/tailwind-svg/`);
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.equal(await page.getByRole('navigation', { name: 'Main navigation' }).isVisible(), false);
    await page.getByRole('link', { name: 'Open playground', exact: true }).first().click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.equal(await page.locator('.workspace').evaluate(element => getComputedStyle(element).display), 'grid');
    assert.equal(await page.locator('#output-panel').isVisible(), false);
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
  const layout = await field.evaluate(node => {
    const mirror = node.closest('.editor-area').querySelector('pre');
    const lineHeight = Number.parseFloat(getComputedStyle(mirror).lineHeight);
    const rows = [...mirror.querySelectorAll('.code-line')];
    node.scrollLeft = 1_000;
    return {
      wraps: rows.some(row => row.getBoundingClientRect().height > lineHeight + 1),
      logicalLines: node.value.split('\n').length,
      numberedLines: rows.length,
      horizontalOverflow: node.scrollWidth - node.clientWidth,
      horizontalScroll: node.scrollLeft,
      mirrorOverflow: mirror.scrollWidth - mirror.clientWidth,
      heightDifference: mirror.scrollHeight - node.scrollHeight,
    };
  });
  assert.equal(layout.wraps, true);
  assert.equal(layout.numberedLines, layout.logicalLines);
  assert.equal(layout.horizontalOverflow, 0);
  assert.equal(layout.horizontalScroll, 0);
  assert.equal(layout.mirrorOverflow, 0);
  assert.equal(layout.heightDifference, 0);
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
  await page.goto(`${origin}/tailwind-svg/`);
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
  assert.equal(await page.locator('.proof-number').textContent(), `${summary.packedSavingsPercent.toFixed(1)}%`);
  const tropic = tokenUsage.counts['tropic-press'];
  const tropicDecrease = (100 * (tropic.nativeTokens - tropic.packedTokens) / tropic.nativeTokens).toFixed(1);
  assert.equal(await landingGallery.locator('[data-example="tropic-press"] .gallery-token-stat').textContent(), `${tropicDecrease}% fewer tokens`);
  await checkStyleFilters(page, landingGallery);
  await page.getByRole('button', { name: 'Happy Art Tropical', exact: true }).click();
  await landingGallery.getByRole('link', { name: /Tropic Press/u }).click();
  assert.equal(new URL(page.url()).searchParams.get('example'), 'tropic-press');
  await page.waitForFunction(() => document.querySelector('#source').value.includes('Tropic Press') &&
    !document.querySelector('#download').disabled);
  const exampleGallery = page.locator('#example-list');
  assert.equal(await exampleGallery.getByRole('button', { name: /Tropic Press/u }).getAttribute('aria-pressed'), 'true');
  const editable = page.getByRole('textbox', { name: 'SVG utility source' });
  const sourceTab = page.getByRole('tab', { name: 'TSVG', exact: true });
  const svgTab = page.getByRole('tab', { name: 'SVG', exact: true });
  assert.equal(await page.locator('#output-panel pre').textContent(), '');
  assert.equal(await page.locator('#output').inputValue(), '');
  await svgTab.click();
  const beforePacking = await page.locator('#output').inputValue();
  assert.match(beforePacking, /Tropic Press/u);
  await sourceTab.click();
  await page.getByRole('button', { name: 'Pack', exact: true }).click();
  await page.waitForFunction(() => document.getElementById('source').value.startsWith('TSVG1 ') &&
    !document.getElementById('download').disabled);
  assert.equal(await page.locator('#filename').textContent(), 'tropic-press.packed.tsvg');
  await svgTab.click();
  assert.equal(await page.locator('#output').inputValue(), beforePacking);
  await sourceTab.click();
  await page.getByRole('button', { name: 'Unpack', exact: true }).click();
  await page.waitForFunction(() => document.getElementById('source').value.startsWith('<svg') &&
    !document.getElementById('download').disabled);
  assert.equal(await page.locator('#filename').textContent(), 'tropic-press.tsvg');
  assert.match(await editable.inputValue(), /id="print"/u);
  await svgTab.click();
  assert.equal(await page.locator('#output').inputValue(), beforePacking);
  await page.getByLabel('SVG motion').selectOption('enabled');
  await page.waitForFunction(() => !document.querySelector('#download').disabled &&
    document.querySelector('#output').value.includes('@keyframes'));
  const animating = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export SVG' }).click();
  const animation = await animating;
  assert.equal(animation.suggestedFilename(), 'tropic-press.svg');
  assert.equal(await readFile(await animation.path(), 'utf8'), compile(await page.locator('#source').inputValue()));
  await checkStyleFilters(page, exampleGallery);
  assert.deepEqual(await exampleGallery.locator('.gallery-token-stat').allTextContents(), tokenLabels);
  assert.equal(await exampleGallery.getByText('Show', { exact: true }).count(), exampleCatalog.length);
  await page.locator('#image').evaluate(image => image.decode());
  await page.goto(`${origin}/tailwind-svg/`);
  await page.getByRole('link', { name: 'Open playground', exact: true }).first().click();
  assert.equal(new URL(page.url()).pathname, '/tailwind-svg/playground/');
  const source = page.getByRole('textbox', { name: 'SVG utility source' });
  const save = page.getByRole('button', { name: 'Export SVG' });
  await page.waitForFunction(() => document.querySelector('#image').naturalWidth === 720);
  assert.equal(await save.isEnabled(), true);
  assert.equal(await page.getByLabel('SVG motion').inputValue(), 'static');
  assert.match(await page.locator('#status').textContent(), /shared definitions/u);
  assert.equal(await page.locator('#filename').textContent(), 'deep-signal.tsvg');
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
    await page.waitForFunction(id => document.querySelector('#filename').textContent === `${id}.tsvg` &&
      !document.querySelector('#download').disabled, id);
    await page.locator('#image').evaluate(image => image.decode());
    assert.equal(await example.getAttribute('aria-pressed'), 'true');
    await checkPreviewInView(page);
    const exporting = page.waitForEvent('download');
    await save.click();
    const exported = await exporting;
    assert.equal(exported.suggestedFilename(), `${id}.svg`);
    const standalone = await readFile(new URL(`../examples/${id}.svg`, import.meta.url), 'utf8');
    assert.equal(await readFile(await exported.path(), 'utf8'), standalone.trimEnd());
  }

  await page.getByRole('button', { name: /Deep signal/u }).click();
  await page.getByLabel('SVG motion').selectOption('enabled');
  await svgTab.click();
  await page.waitForFunction(() => document.querySelector('#output').value.includes('@keyframes'));
  assert.match(await page.getByRole('textbox', { name: 'Compiled SVG output' }).inputValue(), /animation-composition:add/u);
  await page.getByLabel('SVG motion').selectOption('static');
  await page.waitForFunction(() => !document.querySelector('#download').disabled &&
    !document.querySelector('#output').value.includes('@keyframes'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => document.querySelector('#motion').value === 'enabled' &&
    document.querySelector('#output').value.includes('@keyframes'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.querySelector('#motion').value === 'static' &&
    !document.querySelector('#output').value.includes('@keyframes'));

  const material = page.getByRole('button', { name: /Material studies/u });
  await material.click();
  await page.waitForFunction(() => document.querySelector('#filename').textContent === 'materials.tsvg' &&
    !document.querySelector('#download').disabled);
  await page.waitForFunction(() => document.querySelector('#image').complete);
  assert.equal(await material.getAttribute('aria-pressed'), 'true');
  await page.screenshot({ path: fileURLToPath(new URL('playground-materials.png', artifacts)) });
  await svgTab.click();
  const output = page.getByRole('textbox', { name: 'Compiled SVG output' });
  const formatted = await output.inputValue();
  assert.match(formatted, /\n {2}<defs>\n {4}</u);
  const stillMaterials = await readFile(new URL('../examples/materials.svg', import.meta.url), 'utf8');
  assert.equal(compile(formatted), stillMaterials.trimEnd());
  const outputPanel = page.getByRole('tabpanel', { name: 'SVG', exact: true });
  await checkWrapping(output);
  assert.ok(await outputPanel.locator('pre .syntax-tag').count() > 0);
  await output.evaluate(field => { field.scrollTop = 140; });
  await page.waitForFunction(() => {
    const panel = document.querySelector('#output-panel');
    const field = panel.querySelector('textarea');
    return field.scrollTop > 0 && panel.querySelector('pre').scrollTop === field.scrollTop;
  });
  await output.evaluate(field => { field.scrollTop = 0; });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy' }).click();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(clipboard.replace(/\r\n/gu, '\n'), formatted);
  await page.screenshot({ path: fileURLToPath(new URL('playground-compiled.png', artifacts)) });
  await svgTab.press('ArrowLeft');
  assert.equal(await sourceTab.getAttribute('aria-selected'), 'true');

  const large = '<svg class="canvas-64">\n' + '<circle class="center r-16"/>\n'.repeat(600) + '</svg>';
  await source.fill(large);
  await page.locator('textarea#source[data-plain]').waitFor();
  await page.waitForFunction(() => !document.querySelector('#download').disabled);
  await svgTab.click();
  assert.match(await output.inputValue(), /<circle cx="32" cy="32" r="16"\/>/u);
  assert.equal(await output.getAttribute('data-plain'), '');
  await sourceTab.click();

  await source.fill('<svg class="canvas-64"><rect></svg>');
  await page.getByRole('alert').waitFor();
  assert.match(await page.getByRole('alert').textContent(), /unexpected close tag/iu);
  assert.equal(await save.isEnabled(), false);
  assert.equal(await page.locator('#status').textContent(), 'Last valid preview');

  const edited = '<svg class="canvas-64"><circle id="edited" class="center r-16 material-gold shadow-soft"/>' +
    '<text><tspan>One</tspan><tspan> two</tspan></text></svg>';
  await source.fill(edited);
  await page.waitForFunction(() => !document.querySelector('#download').disabled);
  assert.equal(await source.getAttribute('data-plain'), null);
  assert.equal(await page.getByRole('alert').isVisible(), false);
  await page.waitForFunction(() => document.querySelector('#image').naturalWidth === 64);
  await svgTab.click();
  assert.match(await output.inputValue(), /<text><tspan>One<\/tspan><tspan> two<\/tspan><\/text>/u);
  const downloading = page.waitForEvent('download');
  await save.click();
  const download = await downloading;
  assert.equal(download.suggestedFilename(), 'materials.svg');
  assert.equal(await readFile(await download.path(), 'utf8'), compile(edited));
  await page.getByLabel('Preview backdrop').selectOption('light');
  assert.equal(await page.locator('#preview-stage').getAttribute('data-backdrop'), 'light');

  await page.getByRole('button', { name: 'Utility reference' }).click();
  await page.getByRole('dialog').waitFor();
  assert.equal(await page.getByRole('dialog').getByText('material-gold', { exact: true }).count(), 1);
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').isVisible(), false);

  const comparisons = [];
  const controls = (await fixtures()).filter(({ id }) => !id);
  for (const { title, source } of [...await galleryFixtures(), ...controls]) {
    comparisons.push([title, compile(source, { strict: true, motion: 'static' }), rawBaseline(compactSource(source))]);
  }
  const simple = (classes, x = 20) => compile(`<svg class="canvas-360x160">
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

  await page.setViewportSize({ width: 390, height: 844 });
  await exampleGallery.getByRole('button', { name: 'Show Spectral valley in live preview' }).press('Enter');
  await page.waitForFunction(() => document.querySelector('#filename').textContent === 'spectral.tsvg' &&
    !document.querySelector('#download').disabled);
  await page.locator('#image').evaluate(image => image.decode());
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await checkPreviewInView(page);
  await checkWrapping(source);
  await page.screenshot({ path: fileURLToPath(new URL('playground-mobile.png', artifacts)), fullPage: true });
  await svgTab.click();
  await checkWrapping(output);
  assert.deepEqual([...failures, ...failedRequests()], []);
  console.log(`Playground and pixel checks passed in Chromium ${browser.version()}.`);
} finally {
  await browser?.close();
  await server.close();
}
