import { readdir, readFile, writeFile } from 'node:fs/promises';
import { getEncoding } from 'js-tiktoken';
import { optimize } from 'svgo';
import { compile, pack } from 'tailwind-svg';
import { benchmarkReport, galleryTokenUsage } from './benchmark.mjs';

const root = new URL('../', import.meta.url);
const folder = new URL('examples/', root);
const check = process.argv.includes('--check');
async function saveGenerated(name, output) {
  const target = new URL(name, root);
  let current;
  try { current = (await readFile(target, 'utf8')).replace(/\r\n/gu, '\n'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (current === output) return;
  if (check) {
    console.error(`Regenerate ${name} with npm run examples.`);
    process.exitCode = 1;
  } else {
    await writeFile(target, output);
    console.log(`Generated ${name}`);
  }
}

async function updateBlock(name, content, { id = 'gallery-metrics', indent = '' } = {}) {
  const start = `<!-- ${id}:start -->`;
  const end = `<!-- ${id}:end -->`;
  const current = (await readFile(new URL(name, root), 'utf8')).replace(/\r\n/gu, '\n');
  const before = current.indexOf(start);
  const after = current.indexOf(end);
  if (before < 0 || after <= before) throw new Error(`Missing ${id} block in ${name}.`);
  const block = content.replace(/\r\n/gu, '\n');
  await saveGenerated(name, `${current.slice(0, before + start.length)}\n${block}\n${indent}${current.slice(after)}`);
}

for (const name of (await readdir(folder)).filter(name => name.endsWith('.tsvg')).sort()) {
  const source = await readFile(new URL(name, folder), 'utf8');
  const output = `${compile(source, { strict: true, motion: 'static' })}\n`;
  await saveGenerated(`examples/${name.replace(/\.tsvg$/u, '.svg')}`, output);
}

const workflow = await readFile(new URL('docs/images/packing-flow.tsvg', root), 'utf8');
await saveGenerated('docs/images/packing-flow.svg', `${compile(workflow, { strict: true, motion: 'static' })}\n`);

const report = await benchmarkReport();
const usage = galleryTokenUsage(report);
const headline = usage.summary[usage.tokenizer];
const percent = number => `${number.toFixed(1)}%`;
const range = row => `${row.minimumPackedSavings.toFixed(1)}–${percent(row.maximumPackedSavings)}`;
const number = new Intl.NumberFormat('en-US');
const summary = `Across all ${headline.sceneCount} gallery examples, packed TSVG uses **${percent(headline.packedSavingsPercent)} fewer tokens overall** and **${range(headline)} fewer per image** than equivalent minified SVG with \`${usage.tokenizer}\`.`;

await saveGenerated('examples/token-usage.json', `${JSON.stringify(usage, null, 2)}\n`);
await updateBlock('index.html', [
  `            <span class="proof-number">${percent(headline.packedSavingsPercent)}</span>`,
  `            <span><strong>Fewer tokens</strong><small>Packed TSVG · ${headline.sceneCount} scenes</small></span>`,
].join('\n'), { indent: '            ' });
await updateBlock('README.md', `${summary} [Benchmark and verification](docs/benchmark.md)`);
await updateBlock('packages/tailwind-svg/README.md', `${summary} [Benchmark and verification](https://github.com/HassanJ866/tailwind-svg/blob/main/docs/benchmark.md)`);
await updateBlock('docs/benchmark.md', [
  '| Tokenizer | Editable TSVG tokens | Packed TSVG tokens | Minified SVG tokens | Packed savings overall | Packed savings per image |',
  '|---|---:|---:|---:|---:|---:|',
  ...report.gallery.map(row => `| \`${row.encoder}\` | ${number.format(row.tsvgTokens)} | ${number.format(row.packedTokens)} | ${number.format(row.nativeTokens)} | ${percent(row.packedSavingsPercent)} | ${range(row)} |`),
].join('\n'));

const medallion = (await readFile(new URL('medallion.tsvg', folder), 'utf8')).replace(/\r\n/gu, '\n').trimEnd();
const native = compile(medallion, { strict: true, motion: 'static' });
const packet = pack(medallion);
const encoding = getEncoding(usage.tokenizer);
const count = source => number.format(encoding.encode(source).length);
const prettyNative = optimize(native, { plugins: [], js2svg: { pretty: true, indent: 2 } }).data.trimEnd();
const tropic = usage.counts['tropic-press'];

await updateBlock('README.md', ['```xml', medallion, '```'].join('\n'), { id: 'medallion-source' });
await updateBlock('README.md', ['```xml', prettyNative, '```'].join('\n'), { id: 'medallion-svg' });
await updateBlock('README.md', [
  '```text', packet, '```', '',
  `| Scene · \`${usage.tokenizer}\` | Editable TSVG | Packed TSVG | Minified SVG |`,
  '| --- | ---: | ---: | ---: |',
  `| Gold medallion | ${count(medallion)} | ${count(packet)} | ${count(native)} |`,
  `| [Tropic Press](examples/tropic-press.tsvg) | ${number.format(tropic.tsvgTokens)} | ${number.format(tropic.packedTokens)} | ${number.format(tropic.nativeTokens)} |`,
].join('\n'), { id: 'medallion-packet' });
