import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { compile as renderPacket } from 'tokenized-svg';
import { compileXml as compile } from '../packages/tokenized-svg/dist/compiler.js';
import { visualUtilities } from '../packages/tokenized-svg/dist/manifest.js';
import { packUtilityScene } from '../packages/tokenized-svg/dist/packed.js';

const cli = fileURLToPath(new URL('../packages/tokenized-svg/cli/tokenized-svg.mjs', import.meta.url));
const run = (args, input = '') => spawnSync(process.execPath, [cli, ...args], {
  input, encoding: 'utf8', windowsHide: true,
});
const compileShapes = children => compile(`<svg class="canvas-160x120">${children}</svg>`, { strict: true });

test('expands geometry, conflicts, and arbitrary values on native shapes', () => {
  const svg = compileShapes(`
    <circle id="hero" class="x-4 center cx-[55.5] r-12 r-14 fill-[#345] opacity-[.75]"/>
    <rect id="tile" class="center size-30 w-[50%] y--8 rounded-4 stroke-white stroke-width-2"/>
    <path d="M0 0h8v8z" transform="translate(2 3)" class="rotate-12 translate-[5, -8] rotate-[20,4,4]"/>
  `);
  assert.match(svg, /viewBox="0 0 160 120"/u);
  assert.match(svg, /<circle[^>]*id="hero"[^>]*>/u);
  assert.match(svg, /cx="55\.5"/u);
  assert.match(svg, /cy="60"/u);
  assert.match(svg, /r="14"/u);
  assert.match(svg, /opacity="0\.75"/u);
  assert.match(svg, /x="40" y="-8"/u);
  assert.match(svg, /transform="translate\(2 3\) translate\(5 -8\) rotate\(20 4 4\)"/u);
  assert.doesNotMatch(svg, /class=/u);
});

test('centers relative to nested viewBoxes, independent of render dimensions', () => {
  const svg = compileShapes('<svg class="w-90 h-60 center" viewBox="-20 10 100 50"><ellipse class="center rx-6 ry-3"/></svg>');
  assert.match(svg, /<svg(?=[^>]* x="35")(?=[^>]* y="30")(?=[^>]* width="90")(?=[^>]* height="60")[^>]* viewBox="-20 10 100 50"/u);
  assert.match(svg, /cx="30" cy="35"/u);
});

test('preserves editable IDs, native SVG hierarchy, safe inline styles and text spacing', () => {
  const source = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xl="http://www.w3.org/1999/xlink">
    <title id="title">Native &amp; utility</title>
    <defs><symbol id="icon"><path d="M0 0h5v5z"/></symbol></defs>
    <g id="layer" data-name="Product"><use xl:href="#icon" class="external-style fill-red"/>
    <text id="caption" style="fill:blue" xml:space="preserve">left <tspan> </tspan> right</text></g></svg>`;
  const svg = compile(source);
  assert.match(svg, /<g id="layer" data-name="Product"><use[^>]+\/>/u);
  assert.match(svg, /xmlns:xlink="http:\/\/www.w3.org\/1999\/xlink"/u);
  assert.match(svg, /xlink:href="#icon"/u);
  assert.match(svg, /class="external-style"/u);
  assert.match(svg, /left <tspan> <\/tspan> right/u);
  assert.match(svg, /style="fill:blue"/u);
  assert.match(svg, /<title id="title">Native &amp; utility<\/title>/u);
});

test('deduplicates equivalent definitions and leaves unrelated IDs stable across edits', () => {
  const sphere = 'class="x-50 y-50 r-20 material-wood light-top shadow-soft"';
  const source = `<svg class="canvas-160"><g id="scene"><circle id="first" ${sphere}/><circle id="second" ${sphere}/></g></svg>`;
  const svg = compile(source);
  assert.equal(compile(source), svg);
  assert.equal(svg.match(/<linearGradient\b/gu)?.length, 1);
  assert.equal(svg.match(/<filter\b/gu)?.length, 1);
  const first = svg.match(/<circle id="first"[^>]*\/>/u)?.[0];
  assert.ok(first);
  const edited = compile(source.replace('id="second" class="x-50', 'id="second" class="x-110'));
  assert.ok(edited.includes(first));
  const generated = svg.match(/<linearGradient id="([^"]+)"/u)[1];
  const collision = compile(source.replace('id="scene"', `id="${generated}"`));
  assert.ok(collision.includes(`<g id="${generated}">`));
  assert.ok(collision.includes(`url(#${generated}-2)`));
  assert.match(compile(source, { idPrefix: 'layer-4' }), /url\(#layer-4-[a-z\d]+\)/u);
});

test('composes bounded SVG filter graphs and independent clip and mask definitions', () => {
  const svg = compileShapes(`<rect id="plate" class="size-100 material-wood texture-stone seed-16
    pattern-weave highlight-gloss shadow-inset glow-[#aac6ee] warp-3 saturate-70 blur-2
    mask-fade-b clip-round blend-screen"/>`);
  assert.equal(svg.match(/<filter\b/gu)?.length, 2);
  assert.match(svg, /seed="16"/u);
  assert.match(svg, /<feTile/u);
  assert.match(svg, /<feSpecularLighting/u);
  assert.match(svg, /<feDistantLight azimuth="225"/u);
  assert.match(svg, /<feDisplacementMap in="glossy"/u);
  assert.match(svg, /<feGaussianBlur in="colorized"/u);
  assert.match(svg, /<feDropShadow[^>]* in="sunk"/u);
  assert.match(svg, /<mask /u);
  assert.match(svg, /<clipPath /u);
  assert.match(svg, /style="mix-blend-mode:screen"/u);
  const simple = compileShapes('<rect class="size-100 material-wood fill-blue pattern-grid"/>');
  assert.doesNotMatch(simple, /<feTurbulence/u);
  const nativeFilter = compileShapes('<defs><filter id="f"/></defs><rect class="size-100 blur-5 filter-[f]"/>');
  assert.equal(nativeFilter.match(/<filter\b/gu)?.length, 1);
  assert.match(nativeFilter, /filter="url\(#f\)"/u);
});

test('every advertised visual utility is accepted', () => {
  for (const { utilities } of visualUtilities) {
    for (const utility of utilities) {
      assert.doesNotThrow(() => compileShapes(`<rect class="size-100 ${utility}"/>`), utility);
    }
  }
});

test('supports plugin rules and presets with deterministic precedence and canonical definitions', () => {
  function ring(tone) {
    return {
      slot: 'custom.ring',
      apply({ set, define }) {
        const definition = tone === 'white'
          ? '<linearGradient x1="0%" y1="0%"><stop offset="0" stop-color="#fff"/></linearGradient>'
          : '<linearGradient y1="0%" x1="0%"><stop stop-color="#fff" offset="0"/></linearGradient>';
        set('stroke', `url(#${define(definition)})`);
      },
    };
  }
  const svg = compile('<svg class="canvas-64"><rect class="signature"/><rect class="size-20 ring-black"/></svg>', {
    presets: [{ shortcuts: { signature: 'ring-black' } }],
    shortcuts: { signature: 'size-20 ring-white' },
    rules: [{ match: /^ring-(white|black)$/gu, resolve: (_token, [tone]) => ring(tone) }],
    strict: true,
  });
  assert.equal(svg.match(/<linearGradient\b/gu)?.length, 1);
  assert.equal(svg.match(/stroke="url\(#/gu)?.length, 2);
  assert.throws(() => compile('<svg class="a"/>', { shortcuts: { a: 'b', b: 'a' } }), /Cyclic shortcut/u);
  assert.throws(() => compile('<svg class="a"/>', {
    rules: [{ match: 'a', resolve: () => ({ slot: 'safe', apply: ({ define }) => define('<filter><script/></filter>') }) }],
  }), /Unsupported SVG element/u);
});

test('rejects malformed or unsupported SVG and provides errors for invalid utilities', () => {
  const cases = [
    ['<svg><rect></svg>', /unexpected close tag/iu],
    ['<rect/>', /Expected an <svg>/u],
    ['<svg/><svg/>', /one root/iu],
    ['<svg><g id="x"/><rect id="x"/></svg>', /Duplicate SVG ID/u],
    ['<svg xmlns="urn:elsewhere"/>', /Unsupported SVG element/u],
    ['<svg><rect class="center"/></svg>', /center requires a canvas/u],
    ['<svg><circle class="r--5"/></svg>', /r expects a number/u],
    ['<svg><circle class="fill-unknown"/></svg>', /Invalid color/u],
    ['<svg><circle class="seed-2.5"/></svg>', /seed expects an integer/u],
    ['<svg><circle class="material-nope"/></svg>', /material expects/u],
    ['<svg><circle class="unknown"/></svg>', /Unknown utility/u],
  ];
  for (const [source, error] of cases) assert.throws(() => compile(source, { strict: true }), error);
});

test('checks active elements, external references, CSS and XML declarations before emitting output', () => {
  for (const fragment of [
    '<script/>', '<foreignObject/>', '<style/>', '<animate/>', '<rect onclick="alert(1)"/>',
    '<use href="https://invalid.example/a.svg#part"/>', '<rect fill="url(https://invalid.example/a)"/>',
    '<rect style="fill:u&#92;72l(https://invalid.example/a)"/>', '<image href="data:image/svg+xml;base64,YQ=="/>',
    '<rect filter="url(&quot;https://invalid.example&quot;)"/>', '<?example hi?>',
  ]) {
    assert.throws(() => compile(`<svg>${fragment}</svg>`), /Unsupported|Only local/iu);
  }
  assert.throws(() => compile('<!DOCTYPE svg [<!ENTITY x "test">]><svg>&x;</svg>'), /DOCTYPE/u);
  assert.match(compile('<svg><rect filter="url( &quot;#safe&quot; )"/></svg>'), /#safe/u);
});

test('CLI compiles stdin, output files, config and error exit status', () => {
  const source = '<svg class="canvas-32"><circle class="center r-8 material-gold"/></svg>';
  const packet = packUtilityScene(source);
  assert.equal(run(['--strict'], packet).stdout.trim(), renderPacket(packet));
  const invalid = run(['--strict'], packUtilityScene('<svg class="nope"/>'));
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /Unknown utility "nope"/u);
  assert.equal(invalid.stdout, '');
  const folder = mkdtempSync(join(tmpdir(), 'tokenized-svg-'));
  try {
    const config = join(folder, 'my config.mjs');
    const output = join(folder, 'result.svg');
    writeFileSync(config, 'export default { idPrefix: "brand" };');
    assert.equal(run(['-', '-c', config, '-o', output, '--no-optimize'], packet).status, 0);
    assert.equal(readFileSync(output, 'utf8').trim(), compile(source, { idPrefix: 'brand', optimize: false }));
    assert.equal(run(['-', '-c', config, '-o', output, '--strict'], packUtilityScene('<svg class="invalid"/>')).status, 1);
    assert.match(readFileSync(output, 'utf8'), /url\(#brand-/u);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
