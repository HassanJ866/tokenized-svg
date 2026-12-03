export interface UtilityFamily {
  readonly name: string;
  readonly category: string;
  readonly syntax: string;
  readonly description: string;
  readonly examples: readonly string[];
  readonly values?: readonly string[];
}

export function family(name: string, category: string, syntax: string, description: string,
  examples: readonly string[], values?: readonly string[]): UtilityFamily {
  return { name, category, syntax, description, examples, ...(values ? { values } : {}) };
}

export function presets(name: string, category: string, description: string, values: readonly string[],
  extraExamples: readonly string[] = []) {
  return family(name, category, `${name}-<preset>`, description,
    [...values.map(value => `${name}-${value}`), ...extraExamples], values);
}
