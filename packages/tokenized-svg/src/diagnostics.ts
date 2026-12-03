export type DiagnosticCode =
  | 'invalid_xml'
  | 'invalid_packed'
  | 'unsupported_svg'
  | 'resource_limit'
  | 'invalid_option'
  | 'duplicate_id'
  | 'reference_cycle'
  | 'unknown_utility'
  | 'invalid_utility'
  | 'plugin_error';

export interface SourceLocation {
  /** One-based line and column in the input XML. */
  line: number;
  column: number;
}

export interface Diagnostic {
  severity: 'error';
  code: DiagnosticCode;
  message: string;
  location?: SourceLocation;
  objectId?: string;
  element?: string;
  utility?: string;
}

type Context = Omit<Diagnostic, 'code' | 'message' | 'severity'>;

export class CompileError extends Error {
  readonly diagnostic: Diagnostic;

  constructor(code: DiagnosticCode, message: string, context: Context = {}) {
    super(message);
    this.name = 'CompileError';
    this.diagnostic = { severity: 'error', code, message, ...context };
  }
}

export function withContext(error: unknown, fallback: DiagnosticCode, context: Context = {}, prefix = '') {
  const { code = fallback, message = error instanceof Error ? error.message : String(error), ...fields } =
    error instanceof CompileError ? error.diagnostic : {};
  return new CompileError(code, prefix + message, { ...context, ...fields });
}
