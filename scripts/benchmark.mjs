import { getEncoding } from 'js-tiktoken';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { optimize } from 'svgo';
import { compile } from 'tailwind-svg';

const examples = [
  ['prism', 'Prism No. 7'],
  ['arc', 'Arc Studio headphones'],
  ['materials', 'Material studies'],
  ['deep-signal', 'Deep Signal'],
  ['spectral', 'Spectral Valley'],
  ['koi', 'Ink and Ember'],
];

export async function fixtures() {
  const scenes = await Promise.all(examples.map(async ([file, title]) => ({
    title,
    source: compactSource(await readFile(new URL(`../examples/${file}.tsvg`, import.meta.url), 'utf8')),
  })));
  scenes.push({
    title: 'Repeated surfaces',
    source: `<svg class="canvas-640x180">${Array.from({ length: 10 }, (_, i) =>
      `<circle id="tile-${i}" u="dot-${35 + i * 62},90,26 copper soft"/>`).join('')}</svg>`,
  });
  scenes.push({
    title: 'Basic control',
    source: '<svg class="canvas-128"><rect u="box-20,30,40,50 f-[#da8]"/></svg>',
  });
  return scenes;
}

export function rawBaseline(source) {
  // Compile with a private prefix, shorten generated IDs, and keep author IDs and hierarchy.
  const expanded = compile(source, { strict: true, motion: 'static', idPrefix: 'bench-definition' });
  const ids = [...expanded.matchAll(/\bid="([^"]+)"/gu)].map(match => match[1]);
  const reserved = new Set(ids);
  const replacements = new Map();
  let index = 0;
  for (const id of ids.filter(id => id.startsWith('bench-definition-'))) {
    let short;
    do {
      short = index < 26 ? String.fromCharCode(97 + index) : `d${index.toString(36)}`;
      index++;
    } while (reserved.has(short));
    replacements.set(id, short);
  }
  const shortened = expanded.replace(/(\bid="|url\(#)(bench-definition-[a-z\d]+(?:-\d+)?)(?=["\)])/gu,
    (match, start, id) => replacements.has(id) ? start + replacements.get(id) : match);
  return optimize(shortened, {
    plugins: [{ name: 'cleanupNumericValues', params: { floatPrecision: 8 } }],
  }).data;
}

function compactSource(source) {
  return source.trim().replace(/>\s+</gu, '><').replace(/\s*\r?\n\s*/gu, ' ');
}

async function benchmark() {
  const scenes = await fixtures();
  const encoder = new TextEncoder();
  const results = [];
  const encodings = ['cl100k_base', 'o200k_base'];
  const inputs = scenes.map(scene => ({ ...scene, native: rawBaseline(scene.source) }));
  for (const name of encodings) {
    const encoding = getEncoding(name);
    for (const { title, source, native } of inputs) {
      results.push({
        encoder: name, scene: title,
        tsvgTokens: encoding.encode(source).length, nativeTokens: encoding.encode(native).length,
        tsvgBytes: encoder.encode(source).length, nativeBytes: encoder.encode(native).length,
      });
    }
  }
  const totals = encodings.map(encoder => {
    const visualScenes = results.filter(row => row.encoder === encoder && examples.some(([, title]) => title === row.scene));
    const sum = name => visualScenes.reduce((count, row) => count + row[name], 0);
    const tsvgTokens = sum('tsvgTokens');
    const nativeTokens = sum('nativeTokens');
    return { encoder, tsvgTokens, nativeTokens, savingsPercent: +(100 * (1 - tsvgTokens / nativeTokens)).toFixed(1) };
  });
  if (process.argv.includes('--json')) console.log(JSON.stringify({ results, totals }, null, 2));
  else { console.table(results); console.table(totals); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await benchmark();
