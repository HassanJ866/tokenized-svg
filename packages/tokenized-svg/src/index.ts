import { compileNativeSvg, compileResult, compileXml, type CompileOptions, type CompileResult } from './compiler.js';
import { decodePacked } from './packed.js';

export type { CompileOptions, CompileResult, Preset, Rule, Utility, UtilityContext } from './compiler.js';
export { CompileError, type Diagnostic, type DiagnosticCode, type SourceLocation } from './diagnostics.js';
export { pack } from './packed.js';
export { isPacked } from './packed-format.js';

/** Render a tokenized SVG packet as standalone SVG. */
export function compile(packet: string, options?: CompileOptions): string {
  const { text, usesUtilities } = decodePacked(packet);
  return usesUtilities ? compileXml(text, options) : compileNativeSvg(text, options);
}

export function compileDetailed(packet: string, options?: CompileOptions): CompileResult {
  return compileResult(() => compile(packet, options));
}
