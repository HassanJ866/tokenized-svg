import { getEncoding } from 'js-tiktoken';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { optimize } from 'svgo';
import { compile, pack } from 'tokenized-svg';
import { exampleCatalog } from '../examples/catalog.mjs';

export const galleryTokenizer = 'o200k_base';

export async function galleryFixtures() {
  return Promise.all(exampleCatalog.map(async ({ id, title }) => ({
    id, title,
    packet: (await readFile(new URL('../examples/' + id + '.tokensvg', import.meta.url), 'utf8')).trim(),
  })));
}

export function rawBaseline(packet) {
  // Compile with a private prefix, shorten generated IDs, and keep author IDs and hierarchy.
  const expanded = compile(packet, { strict: true, motion: 'static', idPrefix: 'bench-definition' });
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


function savings(tokens, baseline) {
  return +(100 * (1 - tokens / baseline)).toFixed(1);
}

export async function benchmarkReport() {
  const inputs = (await galleryFixtures()).map(({ id, title, packet }) => {
    const native = rawBaseline(packet);
    return { id, title, packet, native, direct: pack(native) };
  });
  const counts = {};
  const summary = {};
  for (const tokenizer of [galleryTokenizer, 'cl100k_base']) {
    const encoding = getEncoding(tokenizer);
    const count = text => encoding.encode(text).length;
    const rows = inputs.map(({ id, packet, native, direct }) => ({
      id, nativeTokens: count(native), packedTokens: count(packet), directTokens: count(direct),
    }));
    const sum = key => rows.reduce((total, row) => total + row[key], 0);
    const nativeTokens = sum('nativeTokens');
    const directTokens = sum('directTokens');
    summary[tokenizer] = {
      sceneCount: rows.length, nativeTokens, directTokens,
      directSavingsPercent: savings(directTokens, nativeTokens),
    };
    if (tokenizer === galleryTokenizer) {
      for (const { id, nativeTokens, packedTokens } of rows) {
        counts[id] = { nativeTokens, packedTokens, packedSavingsPercent: savings(packedTokens, nativeTokens) };
      }
    }
  }
  return { tokenizer: galleryTokenizer, counts, summary };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const report = await benchmarkReport();
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else console.table(report.summary);
}
