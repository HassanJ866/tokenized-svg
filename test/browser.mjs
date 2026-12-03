import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { compile } from 'tailwind-svg';
import { fixtures, rawBaseline } from '../scripts/benchmark.mjs';

const server = await preview({
  root: fileURLToPath(new URL('../', import.meta.url)),
  base: '/tailwind-svg/',
  build: { outDir: 'dist/site' },
  configFile: false,
  preview: { host: '127.0.0.1', port: 0 },
});
let browser;
try {
  const executablePath = process.argv[2];
  browser = await chromium.launch({ executablePath });
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('console', message => { if (message.type() === 'error') failures.push(message.text()); });
  page.on('requestfailed', request => failures.push(`${request.url()} ${request.failure().errorText}`));
  page.on('response', response => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
  await page.goto(`${origin}/tailwind-svg/`);
  const source = page.getByRole('textbox', { name: 'SVG utility source' });
  const save = page.getByRole('button', { name: 'Export SVG' });
  await page.waitForFunction(() => document.querySelector('#image').naturalWidth === 720);
  assert.equal(await save.isEnabled(), true);
  assert.equal(await page.getByLabel('SVG motion').inputValue(), 'static');
  assert.match(await page.locator('#status').textContent(), /shared definitions/u);
  assert.equal(await page.locator('#filename').textContent(), 'deep-signal.tsvg');
  const artifacts = new URL('../test-results/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  await page.screenshot({ path: fileURLToPath(new URL('playground-desktop.png', artifacts)), fullPage: true });

  for (const [id, title] of [['deep-signal', 'Deep signal'], ['prism', 'Prism No. 7'], ['koi', 'Ink and ember']]) {
    const example = page.getByRole('button', { name: new RegExp(title, 'u') });
    await example.click();
    await page.waitForFunction(title => document.querySelector('#output').value.includes(title), title);
    await page.locator('#image').evaluate(image => image.decode());
    assert.equal(await example.getAttribute('aria-pressed'), 'true');
    assert.equal(await example.locator('img').evaluate(image => image.naturalWidth), 720);
    const exporting = page.waitForEvent('download');
    await save.click();
    const exported = await exporting;
    assert.equal(exported.suggestedFilename(), `${id}.svg`);
    const standalone = await readFile(new URL(`../examples/${id}.svg`, import.meta.url), 'utf8');
    assert.equal(await readFile(await exported.path(), 'utf8'), standalone.trimEnd());
  }

  await page.getByRole('button', { name: /Deep signal/u }).click();
  await page.getByLabel('SVG motion').selectOption('enabled');
  await page.waitForFunction(() => document.querySelector('#output').value.includes('@keyframes'));
  await page.getByRole('tab', { name: 'SVG', exact: true }).click();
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
  await page.waitForFunction(() => document.querySelector('#output').value.includes('Material studies'));
  await page.waitForFunction(() => document.querySelector('#image').complete);
  assert.equal(await material.getAttribute('aria-pressed'), 'true');
  await page.screenshot({ path: fileURLToPath(new URL('playground-materials.png', artifacts)) });
  await page.getByRole('tab', { name: 'SVG', exact: true }).click();
  const output = page.getByRole('textbox', { name: 'Compiled SVG output' });
  const formatted = await output.inputValue();
  assert.match(formatted, /\n {2}<defs>\n {4}</u);
  assert.equal(compile(formatted), compile(await readFile(new URL('../examples/materials.tsvg', import.meta.url), 'utf8')));
  const outputPanel = page.getByRole('tabpanel', { name: 'SVG', exact: true });
  assert.equal((await outputPanel.locator('.gutter').textContent()).split('\n').length, formatted.split('\n').length);
  assert.ok(await outputPanel.locator('pre .syntax-tag').count() > 0);
  await output.evaluate(field => { field.scrollTop = 140; });
  await page.waitForFunction(() => {
    const panel = document.querySelector('#output-panel');
    const field = panel.querySelector('textarea');
    return field.scrollTop > 0 && panel.querySelector('pre').scrollTop === field.scrollTop &&
      panel.querySelector('.gutter').scrollTop === field.scrollTop;
  });
  await output.evaluate(field => { field.scrollTop = 0; });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy' }).click();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(clipboard.replace(/\r\n/gu, '\n'), formatted);
  await page.screenshot({ path: fileURLToPath(new URL('playground-compiled.png', artifacts)) });
  await page.getByRole('tab', { name: 'SVG', exact: true }).press('ArrowLeft');
  assert.equal(await page.getByRole('tab', { name: 'TSVG', exact: true }).getAttribute('aria-selected'), 'true');

  await source.fill('<svg class="canvas-64"><rect></svg>');
  await page.getByRole('alert').waitFor();
  assert.match(await page.getByRole('alert').textContent(), /unexpected close tag/iu);
  assert.equal(await save.isEnabled(), false);
  assert.equal(await page.locator('#status').textContent(), 'Last valid preview');

  const edited = '<svg class="canvas-64"><circle id="edited" class="center r-16 material-gold shadow-soft"/>' +
    '<text><tspan>One</tspan><tspan> two</tspan></text></svg>';
  await source.fill(edited);
  await page.waitForFunction(() => !document.querySelector('#download').disabled);
  assert.equal(await page.getByRole('alert').isVisible(), false);
  await page.waitForFunction(() => document.querySelector('#image').naturalWidth === 64);
  await page.getByRole('tab', { name: 'SVG', exact: true }).click();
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
  for (const { title, source } of await fixtures()) {
    comparisons.push([title, compile(source, { strict: true, motion: 'static' }), rawBaseline(source)]);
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
    return Promise.all(cases.map(async ([title, a, b]) => {
      const [first, second] = await Promise.all([pixels(a), pixels(b)]);
      let changed = 0;
      for (let i = 0; i < first.length; i += 4) {
        if (first[i] !== second[i] || first[i + 1] !== second[i + 1] ||
            first[i + 2] !== second[i + 2] || first[i + 3] !== second[i + 3]) changed++;
      }
      return { title, changed, sameDimensions: first.length === second.length };
    }));
  }, [...comparisons, ...probes]);
  for (const evidence of pixelEvidence) {
    assert.ok(evidence.sameDimensions, evidence.title);
    if (comparisons.some(([title]) => title === evidence.title)) {
      assert.equal(evidence.changed, 0, `Benchmark pixels differ for ${evidence.title}`);
    } else assert.ok(evidence.changed > 10, `No visible effect for ${evidence.title}`);
    console.log(`${evidence.title}: ${evidence.changed} pixels differ`);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: /Spectral valley/u }).click();
  await page.waitForFunction(() => document.querySelector('#output').value.includes('Spectral valley'));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.screenshot({ path: fileURLToPath(new URL('playground-mobile.png', artifacts)), fullPage: true });
  assert.deepEqual(failures, []);
  console.log(`Playground and pixel checks passed in Chromium ${browser.version()}.`);
} finally {
  await browser?.close();
  await server.close();
}
