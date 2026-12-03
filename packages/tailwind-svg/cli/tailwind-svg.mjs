#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, rename, unlink } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CompileError, compile, pack, unpack } from '../dist/index.js';
import { limits } from '../dist/limits.js';

const help = `Usage: tailwind-svg [input|-] [-o output] [options]

Accepts SVG, editable TSVG, and TSVG1. Reads stdin when no input file is supplied.
Writes standalone SVG to stdout by default.

  -o, --output PATH    Output file
  -c, --config PATH    JavaScript module exporting compile options as default
      --strict         Reject unknown utility classes
      --static         Compile the base pose without motion
      --pack           Output token-efficient packed TSVG
      --unpack         Output editable TSVG from packed input
      --diagnostics=json  Write machine-readable errors to stderr
      --no-optimize    Skip SVGO passes
  -h, --help           Show this message`;

async function sourceFrom(input) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of input) {
    bytes += chunk.length;
    if (bytes > limits.inputBytes) throw new CompileError('resource_limit', 'SVG input exceeds 4 MiB of UTF-8 bytes.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function writeAtomically(filename, output) {
  const destination = resolve(filename);
  const temporary = join(dirname(destination), `.${basename(destination)}.${randomUUID()}.tmp`);
  const handle = await open(temporary, 'wx');
  try {
    try { await handle.writeFile(output, 'utf8'); }
    finally { await handle.close(); }
    await rename(temporary, destination);
  } catch (error) {
    await unlink(temporary).catch(() => undefined);
    throw error;
  }
}

const args = process.argv.slice(2);
const jsonDiagnostics = args.some((arg, index) => arg === '--diagnostics=json' ||
  (arg === '--diagnostics' && args[index + 1] === 'json'));
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      output: { type: 'string', short: 'o' },
      config: { type: 'string', short: 'c' },
      strict: { type: 'boolean' },
      static: { type: 'boolean' },
      pack: { type: 'boolean' },
      unpack: { type: 'boolean' },
      diagnostics: { type: 'string' },
      'no-optimize': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) console.log(help);
  else {
    if (positionals.length > 1) throw new Error('Expected at most one input file.');
    if (values.diagnostics !== undefined && values.diagnostics !== 'json') {
      throw new Error('Use --diagnostics=json for structured errors.');
    }
    if (values.pack && values.unpack) throw new Error('Choose either --pack or --unpack.');
    const config = values.config ? (await import(pathToFileURL(resolve(values.config)).href)).default : {};
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      throw new Error('Config must export an options object as default.');
    }
    const input = positionals[0];
    const source = await sourceFrom(input && input !== '-' ? createReadStream(input) : process.stdin);
    const output = values.pack ? pack(source) : values.unpack ? unpack(source) : compile(source, {
      ...config,
      strict: values.strict ?? config.strict,
      optimize: values['no-optimize'] ? false : config.optimize,
      motion: values.static ? 'static' : config.motion,
    });
    if (values.output && values.output !== '-') await writeAtomically(values.output, `${output}\n`);
    else console.log(output);
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  const diagnostic = error instanceof CompileError ? error.diagnostic : { severity: 'error', code: 'cli_error', message };
  if (jsonDiagnostics) console.error(JSON.stringify([diagnostic]));
  else console.error(`tailwind-svg: ${message}`);
  process.exitCode = 1;
}
