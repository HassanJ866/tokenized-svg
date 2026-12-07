import { readFile, writeFile } from 'node:fs/promises';
import { benchmarkReport } from './benchmark.mjs';

const root = new URL('../', import.meta.url);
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

const usage = await benchmarkReport();
const headline = usage.summary[usage.tokenizer];
const formatCount = value => new Intl.NumberFormat('en-US').format(value);
const percent = value => value.toFixed(1) + '%';

await saveGenerated('examples/token-usage.json', JSON.stringify(usage, null, 2) + '\n');
await updateBlock('index.html', [
  '            <span class="proof-number">' + percent(headline.directSavingsPercent) + '</span>',
  '            <span><strong>Fewer ' + usage.tokenizer + ' tokens</strong><small>Compared with minified SVG across ' + headline.sceneCount + ' scenes</small></span>',
].join('\n'), { indent: '            ' });
await updateBlock('docs/benchmark.md', [
  '| Tokenizer | Minified SVG | SVG packed directly | Fewer tokens |',
  '| --- | ---: | ---: | ---: |',
  ...Object.entries(usage.summary).map(([name, row]) =>
    '| ' + name + ' | ' + formatCount(row.nativeTokens) + ' | ' + formatCount(row.directTokens) +
    ' | ' + percent(row.directSavingsPercent) + ' |'),
].join('\n'));
