import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run this smoke test through npm run test:package.');
const scratch = mkdtempSync(join(tmpdir(), 'tokenized-svg-pack-'));
const opts = { windowsHide: true, encoding: 'utf8' };
const node = (args, cwd = root) => execFileSync(process.execPath, args, { ...opts, cwd });
const sample = '<svg width="64" height="64" class="canvas-220x180"><circle id="coin" cx="32" cy="32" r="20"/></svg>';

try {
  let archive = process.argv[2] ? resolve(process.argv[2]) : undefined;
  if (!archive) {
    const [packed] = JSON.parse(node([npm, 'pack', '--workspace', 'tokenized-svg', '--pack-destination', scratch, '--json']));
    const files = packed.files.map(item => item.path);
    for (const file of ['LICENSE', 'README.md', 'dist/index.js', 'dist/index.d.ts', 'cli/tokenized-svg.mjs']) {
      assert.ok(files.includes(file), file);
    }
    assert.ok(files.every(file => /^(?:dist\/|cli\/|LICENSE$|README\.md$|package\.json$)/u.test(file)), files.join(', '));
    archive = join(scratch, packed.filename);
  }
  writeFileSync(join(scratch, 'package.json'), '{"private":true,"type":"module"}\n');
  node([npm, 'install', archive, '--no-audit', '--no-fund', '--ignore-scripts'], scratch);
  writeFileSync(join(scratch, 'coin.svg'), sample);
  writeFileSync(join(scratch, 'consumer.ts'), [
    "import * as api from 'tokenized-svg';",
    "const options: api.CompileOptions = { optimize: false };",
    'const packet = api.pack(' + JSON.stringify(sample) + ');',
    "if ('unpack' in api || !api.isPacked(packet)) throw new Error('Unexpected public API');",
    'const result = api.compileDetailed(packet, options);',
    "if (!result.ok || result.svg !== api.compile(packet, options)) throw new Error('Unexpected SVG');",
    'console.log(result.svg);',
  ].join('\n'));
  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  node([tsc, '--strict', '--target', 'ES2022', '--module', 'NodeNext', '--outDir', 'consumer-dist', 'consumer.ts'], scratch);
  const expected = node(['consumer-dist/consumer.js'], scratch).trim();
  const bin = join(scratch, 'node_modules', '.bin', process.platform === 'win32' ? 'tokenized-svg.cmd' : 'tokenized-svg');
  assert.ok(existsSync(bin), 'npm binary shim is missing.');
  const run = args => process.platform === 'win32'
    ? spawnSync('cmd.exe', ['/d', '/c', '.\\node_modules\\.bin\\tokenized-svg.cmd', ...args], { ...opts, cwd: scratch })
    : spawnSync(bin, args, { ...opts, cwd: scratch });

  const packed = run(['--pack', 'coin.svg', '-o', 'coin.tokensvg']);
  assert.equal(packed.status, 0, packed.error?.message ?? packed.stderr);
  assert.match(readFileSync(join(scratch, 'coin.tokensvg'), 'utf8'), /^TOKENSVG1 /u);
  const rendered = run(['coin.tokensvg', '--no-optimize', '-o', 'result.svg']);
  assert.equal(rendered.status, 0, rendered.error?.message ?? rendered.stderr);
  assert.equal(readFileSync(join(scratch, 'result.svg'), 'utf8').trim(), expected);
  assert.match(expected, /class="canvas-220x180"/u);
  writeFileSync(join(scratch, 'bad.tokensvg'), 'TSVG1 old packet');
  const failure = run(['bad.tokensvg', '--diagnostics=json', '-o', 'result.svg']);
  assert.equal(failure.status, 1, failure.error?.message ?? failure.stderr);
  assert.equal(JSON.parse(failure.stderr)[0].code, 'invalid_packed');
  assert.equal(readFileSync(join(scratch, 'result.svg'), 'utf8').trim(), expected);
  assert.equal(run(['--unpack', 'coin.tokensvg']).status, 1);
  console.log(basename(archive) + ' installed on ' + process.platform + ' ' + process.version + '. API, types, and CLI passed.');
} finally {
  if (!scratch.startsWith(resolve(tmpdir()) + sep) || !basename(scratch).startsWith('tokenized-svg-pack-')) {
    throw new Error('Unexpected temporary package test directory.');
  }
  rmSync(scratch, { recursive: true, force: true });
}
