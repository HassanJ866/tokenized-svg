import { CompileError } from './diagnostics.js';
import { numberValue, scalar, type Viewport } from './geometry.js';
import { stableHash } from './graph.js';
import { limits } from './limits.js';
import { type Element } from './xml.js';

export const transformMotions = ['float', 'spin', 'sway', 'pulse', 'bounce'] as const;
export const easings = ['linear', 'in', 'out', 'in-out'] as const;
type TransformMotion = typeof transformMotions[number];
type Easing = typeof easings[number];
type Vector = readonly [number, number];

export interface Motion {
  transform?: TransformMotion | Vector;
  draw?: boolean;
  duration?: number;
  delay?: number;
  repeat?: number | 'loop';
  easing?: Easing;
  origin?: Vector;
}

function integer(value: string, label: string, min: number, max: number) {
  const parsed = Number(numberValue(value, label, min, max));
  if (!Number.isInteger(parsed)) throw new Error(`${label} expects an integer.`);
  return parsed;
}

function vector(value: string, label: string): Vector {
  const coordinates = value.split(',');
  if (coordinates.length !== 2) throw new Error(`${label} expects x,y.`);
  return [Number(numberValue(coordinates[0].trim(), label)), Number(numberValue(coordinates[1].trim(), label))];
}

export function motionRule(family: string, value: string): Partial<Motion> | undefined {
  switch (family) {
    case 'motion':
      if (value === 'draw') return { draw: true };
      if (value === 'none') return { transform: undefined, draw: false };
      if (transformMotions.includes(value as TransformMotion)) return { transform: value as TransformMotion };
      throw new Error(`motion expects ${transformMotions.join(', ')}, draw, or none.`);
    case 'motion-drift': return { transform: vector(value, family) };
    case 'motion-duration': return { duration: integer(value, family, 100, 30_000) };
    case 'motion-delay': return { delay: integer(value, family, 0, 10_000) };
    case 'motion-repeat': return { repeat: value === 'loop' ? value : integer(value, family, 1, 10) };
    case 'motion-ease':
      if (!easings.includes(value as Easing)) throw new Error(`motion-ease expects ${easings.join(', ')}.`);
      return { easing: value as Easing };
    case 'motion-origin': return { origin: vector(value, family) };
  }
}

const targets = new Set('g use image circle ellipse rect path polygon polyline line text'.split(' '));
const amount = { float: 14, bounce: 20 };

function around(x: number, y: number, operation: string) {
  return `translate(${x}px,${y}px) ${operation} translate(${-x}px,${-y}px)`;
}

function cssTransform(source: string | undefined) {
  if (!source?.trim() || source.trim() === 'none') return '';
  const operations = [];
  let end = 0;
  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/u;
  const invalid = () => new Error('Motion requires a valid native SVG transform list.');
  for (const match of source.matchAll(/([A-Za-z]+)\s*\(([^()]*)\)/gu)) {
    if (!/^[\s,]*$/u.test(source.slice(end, match.index))) throw invalid();
    end = match.index + match[0].length;
    const [, name, argumentList] = match;
    const argumentsText = argumentList.trim().split(/\s*,\s*|\s+/u);
    const values = argumentsText.map(Number);
    if (!argumentsText.every(arg => numeric.test(arg)) || !values.every(Number.isFinite)) throw invalid();
    const [a, b, c] = values;
    const count = values.length;
    if (name === 'matrix' && count === 6) operations.push(`matrix(${values.join(',')})`);
    else if (name === 'translate' && count <= 2) operations.push(`translate(${a}px,${b ?? 0}px)`);
    else if (name === 'scale' && count <= 2) operations.push(`scale(${values.join(',')})`);
    else if (name === 'rotate' && count === 1) operations.push(`rotate(${a}deg)`);
    else if (name === 'rotate' && count === 3) operations.push(around(b, c, `rotate(${a}deg)`));
    else if ((name === 'skewX' || name === 'skewY') && count === 1) operations.push(`${name}(${a}deg)`);
    else throw invalid();
  }
  if (!operations.length || !/^\s*$/u.test(source.slice(end))) throw invalid();
  return operations.join(' ');
}

function pivot(element: Element, viewport?: Viewport): Vector {
  const native = (name: string) => {
    const value = element.attrs[name] ?? '0';
    const units = value.replace(/px$/u, '');
    return scalar.test(units) && Number.isFinite(Number(units)) ? Number(units) : undefined;
  };
  if (element.tag === 'circle' || element.tag === 'ellipse') {
    const x = native('cx');
    const y = native('cy');
    if (x !== undefined && y !== undefined) return [x, y];
  }
  if (element.tag === 'rect' || element.tag === 'image') {
    const x = native('x');
    const y = native('y');
    const width = native('width');
    const height = native('height');
    if (x !== undefined && y !== undefined && width !== undefined && height !== undefined) {
      return [x + width / 2, y + height / 2];
    }
  }
  if (viewport) return [viewport[0] + viewport[2] / 2, viewport[1] + viewport[3] / 2];
  throw new Error('A pivoted motion requires a numeric viewport or motion-origin-[x,y].');
}

function transformFrames(kind: TransformMotion | Vector, element: Element, motion: Motion, viewport?: Viewport) {
  if (typeof kind !== 'string') {
    const [x, y] = kind;
    return `0%,100%{transform:translate(0px,0px)}50%{transform:translate(${x}px,${y}px)}`;
  }
  if (kind === 'float' || kind === 'bounce') {
    const zero = 'transform:translateY(0px)';
    return `0%,100%{${zero}}${kind === 'float' ? '50%' : '40%'}{transform:translateY(-${amount[kind]}px)}`;
  }
  const [x, y] = motion.origin ?? pivot(element, viewport);
  const transform = (effect: string) => `transform:${around(x, y, effect)}`;
  if (kind === 'spin') return `from{${transform('rotate(0deg)')}}to{${transform('rotate(360deg)')}}`;
  const [neutral, changed] = kind === 'pulse' ? ['scale(1)', 'scale(1.06)'] : ['rotate(0deg)', 'rotate(5deg)'];
  return `0%,100%{${transform(neutral)}}50%{${transform(changed)}}`;
}

export function motionSheet(prefix: string, renderMotion: boolean) {
  const keyframes = new Map<string, string>();
  const declarations = new Map<string, string>();
  const identifiers = new Set<string>();
  function idFor(kind: string, body: string) {
    const base = `${prefix}-${kind}-${stableHash(body)}`;
    let id = base;
    let suffix = 2;
    while (identifiers.has(id)) id = `${base}-${suffix++}`;
    identifiers.add(id);
    return id;
  }
  function keyframe(body: string) {
    let name = keyframes.get(body);
    if (!name) {
      name = idFor('kf', body);
      keyframes.set(body, name);
    }
    return name;
  }
  function apply(element: Element, motion: Motion, viewport?: Viewport) {
    if (!motion.transform && !motion.draw) return;
    if (!targets.has(element.tag)) throw new Error(`Motion is unsupported on <${element.tag}>.`);
    if (motion.draw && (element.tag !== 'path' || !element.attrs.stroke || element.attrs.stroke === 'none' ||
        ['pathLength', 'stroke-dasharray', 'stroke-dashoffset'].some(name => element.attrs[name] !== undefined) ||
        /(?:^|;)\s*stroke(?:-dash(?:array|offset))?\s*:/iu.test(element.attrs.style ?? ''))) {
      throw new Error('motion-draw requires a path with an explicit stroke and no existing dash pattern or pathLength.');
    }
    const frames = motion.transform ? transformFrames(motion.transform, element, motion, viewport) : undefined;
    // WebKit's additive CSS animation needs a CSS underlying value. The presentation
    // attribute remains in the markup for static and reduced-motion rendering.
    const base = motion.transform ? cssTransform(element.attrs.transform) : '';
    if (!renderMotion) return;
    const repeat = motion.repeat === 'loop' ? 'infinite' : motion.repeat ?? 1;
    const timing = `${motion.duration ?? 1200}ms ${motion.easing === 'linear' || (!motion.easing && motion.transform === 'spin')
      ? 'linear' : `ease-${motion.easing ?? 'in-out'}`} ${motion.delay ?? 0}ms ${repeat} both`;
    const animations: string[] = [];
    const composite: string[] = [];
    if (frames) {
      animations.push(`${keyframe(frames)} ${timing}`);
      composite.push('add');
    }
    if (motion.draw) {
      element.attrs.pathLength = '1';
      animations.push(`${keyframe('from{stroke-dashoffset:1px}to{stroke-dashoffset:0px}')} ${timing}`);
      composite.push('replace');
    }
    const css = `${base ? `transform:${base};` : ''}animation:${animations.join(',')};animation-composition:${composite.join(',')}${motion.draw ? ';stroke-dasharray:1px' : ''}`;
    let id = declarations.get(css);
    if (!id) {
      if (declarations.size >= limits.motionGroups) {
        throw new CompileError('resource_limit', 'SVG exceeds its distinct motion group budget.');
      }
      id = idFor('motion', css);
      declarations.set(css, id);
    }
    element.attrs['data-tsvg-motion'] = id;
  }

  function style(): Element | undefined {
    if (!declarations.size) return;
    const rules = Array.from(declarations, ([css, id]) => `[data-tsvg-motion="${id}"]{${css}}`).join('');
    const frames = Array.from(keyframes, ([body, name]) => `@keyframes ${name}{${body}}`).join('');
    const css = `@media(prefers-reduced-motion:no-preference){@supports(animation-composition:add){${frames}${rules}}}`;
    return { tag: 'style', attrs: {}, children: [css] };
  }
  return { apply, style };
}
