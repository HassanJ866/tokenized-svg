import { optimize } from 'svgo/browser';
import { canvas, center, lengthValue, numberValue, viewportFor, type Viewport } from './geometry.js';
import { applyVisual, color, visualRule, type Visual } from './visual.js';
import { parseDefinition, parseSvg, serialize, setAttribute, SVG_NS, walk, type Element } from './xml.js';
import { CompileError, withContext, type Diagnostic } from './diagnostics.js';
import { compactAlias, compactFamilyNames, motionFamilyNames, utilityFamilyNames, visualFamilyNames } from './manifest.js';
import { limits } from './limits.js';
import { motionRule, motionSheet, type Motion } from './motion.js';
import { stableHash, validateGraph } from './graph.js';

export { visualUtilities } from './manifest.js';
export { CompileError, type Diagnostic, type DiagnosticCode, type SourceLocation } from './diagnostics.js';

export interface UtilityContext {
  readonly tag: string;
  get(name: string): string | undefined;
  set(name: string, value: string | number): void;
  /** Register one validated SVG definition and return its generated ID. */
  define(markup: string): string;
}

export interface Utility {
  /** The last utility in a slot wins. Use a unique prefix for plugin-specific slots. */
  slot: string;
  apply(context: UtilityContext): void;
}

export interface Rule {
  match: string | RegExp;
  resolve(token: string, captures: readonly string[]): Utility | undefined;
}

export interface Preset {
  shortcuts?: Readonly<Record<string, string>>;
  rules?: readonly Rule[];
}

export interface CompileOptions extends Preset {
  presets?: readonly Preset[];
  /** Reject unknown classes. By default they are retained for existing SVG consumers. */
  strict?: boolean;
  /** Opt out of SVGO passes. Utility expansion and sanitization still run. */
  optimize?: boolean;
  /** Prefix generated definition IDs for inline embedding. */
  idPrefix?: string;
  /** Omit animation styles and retain the base pose. */
  motion?: 'enabled' | 'static';
}

export type CompileResult =
  | { ok: true; svg: string; diagnostics: readonly Diagnostic[] }
  | { ok: false; diagnostics: readonly [Diagnostic] };

type Plan = {
  element: Element;
  visual: Visual;
  motion: Motion;
  centers: Map<0 | 1, string>;
  transforms: string[];
  context: UtilityContext;
};
type Action = (plan: Plan) => void;
type Entry = [slot: string, action: Action];
type ResolvedAction = { apply: Action; token: string; plugin?: boolean };

function classTokens(source: string) {
  return source.match(/[^\s\[\]]+(?:\[[^\[\]]*\])?|[^\s]+/gu) ?? [];
}

function axisAttribute(tag: string, axis: 0 | 1) {
  return tag === 'circle' || tag === 'ellipse' ? (axis ? 'cy' : 'cx') : (axis ? 'y' : 'x');
}

function readToken(token: string) {
  const match = /^(.*?)\[(.*)\]$/su.exec(token);
  if (match) return { prefix: match[1].replace(/-$/u, ''), value: match[2].trim(), arbitrary: true };
  if (utilityFamilyNames.has(token) || compactFamilyNames.has(token)) return { prefix: token, value: '', arbitrary: false };
  for (let index = token.lastIndexOf('-'); index > 0; index = token.lastIndexOf('-', index - 1)) {
    const prefix = token.slice(0, index);
    if (utilityFamilyNames.has(prefix) || compactFamilyNames.has(prefix)) {
      return { prefix, value: token.slice(index + 1), arbitrary: false };
    }
  }
  return { prefix: '', value: '', arbitrary: false };
}

function transform(prefix: string, value: string) {
  const parts = value.split(',').map(part => numberValue(part.trim(), prefix));
  const validSizes = prefix === 'rotate' ? [1, 3] : ['translate', 'scale'].includes(prefix) ? [1, 2] : [1];
  if (!validSizes.includes(parts.length)) throw new Error(`Invalid parameter count for ${prefix}.`);
  if (prefix === 'translate-x') return `translate(${parts[0]} 0)`;
  if (prefix === 'translate-y') return `translate(0 ${parts[0]})`;
  if (prefix === 'skew-x') return `skewX(${parts[0]})`;
  if (prefix === 'skew-y') return `skewY(${parts[0]})`;
  return `${prefix}(${parts.join(' ')})`;
}

const lengths = {
  w: 'width', h: 'height', r: 'r', rx: 'rx', ry: 'ry',
  x1: 'x1', y1: 'y1', x2: 'x2', y2: 'y2', 'stroke-width': 'stroke-width',
} as const;
const signedLengths = ['x1', 'y1', 'x2', 'y2'];
const transforms = new Set(['translate', 'translate-x', 'translate-y', 'scale', 'rotate', 'skew-x', 'skew-y']);
const set = (name: string, value: string): Entry => [name, plan => plan.context.set(name, value)];

function compactGeometry(prefix: string, value: string, tag: string): Entry[] {
  const parts = value.split(',').map(part => part.trim());
  const attributes = prefix === 'dot' ? ['cx', 'cy', 'r'] : prefix === 'box' ? ['x', 'y', 'width', 'height', 'rx'] :
    prefix === 'at' ? [axisAttribute(tag, 0), axisAttribute(tag, 1)] : ['width', 'height'];
  const count = parts.length;
  if ((prefix === 'dot' && tag !== 'circle') || (prefix === 'box' && tag !== 'rect')) {
    throw new Error(`${prefix} is unsupported on <${tag}>.`);
  }
  if (count !== attributes.length && !(prefix === 'box' && count === 4)) {
    throw new Error(`Invalid parameter count for ${prefix}.`);
  }
  return parts.map((part, index) => {
    const attribute = attributes[index];
    return set(attribute, lengthValue(part, prefix, !['x', 'y', 'cx', 'cy'].includes(attribute)));
  });
}

function core(token: string, element: Element, compact: boolean): Entry[] | undefined {
  const { prefix, value, arbitrary } = readToken(token);
  if (compact && compactFamilyNames.has(prefix)) return compactGeometry(prefix, value, element.tag);
  if (token === 'center' || token === 'center-x' || token === 'center-y') {
    const axes: (0 | 1)[] = token === 'center' ? [0, 1] : token === 'center-x' ? [0] : [1];
    return axes.map(axis => [axisAttribute(element.tag, axis), plan => {
      plan.centers.set(axis, axisAttribute(element.tag, axis));
    }]);
  }
  if (prefix === 'canvas') return [['canvas', plan => canvas(plan.element, value)]];
  if (prefix === 'x' || prefix === 'y' || prefix === 'cx' || prefix === 'cy') {
    const axis = prefix.endsWith('x') ? 0 : 1;
    const name = prefix.length === 1 ? axisAttribute(element.tag, axis) : prefix;
    return [set(name, lengthValue(value, prefix))];
  }
  if (Object.hasOwn(lengths, prefix)) {
    return [set(lengths[prefix as keyof typeof lengths], lengthValue(value, prefix, !signedLengths.includes(prefix)))];
  }
  if (prefix === 'size') {
    const dimension = lengthValue(value, prefix, true);
    return [set('width', dimension), set('height', dimension)];
  }
  if (prefix === 'rounded') return [set('rx', lengthValue(value, prefix, true))];
  if (prefix === 'stroke') return [set('stroke', color(value))];
  if (prefix === 'opacity') {
    const opacity = Number(numberValue(value, prefix, 0, arbitrary ? 1 : 100));
    return [set('opacity', String(arbitrary ? opacity : opacity / 100))];
  }
  if (transforms.has(prefix)) {
    const operation = transform(prefix, value);
    return [[prefix, plan => { plan.transforms.push(operation); }]];
  }
  if (visualFamilyNames.has(prefix)) {
    const visual = visualRule(prefix, value, arbitrary);
    if (visual) return [[Object.keys(visual)[0], plan => { Object.assign(plan.visual, visual); }]];
  }
  if (motionFamilyNames.has(prefix)) {
    const motion = motionRule(prefix, value);
    if (motion) return Object.entries(motion).map(([field, setting]) =>
      [`motion.${field}`, plan => { Object.assign(plan.motion, { [field]: setting }); }]);
  }
}

function definitionRegistry(ids: Set<string>, prefix: string) {
  const elements: Element[] = [];
  const rawIds = new Map<string, string>();
  const canonicalIds = new Map<string, string>();
  let nodeCount = 0;
  let markupLength = 0;
  const define = (markup: string) => {
    const cached = rawIds.get(markup);
    if (cached) return cached;
    const element = parseDefinition(markup);
    let nodes = 0;
    walk(element, child => {
      nodes++;
      child.attrs = Object.fromEntries(Object.entries(child.attrs).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
    });
    const key = serialize(element);
    let id = canonicalIds.get(key);
    if (!id) {
      nodeCount += nodes;
      markupLength += key.length;
      if (elements.length >= limits.generatedDefinitions || nodeCount > limits.generatedNodes || markupLength > limits.outputCodeUnits) {
        throw new CompileError('resource_limit', 'SVG exceeds its generated definition budget.');
      }
      const base = `${prefix}-${stableHash(key)}`;
      id = base;
      let suffix = 2;
      while (ids.has(id)) id = `${base}-${suffix++}`;
      ids.add(id);
      element.attrs.id = id;
      elements.push(element);
      canonicalIds.set(key, id);
    }
    rawIds.set(markup, id);
    return id;
  };
  return { elements, define };
}

function resolveClasses(element: Element, options: CompileOptions, shortcuts: Map<string, string>, rules: Rule[],
  budget: { visits: number }) {
  const actions = new Map<string, ResolvedAction>();
  const unknown: string[] = [];
  let visits = 0;
  function resolve(token: string, seen: readonly string[], compact: boolean) {
    if (++visits > limits.tokenVisitsPerElement || ++budget.visits > limits.tokenVisitsPerDocument ||
        seen.length >= limits.shortcutDepth) throw new CompileError('resource_limit', 'Utility expansion exceeds its limit.');
    const shortcut = shortcuts.get(token);
    if (shortcut !== undefined) {
      if (seen.includes(token)) throw new Error(`Cyclic shortcut: ${[...seen, token].join(' → ')}.`);
      for (const part of classTokens(shortcut)) resolve(part, [...seen, token], compact);
      return;
    }
    for (const rule of rules) {
      const captures = typeof rule.match === 'string' ? (rule.match === token ? [token] : null) :
        new RegExp(rule.match.source, rule.match.flags.replace(/[gy]/gu, '')).exec(token);
      if (captures?.[0] !== token) continue;
      let utility: Utility | undefined;
      try { utility = rule.resolve(token, captures.slice(1)); }
      catch (error) { throw withContext(error, 'plugin_error'); }
      if (!utility) continue;
      actions.delete(utility.slot);
      actions.set(utility.slot, { apply: plan => utility.apply(plan.context), token, plugin: true });
      return;
    }
    const entries = core(compact ? compactAlias(token) : token, element, compact);
    if (entries) {
      for (const [slot, action] of entries) {
        actions.delete(slot);
        actions.set(slot, { apply: action, token: seen[0] ?? token });
      }
    } else {
      if (options.strict || seen.length || compact) {
        throw new CompileError('unknown_utility', `Unknown utility "${token}".`, { utility: token });
      }
      unknown.push(token);
    }
  }
  for (const attribute of ['class', 'u']) {
    for (const token of classTokens(element.attrs[attribute] ?? '')) {
      try {
        resolve(token, [], attribute === 'u');
      } catch (error) {
        throw withContext(error, 'invalid_utility', { utility: token }, `Utility "${token}": `);
      }
    }
  }
  delete element.attrs.u;
  if (unknown.length) element.attrs.class = unknown.join(' ');
  else delete element.attrs.class;
  return actions.values();
}

/** Compile utility SVG into sanitized, standalone SVG. */
export function compile(source: string, options: CompileOptions = {}): string {
  const root = parseSvg(source);
  const prefix = options.idPrefix ?? 'tsvg';
  if (!/^[a-zA-Z_][\w.-]*$/u.test(prefix) || prefix.length > 64) {
    throw new CompileError('invalid_option', 'Invalid generated ID prefix.');
  }
  if (options.motion !== undefined && options.motion !== 'enabled' && options.motion !== 'static') {
    throw new CompileError('invalid_option', 'motion expects "enabled" or "static".');
  }
  const ids = new Set<string>();
  walk(root, element => {
    const id = element.attrs.id;
    if (!id) return;
    if (ids.has(id)) throw new CompileError('duplicate_id', `Duplicate SVG ID "${id}".`,
      { objectId: id, element: element.tag, location: element.location });
    ids.add(id);
  });
  const { elements: definitions, define } = definitionRegistry(ids, prefix);
  const motion = motionSheet(prefix.includes('.') ? `${prefix.replace(/\./gu, '-')}-${stableHash(prefix)}` : prefix,
    options.motion !== 'static');
  const budget = { visits: 0 };
  const presets = [...(options.presets ?? []), options];
  const shortcuts = new Map(presets.flatMap(preset => Object.entries(preset.shortcuts ?? {})));
  const rules = presets.flatMap(preset => [...(preset.rules ?? [])]).reverse();
  const context = (element: Element) => ({ objectId: element.attrs.id, element: element.tag, location: element.location });
  function visit(element: Element, inherited?: Viewport) {
    try {
      if (element.attrs.class !== undefined || element.attrs.u !== undefined) {
        const plan: Plan = {
          element, visual: {}, motion: {}, centers: new Map(), transforms: [],
          context: {
            tag: element.tag,
            get: name => element.attrs[name],
            set: (name, value) => {
              if (name === 'id') throw new Error('Utilities cannot change semantic IDs.');
              if (name === 'u') throw new Error('Utilities cannot write a compact source attribute.');
              setAttribute(element, name, String(value));
            },
            define,
          },
        };
        for (const { apply, token, plugin } of resolveClasses(element, options, shortcuts, rules, budget)) {
          try { apply(plan); }
          catch (error) { throw withContext(error, plugin ? 'plugin_error' : 'invalid_utility', { utility: token }); }
        }
        for (const [axis, attr] of plan.centers) center(element, axis, attr, inherited);
        if (plan.transforms.length) {
          setAttribute(element, 'transform', [element.attrs.transform, ...plan.transforms].filter(Boolean).join(' '));
        }
        applyVisual(element, plan.visual, define);
        motion.apply(element, plan.motion, inherited);
      }
    } catch (error) {
      const label = element.attrs.id ? `#${element.attrs.id}` : '';
      throw withContext(error, 'invalid_utility', context(element), `<${element.tag}${label}>: `);
    }
    const viewport = viewportFor(element, inherited);
    for (const child of element.children) {
      if (typeof child !== 'string') visit(child, viewport);
    }
  }
  visit(root);
  if (definitions.length) root.children.unshift({ tag: 'defs', attrs: {}, children: definitions });
  const stylesheet = motion.style();
  if (stylesheet) root.children.unshift(stylesheet);
  root.attrs.xmlns = SVG_NS;
  walk(root, node => {
    if (node.attrs['xlink:href']) root.attrs['xmlns:xlink'] = 'http://www.w3.org/1999/xlink';
  });
  validateGraph(root);
  const svg = serialize(root);
  if (svg.length > limits.outputCodeUnits) throw new CompileError('resource_limit', 'Compiled SVG exceeds its output size budget.');
  return options.optimize === false ? svg : optimize(svg, { plugins: ['convertColors', 'sortAttrs'] }).data;
}

export function compileDetailed(source: string, options: CompileOptions = {}): CompileResult {
  try { return { ok: true, svg: compile(source, options), diagnostics: [] }; }
  catch (error) { return { ok: false, diagnostics: [withContext(error, 'invalid_xml').diagnostic] }; }
}
