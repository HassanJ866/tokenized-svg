import { compileDetailed, pack } from '../packages/tokenized-svg/src/index.ts';
import { CompileError } from '../packages/tokenized-svg/src/diagnostics.ts';

self.addEventListener('message', ({ data: { revision, packet: input, native, name, motion } }) => {
  try {
    const packet = native ? pack(input) : input;
    const result = compileDetailed(packet, { motion });
    self.postMessage({ revision, name, motion, packet: name ? packet : undefined, ...result });
  } catch (error) {
    const diagnostic = error instanceof CompileError ? error.diagnostic : { message: String(error) };
    self.postMessage({ revision, ok: false, diagnostics: [diagnostic] });
  }
});
