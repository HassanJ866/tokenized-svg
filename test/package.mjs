import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run this smoke test through npm run test:package.');
const scratch = mkdtempSync(join(tmpdir(), 'tailwind-svg-pack-'));
const opts = { windowsHide: true, encoding: 'utf8' };
const node = (args, cwd = root) => execFileSync(process.execPath, args, { ...opts, cwd });
const sample = '<svg class="canvas-220x180"><circle id="coin" u="dot-110,90,56 gold a-float"/></svg>';

try {
  let archive = process.argv[2] ? resolve(process.argv[2]) : undefined;
  if (!archive) {
    const [packed] = JSON.parse(node([npm, 'pack', '--workspace', 'tailwind-svg', '--pack-destination', scratch, '--json']));
    const files = packed.files.map(item => item.path);
    for (const file of ['LICENSE', 'README.md', 'dist/index.js', 'dist/index.d.ts', 'dist/manifest.js', 'cli/tailwind-svg.mjs']) {
      assert.ok(files.includes(file), file);
    }
    assert.ok(files.every(file => /^(?:dist\/|cli\/|LICENSE$|README\.md$|package\.json$)/u.test(file)), files.join(', '));
    archive = join(scratch, packed.filename);
  }
  writeFileSync(join(scratch, 'package.json'), '{"private":true,"type":"module"}\n');
  node([npm, 'install', archive, '--no-audit', '--no-fund', '--ignore-scripts'], scratch);
  writeFileSync(join(scratch, 'coin.tsvg'), sample);
  writeFileSync(join(scratch, 'tailwind-svg.config.mjs'), 'export default { idPrefix: "integration" };\n');
  writeFileSync(join(scratch, 'consumer.ts'), `
    import { compile, compileDetailed, pack, unpack, type CompileOptions } from 'tailwind-svg';
    import { utilityManifest } from 'tailwind-svg/manifest';
    const options: CompileOptions = { motion: 'static', strict: true, idPrefix: 'integration' };
    const source = ${JSON.stringify(sample)};
    const result = compileDetailed(source, options);
    if (!result.ok || result.svg !== compile(source, options) || utilityManifest.schemaVersion !== 1) {
      throw new Error('Unexpected API result');
    }
    const packet = pack(source);
    if (!packet.startsWith(utilityManifest.packed.marker + ' ') ||
        compile(packet, options) !== result.svg || compile(unpack(packet), options) !== result.svg) {
      throw new Error('Unexpected packed API result');
    }
    console.log(compile(source, options));
  `);
  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  node([tsc, '--strict', '--target', 'ES2022', '--module', 'NodeNext', '--outDir', 'consumer-dist', 'consumer.ts'], scratch);
  const expected = node(['consumer-dist/consumer.js'], scratch).trim();
  const bin = join(scratch, 'node_modules', '.bin', process.platform === 'win32' ? 'tailwind-svg.cmd' : 'tailwind-svg');
  assert.ok(existsSync(bin), 'npm binary shim is missing.');
  const run = args => process.platform === 'win32'
    ? spawnSync('cmd.exe', ['/d', '/c', '.\\node_modules\\.bin\\tailwind-svg.cmd', ...args], { ...opts, cwd: scratch })
    : spawnSync(bin, args, { ...opts, cwd: scratch });
  const success = run(['coin.tsvg', '--config', 'tailwind-svg.config.mjs', '--static', '--strict', '-o', 'coin.svg']);
  assert.equal(success.status, 0, success.error?.message ?? success.stderr);
  assert.equal(readFileSync(join(scratch, 'coin.svg'), 'utf8').trim(), expected);
  assert.match(expected, /url\(#integration-/u);
  assert.doesNotMatch(expected, /@keyframes/u);
  const packed = run(['coin.tsvg', '--pack', '-o', 'coin.packed.tsvg']);
  assert.equal(packed.status, 0, packed.error?.message ?? packed.stderr);
  assert.match(readFileSync(join(scratch, 'coin.packed.tsvg'), 'utf8'), /^TSVG1 /u);
  const recompiled = run(['coin.packed.tsvg', '--config', 'tailwind-svg.config.mjs', '--static', '--strict']);
  assert.equal(recompiled.status, 0, recompiled.error?.message ?? recompiled.stderr);
  assert.equal(recompiled.stdout.trim(), expected);
  writeFileSync(join(scratch, 'bad.tsvg'), '<svg><rect id="bad" u="invalid-utility"/></svg>');
  const failure = run(['bad.tsvg', '--diagnostics=json', '-o', 'coin.svg']);
  assert.equal(failure.status, 1, failure.error?.message ?? failure.stderr);
  assert.equal(JSON.parse(failure.stderr)[0].objectId, 'bad');
  assert.equal(readFileSync(join(scratch, 'coin.svg'), 'utf8').trim(), expected);
  console.log(`${basename(archive)} installed on ${process.platform} ${process.version}. API, types, manifest and CLI passed.`);
} finally {
  if (!scratch.startsWith(resolve(tmpdir()) + sep) || !basename(scratch).startsWith('tailwind-svg-pack-')) {
    throw new Error('Unexpected temporary package test directory.');
  }
  rmSync(scratch, { recursive: true, force: true });
}
