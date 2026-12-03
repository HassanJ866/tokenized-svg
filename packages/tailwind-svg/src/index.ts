import { compileResult, compileXml, type CompileOptions, type CompileResult } from './compiler.js';
import { decodePacked } from './packed.js';
import { isPacked } from './packed-format.js';

export type { CompileOptions, CompileResult, Preset, Rule, Utility, UtilityContext } from './compiler.js';
export { visualUtilities } from './manifest.js';
export { CompileError, type Diagnostic, type DiagnosticCode, type SourceLocation } from './diagnostics.js';
export { pack, unpack } from './packed.js';
export { isPacked } from './packed-format.js';

/** Compile utility SVG into sanitized, standalone SVG. */
export function compile(source: string, options?: CompileOptions): string {
  return compileXml(isPacked(source) ? decodePacked(source) : source, options);
}

export function compileDetailed(source: string, options?: CompileOptions): CompileResult {
  return compileResult(() => compile(source, options));
}
