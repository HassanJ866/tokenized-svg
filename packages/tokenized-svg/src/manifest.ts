import { family, presets, type UtilityFamily } from './catalog.js';
import { easings, transformMotions } from './motion.js';
import { visualFamilies } from './visual.js';
import { packedFormat } from './packed-format.js';

const geometry = [
  family('canvas', 'Geometry', 'canvas-<size|widthxheight>', 'Set SVG dimensions and viewBox.', ['canvas-512', 'canvas-720x480']),
  ...['center', 'center-x', 'center-y'].map(name =>
    family(name, 'Geometry', name, 'Center against the nearest SVG viewport.', [name])),
  ...['x', 'y', 'cx', 'cy', 'x1', 'y1', 'x2', 'y2', 'w', 'h', 'size', 'r', 'rx', 'ry', 'rounded'].map(name =>
    family(name, 'Geometry', `${name}-<length>`, 'Set an SVG coordinate or dimension in user units.', [`${name}-20`])),
  family('stroke', 'Paint', 'stroke-<color>', 'Set the stroke color.', ['stroke-[#e0d6ed]']),
  family('stroke-width', 'Paint', 'stroke-width-<length>', 'Set the stroke width.', ['stroke-width-2']),
  family('opacity', 'Paint', 'opacity-<percent>|opacity-[<0..1>]', 'Set opacity as a percentage or bracketed fraction.', ['opacity-65', 'opacity-[.65]']),
  ...[['translate', 'translate-[5,10]'], ['translate-x', 'translate-x-5'], ['translate-y', 'translate-y-5'],
    ['scale', 'scale-2'], ['rotate', 'rotate-[15,100,100]'], ['skew-x', 'skew-x-8'], ['skew-y', 'skew-y-5']]
    .map(([name, example]) => family(name, 'Transforms', `${name}-<number>|<tuple>`, 'Compose with the native transform in utility order.', [example])),
];
const motion = [
  presets('motion', 'Motion', 'Animate a transform or draw a stroked path.', [...transformMotions, 'draw', 'none']),
  family('motion-drift', 'Motion', 'motion-drift-[<x>,<y>]', 'Glide by a local offset and return to the starting position.', ['motion-drift-[18,-6]']),
  family('motion-duration', 'Motion', 'motion-duration-<100..30000>', 'Set the animation duration in milliseconds.', ['motion-duration-1800']),
  family('motion-delay', 'Motion', 'motion-delay-<0..10000>', 'Set the start delay in milliseconds.', ['motion-delay-100']),
  family('motion-repeat', 'Motion', 'motion-repeat-<1..10|loop>', 'Set a finite number of plays or loop explicitly.', ['motion-repeat-2', 'motion-repeat-loop']),
  presets('motion-ease', 'Motion', 'Set the timing curve.', easings),
  family('motion-origin', 'Motion', 'motion-origin-[<x>,<y>]', 'Set a local pivot in SVG user units.', ['motion-origin-[360,200]']),
];
const compact = [
  family('at', 'Compact geometry', 'at-<x>,<y>', 'Set two coordinates together.', ['at-360,200']),
  family('wh', 'Compact geometry', 'wh-<width>,<height>', 'Set width and height together.', ['wh-720,480']),
  family('dot', 'Compact geometry', 'dot-<cx>,<cy>,<r>', 'Place and size a circle.', ['dot-360,200,75']),
  family('box', 'Compact geometry', 'box-<x>,<y>,<w>,<h>[,<rx>]', 'Place and size a rectangle with optional corner rounding.', ['box-50,300,400,100,8']),
];
const named = Object.fromEntries(visualFamilies.filter(item => item.name === 'material' || item.name === 'shadow')
  .flatMap(item => item.values!.map(value => [value, `${item.name}-${value}`])));
const aliases = Object.freeze({
  ...named, tl: 'light-top-left', tr: 'light-top-right', bl: 'light-bottom-left', br: 'light-bottom-right',
  lt: 'light-top', lb: 'light-bottom', ll: 'light-left', lr: 'light-right',
} as Readonly<Record<string, string>>);
const prefixes = Object.freeze({
  m: 'material', l: 'light', t: 'texture', sh: 'shadow', g: 'gradient', rg: 'radial',
  f: 'fill', o: 'opacity', sw: 'stroke-width', a: 'motion', mv: 'motion-drift', ms: 'motion-duration',
  d: 'motion-delay', n: 'motion-repeat', e: 'motion-ease',
} as Readonly<Record<string, string>>);

const freezeFamilies = (families: readonly UtilityFamily[]) => Object.freeze(families.map(item => Object.freeze({
  ...item, examples: Object.freeze([...item.examples]), ...(item.values ? { values: Object.freeze([...item.values]) } : {}),
})));

export const utilityManifest = Object.freeze({
  schemaVersion: 1,
  packed: packedFormat,
  families: freezeFamilies([...geometry, ...visualFamilies, ...motion]),
  compact: Object.freeze({
    attribute: 'u',
    geometry: freezeFamilies(compact),
    aliases,
    prefixes,
  }),
});

export const utilityFamilyNames = new Set(utilityManifest.families.map(item => item.name));
export const compactFamilyNames = new Set(compact.map(item => item.name));
export const visualFamilyNames = new Set(visualFamilies.map(item => item.name));
export const motionFamilyNames = new Set(motion.map(item => item.name));

export function compactAlias(token: string) {
  if (Object.hasOwn(aliases, token)) return aliases[token];
  const separator = token.indexOf('-');
  if (separator <= 0) return token;
  const prefix = token.slice(0, separator);
  return Object.hasOwn(prefixes, prefix) ? prefixes[prefix] + token.slice(separator) : token;
}

export function groupUtilities(families: readonly UtilityFamily[]) {
  const groups = new Map<string, string[]>();
  for (const { category, examples } of families) {
    const list = groups.get(category);
    if (list) list.push(...examples);
    else groups.set(category, [...examples]);
  }
  return Array.from(groups, ([name, utilities]) => ({ name, utilities }));
}

export const visualUtilities = groupUtilities(visualFamilies);
