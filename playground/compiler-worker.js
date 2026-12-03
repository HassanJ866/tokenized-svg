import { compileResult, compileXml } from '../packages/tailwind-svg/src/compiler.ts';
import { CompileError } from '../packages/tailwind-svg/src/diagnostics.ts';
import { isPacked } from '../packages/tailwind-svg/src/packed-format.ts';

let latestRevision;
self.addEventListener('message', async ({ data: { revision, source, motion, operation } }) => {
  latestRevision = revision;
  try {
    const codec = operation || isPacked(source) ? await import('../packages/tailwind-svg/src/packed.ts') : undefined;
    if (revision !== latestRevision) return;
    if (operation) {
      const result = operation === 'pack' ? codec.pack(source) : codec.unpack(source);
      self.postMessage({ revision, operation, ok: true, source: result });
      return;
    }
    const result = compileResult(() => compileXml(codec ? codec.decodePacked(source) : source, { motion }));
    self.postMessage({ revision, ...result });
  } catch (error) {
    const diagnostic = error instanceof CompileError ? error.diagnostic : { message: String(error) };
    self.postMessage({ revision, operation, ok: false, diagnostics: [diagnostic] });
  }
});
