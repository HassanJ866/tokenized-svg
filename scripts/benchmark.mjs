import { getEncoding } from 'js-tiktoken';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { optimize } from 'svgo';
import { compile, pack } from 'tailwind-svg';
import { exampleCatalog } from '../examples/catalog.mjs';

export const galleryTokenizer = 'o200k_base';
const tokenizers = [galleryTokenizer, 'cl100k_base'];
const controls = [
  {
    title: 'Repeated surfaces',
    source: `<svg class="canvas-640x180">${Array.from({ length: 10 }, (_, i) =>
      `<circle id="tile-${i}" u="dot-${35 + i * 62},90,26 copper soft"/>`).join('')}</svg>`,
  },
  {
    title: 'Basic control',
    source: '<svg class="canvas-128"><rect u="box-20,30,40,50 f-[#da8]"/></svg>',
  },
];

export async function fixtures() {
  const showcase = exampleCatalog.filter(example => example.style === 'showcase');
  const scenes = await Promise.all(showcase.map(async ({ id, title }) => ({
    id,
    title,
    source: compactSource(await readExample(id)),
  })));
  return [...scenes, ...controls];
}

function readExample(id) {
  return readFile(new URL(`../examples/${id}.tsvg`, import.meta.url), 'utf8');
}

export function galleryFixtures() {
  return Promise.all(exampleCatalog.map(async ({ id, title }) => ({ id, title, source: await readExample(id) })));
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

export function compactSource(source) {
  return source.trim().replace(/>\s+</gu, '><').replace(/\s*\r?\n\s*/gu, ' ');
}

function prepare(scenes) {
  return scenes.map(({ id, title, source }) => {
    const editable = compactSource(source);
    return { id, title, editable, native: rawBaseline(editable), packed: pack(source) };
  });
}

function measure(inputs, tokenizer) {
  const encoding = getEncoding(tokenizer);
  const utf8 = new TextEncoder();
  return inputs.map(({ id, title, editable, native, packed }) => {
    const tsvgTokens = encoding.encode(editable).length;
    const nativeTokens = encoding.encode(native).length;
    const packedTokens = encoding.encode(packed).length;
    return {
      encoder: tokenizer, id, scene: title, tsvgTokens, nativeTokens, packedTokens,
      packedSavingsPercent: savings(packedTokens, nativeTokens),
      tsvgBytes: utf8.encode(editable).length, nativeBytes: utf8.encode(native).length,
    };
  });
}

function savings(tokens, baseline) {
  return +(100 * (1 - tokens / baseline)).toFixed(1);
}

function compare(rows, encoder) {
  const sum = name => rows.reduce((count, row) => count + row[name], 0);
  const tsvgTokens = sum('tsvgTokens');
  const nativeTokens = sum('nativeTokens');
  const packedTokens = sum('packedTokens');
  const perScene = rows.map(row => row.packedSavingsPercent);
  return {
    encoder, sceneCount: rows.length, tsvgTokens, nativeTokens, packedTokens,
    editableSavingsPercent: savings(tsvgTokens, nativeTokens),
    packedSavingsPercent: savings(packedTokens, nativeTokens),
    minimumPackedSavings: Math.min(...perScene), maximumPackedSavings: Math.max(...perScene),
  };
}

function countsById(rows) {
  return Object.fromEntries(rows.map(({ id, tsvgTokens, nativeTokens, packedTokens, packedSavingsPercent }) =>
    [id, { tsvgTokens, nativeTokens, packedTokens, packedSavingsPercent }]));
}

export async function measureGallery(tokenizer = galleryTokenizer) {
  const rows = measure(prepare(await galleryFixtures()), tokenizer);
  return { tokenizer, counts: countsById(rows) };
}

export async function benchmarkReport() {
  const inputs = prepare([...await galleryFixtures(), ...controls]);
  const results = tokenizers.flatMap(tokenizer => measure(inputs, tokenizer));
  const gallery = tokenizers.map(tokenizer => compare(results.filter(row => row.id && row.encoder === tokenizer), tokenizer));
  return { results, gallery };
}

export function galleryTokenUsage({ results, gallery }) {
  const primary = results.filter(row => row.id && row.encoder === galleryTokenizer);
  return {
    tokenizer: galleryTokenizer,
    counts: countsById(primary),
    summary: Object.fromEntries(gallery.map(row => [row.encoder, row])),
  };
}

async function benchmark() {
  const report = await benchmarkReport();
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else { console.table(report.results); console.table(report.gallery); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await benchmark();
