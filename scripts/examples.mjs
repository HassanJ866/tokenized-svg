import { readdir, readFile, writeFile } from 'node:fs/promises';
import { compile } from 'tailwind-svg';

const folder = new URL('../examples/', import.meta.url);
const check = process.argv.includes('--check');
for (const name of (await readdir(folder)).filter(name => name.endsWith('.tsvg')).sort()) {
  const source = await readFile(new URL(name, folder), 'utf8');
  const output = `${compile(source, { strict: true, motion: 'static' })}\n`;
  const target = new URL(name.replace(/\.tsvg$/u, '.svg'), folder);
  if (check) {
    if ((await readFile(target, 'utf8')).replace(/\r\n/gu, '\n') !== output) {
      console.error(`Regenerate the standalone image for ${name} with npm run examples.`);
      process.exitCode = 1;
    }
  } else {
    await writeFile(target, output);
    console.log(`Rendered ${name}`);
  }
}
