import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { compile, compileDetailed, CompileError, isPacked, pack, unpack } from 'tailwind-svg';
import { utilityManifest } from 'tailwind-svg/manifest';
import { fixtures, galleryFixtures, measureGallery } from '../scripts/benchmark.mjs';

const cli = fileURLToPath(new URL('../packages/tailwind-svg/cli/tailwind-svg.mjs', import.meta.url));

function failure(source, code) {
  const result = compileDetailed(source, { strict: true });
  assert.equal(result.ok, false, 'Expected a compilation error.');
  assert.equal(result.diagnostics[0].code, code, result.diagnostics[0].message);
  return result.diagnostics[0];
}

test('compact geometry and aliases resolve through the same slots as class utilities', () => {
  const compact = '<svg class="canvas-220x180"><g id="scene"><circle id="coin" class="x-2 r-5" u="dot-110,90,56 gold tl soft"/>' +
    '<rect class="x-20 y-30" u="box-10,15,80,40,4 w-90"/><rect u="wh-44,32 at--5,9 g-[#abc,#345]"/></g></svg>';
  const long = '<svg class="canvas-220x180"><g id="scene"><circle id="coin" class="x-110 y-90 r-56 material-gold light-top-left shadow-soft"/>' +
    '<rect class="x-10 y-15 w-90 h-40 rounded-4"/><rect class="w-44 h-32 x--5 y-9 gradient-[#abc,#345]"/></g></svg>';
  assert.equal(compile(compact, { strict: true }), compile(long, { strict: true }));
  assert.match(compile('<svg><circle class="soft"/></svg>'), /class="soft"/u);
  assert.throws(() => compile('<svg><circle u="missing"/></svg>'), /Unknown utility/u);
  assert.throws(() => compile('<svg><rect u="dot-1,2,3"/></svg>'), /unsupported/u);
});

test('benchmark scenes compile deterministically into standalone SVG', async () => {
  for (const { title, source } of await fixtures()) {
    const options = { strict: true, motion: 'static' };
    const svg = compile(source, options);
    assert.match(svg, /<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/u, title);
    assert.doesNotMatch(svg, /\bu="|@keyframes/u, title);
    assert.equal(compile(source, options), svg, title);
  }
});

test('packed TSVG preserves gallery motion and still SVGs and halves the token count on both encodings', async () => {
  const options = { strict: true, motion: 'static' };
  for (const { id, source } of await galleryFixtures()) {
    const expected = readFileSync(new URL(`../examples/${id}.svg`, import.meta.url), 'utf8').trimEnd();
    const packet = pack(source);
    assert.equal(compile(packet, options), expected, id);
    const animated = compile(source, { strict: true });
    assert.match(animated, /@keyframes /u, id);
    assert.equal(compile(packet, { strict: true }), animated, id);
  }
  for (const tokenizer of ['cl100k_base', 'o200k_base']) {
    const { counts } = await measureGallery(tokenizer);
    for (const [id, { packedTokens, nativeTokens }] of Object.entries(counts)) {
      assert.ok(packedTokens * 2 <= nativeTokens, `${id} on ${tokenizer} uses ${packedTokens} / ${nativeTokens} tokens`);
    }
  }
});

test('pack and unpack preserve mixed text, namespaces and utilities with bounded diagnostics', () => {
  const source = `<svg xmlns:xlink="http://www.w3.org/1999/xlink" class="canvas-80">\n` +
    '<g id="coin"><circle u="dot-30,30,10 gold a-float"/></g><use xlink:href="#coin"/>' +
    '<text xml:space="preserve"> café <tspan> 🎨 </tspan> lane </text></svg>';
  const packed = pack(source);
  assert.ok(isPacked(packed));
  assert.equal(pack(packed), packed);
  assert.equal(compile(packed, { optimize: false }), compile(source, { optimize: false }));
  assert.equal(compile(unpack(packed)), compile(source));
  assert.match(unpack(packed), /café <tspan> 🎨 <\/tspan> lane/u);
  failure('TSVG1 no payload', 'invalid_packed');
  failure(packed.replace(/\s[^\s]+$/u, ''), 'invalid_packed');
  failure(`TSVG1 ${'A '.repeat(524_288)}`, 'resource_limit');
  assert.throws(() => pack('<svg><script/></svg>'), /Unsupported SVG element/u);
});

test('manifest describes validated fields, geometry tuples, and new visual treatments', () => {
  assert.equal(utilityManifest.schemaVersion, 1);
  assert.deepEqual(utilityManifest.packed, { version: 1, marker: 'TSVG1' });
  assert.ok(isPacked(`${utilityManifest.packed.marker} sample`));
  const names = utilityManifest.families.map(item => item.name);
  assert.equal(new Set(names).size, names.length);
  assert.ok(Object.isFrozen(utilityManifest.compact.aliases));
  assert.equal(utilityManifest.compact.aliases.marble, 'material-marble');
  assert.equal(utilityManifest.compact.prefixes.ms, 'motion-duration');
  assert.ok(names.includes('roughness') && names.includes('motion-origin') && names.includes('occlusion'));
  const svg = compile('<svg class="canvas-200"><rect u="box-10,20,90,70,6 marble highlight-softbox roughness-32 bevel-hard occlusion-contact"/></svg>');
  for (const node of ['feTurbulence', 'feComponentTransfer', 'feSpecularLighting', 'feMerge', 'feDropShadow']) {
    assert.ok(svg.includes(`<${node}`), node);
  }
  assert.notEqual(svg, compile('<svg class="canvas-200"><rect u="box-10,20,90,70,6 marble highlight-softbox roughness-80 bevel-hard occlusion-contact"/></svg>'));
});

test('native motion deduplicates rules, composes slots, and supports a static base pose', () => {
  const source = '<svg class="canvas-200"><g id="anchor" transform="translate(22 0)">' +
    '<circle u="dot-25,35,10 a-float a-spin ms-1800 n-loop" id="left"/>' +
    '<circle u="dot-25,35,20 a-spin ms-1800 n-loop" id="right"/>' +
    '<path d="M5 10 50 50" stroke="red" u="a-sway a-draw e-linear d-200 motion-origin-[20,20]"/>' +
    '</g></svg>';
  const animated = compile(source);
  assert.equal(animated, compile(source));
  assert.match(animated, /@media\(prefers-reduced-motion:no-preference\)/u);
  assert.match(animated, /animation-composition:add,replace/u);
  assert.match(animated, /transform="translate\(22 0\)"/u);
  assert.match(animated, /pathLength="1"/u);
  assert.match(animated, /1800ms linear 0ms infinite both/u);
  assert.equal(animated.match(/@keyframes /gu).length, 3);
  const keys = [...animated.matchAll(/<circle[^>]*data-tsvg-motion="([^"]+)"/gu)].map(match => match[1]);
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);
  const still = compile(source, { motion: 'static' });
  assert.doesNotMatch(still, /data-tsvg-motion|<style|pathLength/u);
  assert.match(still, /id="left"/u);
  assert.match(still, /transform="translate\(22 0\)"/u);
  assert.doesNotMatch(compile('<svg class="canvas-10"><circle class="center r-1 motion-bounce motion-none"/></svg>'), /<style/u);
  assert.throws(() => compile('<svg><path class="motion-draw" stroke="red" stroke-dasharray="3"/></svg>'), /dash pattern/u);
  assert.throws(() => compile('<svg><circle class="motion-spin motion-duration-30"/></svg>'), /100 to 30000/u);
  assert.throws(() => compile('<svg><g u="mv-10"/></svg>'), /expects x,y/u);
  const drift = compile('<svg><g class="motion-spin" u="mv--12,4.5"/></svg>');
  assert.match(drift, /50%\{transform:translate\(-12px,4\.5px\)\}/u);
  assert.doesNotMatch(drift, /rotate\(/u);
  assert.throws(() => compile('<svg><circle data-tsvg-motion="fake"/></svg>'), /reserved/u);
  const composed = compile('<svg class="canvas-200"><g class="motion-float" transform="translate(+1.5e1, -3) rotate(25 5 7) scale(.8)"/></svg>');
  assert.match(composed, /transform:translate\(15px,-3px\) translate\(5px,7px\) rotate\(25deg\) translate\(-5px,-7px\) scale\(0\.8\);animation:/u);
});

test('structured diagnostics report utility and object location', () => {
  const diagnostic = failure('<svg>\n  <circle id="bad" u="dot-0,0,-1"/>\n</svg>', 'invalid_utility');
  assert.equal(diagnostic.element, 'circle');
  assert.equal(diagnostic.objectId, 'bad');
  assert.equal(diagnostic.utility, 'dot-0,0,-1');
  assert.equal(diagnostic.location.line, 2);
  assert.equal(diagnostic.location.column, 3);
  assert.ok(compileDetailed('<svg/>').ok);
  assert.throws(() => compile('<svg/>', { motion: 'other' }), CompileError);
  assert.equal(failure('<svg>\n<circle></svg>', 'invalid_xml').location.line, 2);
  assert.equal(failure('<svg><image id="remote" href="https://invalid.example/a.png"/></svg>', 'unsupported_svg').objectId, 'remote');
});

test('rejects local reference cycles and bounds expansion and filter work', () => {
  failure('<svg><g id="g"><use href="#g"/></g></svg>', 'reference_cycle');
  failure('<svg><defs><linearGradient id="a" href="#b"/><linearGradient id="b" href="#a"/></defs></svg>', 'reference_cycle');
  assert.doesNotThrow(() => compile('<svg><a id="link" href="#link"><text>Top</text></a></svg>'));
  failure(`<svg><filter>${'<feFlood/>'.repeat(97)}</filter></svg>`, 'resource_limit');
  failure(`<svg><defs><g id="ref0"><rect/></g>${Array.from({ length: 19 }, (_, i) =>
    `<g id="ref${i + 1}"><use href="#ref${i}"/><use href="#ref${i}"/></g>`).join('')}</defs></svg>`, 'resource_limit');
  failure(`<svg>${Array.from({ length: 513 }, (_, i) =>
    `<rect class="size-10 gradient-[#000,#${i.toString(16).padStart(6, '0')}]"/>`).join('')}</svg>`, 'resource_limit');
  failure(`<svg>${' '.repeat(1_048_576)}</svg>`, 'resource_limit');
  const oversized = compileDetailed('<svg><g class="oversized"/></svg>', {
    rules: [{
      match: 'oversized',
      resolve: () => ({ slot: 'test.oversized', apply: ({ set }) => set('data-example', 'x'.repeat(4_194_304)) }),
    }],
  });
  assert.equal(oversized.ok, false);
  assert.match(oversized.diagnostics[0].message, /output size budget/u);
});

test('CLI reports structured failures and atomically replaces valid output', () => {
  const directory = mkdtempSync(join(tmpdir(), 'tailwind-svg-atomic-'));
  const target = join(directory, 'result.svg');
  const run = (input, ...args) => spawnSync(process.execPath, [cli, '-', '-o', target, ...args],
    { input, encoding: 'utf8', windowsHide: true });
  try {
    writeFileSync(target, 'previous output');
    const invalid = run('<svg><circle id="bad" u="unknown"/></svg>', '--diagnostics=json');
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, '');
    assert.equal(JSON.parse(invalid.stderr)[0].objectId, 'bad');
    assert.equal(readFileSync(target, 'utf8'), 'previous output');
    const valid = run('<svg class="canvas-100"><circle u="dot-50,50,10 a-float"/></svg>', '--static');
    assert.equal(valid.status, 0, valid.stderr);
    assert.doesNotMatch(readFileSync(target, 'utf8'), /@keyframes/u);
    assert.deepEqual(readdirSync(directory), ['result.svg']);
  } finally { rmSync(directory, { force: true, recursive: true }); }
});
