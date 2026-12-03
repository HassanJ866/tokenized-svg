import { compileDetailed, pack } from '../packages/tokenized-svg/src/index.ts';
import { CompileError } from '../packages/tokenized-svg/src/diagnostics.ts';
import { compileNativeSvg, compileXml } from '../packages/tokenized-svg/src/compiler.ts';
import { decodePackedPrefix } from '../packages/tokenized-svg/src/packed.ts';
import { bindSvgNamespaces, parseSvgPrefix, serialize } from '../packages/tokenized-svg/src/xml.ts';
import { optimize } from 'svgo/browser';

const drawingTags = new Set('circle ellipse image line path polygon polyline rect text use'.split(' '));
const containerTags = new Set('svg g a switch'.split(' '));

function hasDrawing(element) {
  return drawingTags.has(element.tag) || (containerTags.has(element.tag) &&
    element.children.some(child => typeof child !== 'string' && hasDrawing(child)));
}

function recoverArtwork(packet, wordsBeforeEdit) {
  try {
    const prefix = decodePackedPrefix(packet, wordsBeforeEdit);
    if (!prefix) return;
    const root = parseSvgPrefix(prefix.text);
    if (!hasDrawing(root)) return;
    bindSvgNamespaces(root);
    const svg = serialize(root);
    return prefix.usesUtilities ? compileXml(svg, { motion: 'static' }) : compileNativeSvg(svg);
  } catch {
    // A cut inside the header or before the first shape may leave nothing to render.
    return undefined;
  }
}

self.addEventListener('message', ({ data: { revision, packet: input, native, name, motion, intent, wordsBeforeEdit } }) => {
  const respond = payload => self.postMessage({ revision, intent, ...payload });
  try {
    const packet = native ? pack(input) : input;
    const result = compileDetailed(packet, { motion });
    if (intent === 'edit-svg' && result.ok) {
      const { data: editableSvg } = optimize(result.svg, { plugins: [], js2svg: { pretty: true, indent: 2 } });
      respond({ ok: true, editableSvg });
      return;
    }
    if (intent === 'experiment') {
      if (result.ok) respond(result);
      else respond({ ...result, recoveredSvg: recoverArtwork(packet, wordsBeforeEdit) });
      return;
    }
    respond({ name, motion, packet: name ? packet : undefined, ...result });
  } catch (error) {
    const diagnostic = error instanceof CompileError ? error.diagnostic : { message: String(error) };
    respond({ ok: false, diagnostics: [diagnostic] });
  }
});
