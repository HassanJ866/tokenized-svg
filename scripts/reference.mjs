import { readFile, writeFile } from 'node:fs/promises';
import { utilityManifest } from 'tailwind-svg/manifest';

const check = process.argv.includes('--check');
const lines = [
  '# Utility catalog',
  '',
  'Generated from the compiler registry. The [utility guide](reference.md) explains composition and extension.',
];
const categories = new Map();
for (const family of [...utilityManifest.families, ...utilityManifest.compact.geometry]) {
  const entries = categories.get(family.category);
  if (entries) entries.push(family);
  else categories.set(family.category, [family]);
}
for (const [category, families] of categories) {
  lines.push('', `## ${category}`);
  for (const family of families) {
    lines.push('', `**${family.name}** · \`${family.syntax}\``, '', family.description, '',
      family.examples.map(example => `\`${example}\``).join(' · '));
  }
}
lines.push('', '## Compact aliases', '',
  'Exact aliases and prefix aliases are available inside the `u` attribute.', '',
  ...Object.entries(utilityManifest.compact.prefixes).map(([short, full]) => `- \`${short}-\` expands to \`${full}-\`.`),
  '', 'The [JSON manifest](utilities.json) also contains the complete list of exact aliases.',
  '', '## Packed TSVG', '',
  `The version ${utilityManifest.packed.version} packet starts with \`${utilityManifest.packed.marker}\`. Use \`pack()\` to encode editable TSVG, \`unpack()\` to edit it again, and \`compile()\` to generate standalone SVG. [Packed source API](reference.md#packed-tsvg)`, '');

const outputs = [
  ['utility-catalog.md', lines.join('\n')],
  ['utilities.json', `${JSON.stringify(utilityManifest, null, 2)}\n`],
];
for (const [name, content] of outputs) {
  const target = new URL(`../docs/${name}`, import.meta.url);
  if (check) {
    if ((await readFile(target, 'utf8')).replace(/\r\n/gu, '\n') !== content) {
      console.error(`Regenerate ${name} with npm run reference.`);
      process.exitCode = 1;
    }
  } else await writeFile(target, content);
}
