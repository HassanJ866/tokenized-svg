import { compileDetailed, pack } from '../packages/tokenized-svg/src/index.ts';
import { CompileError } from '../packages/tokenized-svg/src/diagnostics.ts';
import { optimize } from 'svgo/browser';

self.addEventListener('message', ({ data: { revision, packet: input, native, name, motion, intent } }) => {
  const respond = payload => self.postMessage({ revision, intent, ...payload });
  try {
    const packet = native ? pack(input) : input;
    const result = compileDetailed(packet, { motion });
    if (intent === 'edit-svg' && result.ok) {
      const { data: editableSvg } = optimize(result.svg, { plugins: [], js2svg: { pretty: true, indent: 2 } });
      respond({ ok: true, editableSvg });
      return;
    }
    respond({ name, motion, packet: name ? packet : undefined, ...result });
  } catch (error) {
    const diagnostic = error instanceof CompileError ? error.diagnostic : { message: String(error) };
    respond({ ok: false, diagnostics: [diagnostic] });
  }
});
