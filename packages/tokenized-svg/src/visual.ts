import { numberValue } from './geometry.js';
import { escapeAttribute, setAttribute, type Element } from './xml.js';
import { family, presets } from './catalog.js';

type Stop = [offset: number, color: string, opacity?: number];
const highlights = ['gloss', 'rim', 'softbox', 'strip', 'none'] as const;
const bevels = ['soft', 'hard', 'none'] as const;
const occlusions = ['contact', 'none'] as const;
type Highlight = typeof highlights[number];
type Surface = { stops: Stop[]; radial?: boolean; texture?: Texture; sheen?: Highlight };
const materials = {
  gold: { stops: [[0, '#58300f'], [0.12, '#a76823'], [0.28, '#f2ce76'], [0.38, '#fff0b0'], [0.49, '#c48932'], [0.57, '#8a4716'], [0.76, '#ebbc60'], [0.89, '#be8131'], [1, '#633312']] },
  metal: { stops: [[0, '#35434f'], [0.17, '#788c99'], [0.33, '#dde6ea'], [0.46, '#95a6b0'], [0.54, '#4b5964'], [0.73, '#aebcc6'], [0.9, '#667887'], [1, '#323d49']], texture: 'brushed' },
  copper: { stops: [[0, '#48221b'], [0.17, '#a4573c'], [0.35, '#ffd6aa'], [0.47, '#c77852'], [0.55, '#743a2a'], [0.74, '#e8966a'], [1, '#572c20']], texture: 'brushed' },
  chrome: { stops: [[0, '#141923'], [0.2, '#8094ad'], [0.42, '#f6fcff'], [0.49, '#bec8cf'], [0.5, '#263242'], [0.63, '#465366'], [0.84, '#d2e4fa'], [1, '#3f4f68']] },
  glass: { stops: [[0, '#f2ffff', 0.85], [0.22, '#a8ebff', 0.35], [0.56, '#5e90d3', 0.16], [0.78, '#254771', 0.34], [0.94, '#83cbff', 0.61], [1, '#d0efff', 0.84]], radial: true, sheen: 'rim' },
  wood: { stops: [[0, '#b57847'], [0.4, '#a4633c'], [0.75, '#77432a'], [1, '#4d2a1c']], texture: 'wood' },
  leather: { stops: [[0, '#a35f48'], [0.46, '#713a30'], [0.85, '#4a2421'], [1, '#391c19']], texture: 'leather' },
  fabric: { stops: [[0, '#6d83a7'], [0.49, '#41516f'], [1, '#222a42']], texture: 'fabric' },
  ceramic: { stops: [[0, '#f7fff0'], [0.24, '#cbe7d4'], [0.62, '#79a7a5'], [0.86, '#3d6872'], [1, '#88afb5']], radial: true, sheen: 'gloss' },
  obsidian: { stops: [[0, '#626a7b'], [0.25, '#32394d'], [0.55, '#171b29'], [0.83, '#090b14'], [1, '#39394b']], radial: true },
  satin: { stops: [[0, '#3a254a'], [.18, '#98739f'], [.35, '#f4c9d6'], [.49, '#ac77a4'], [.67, '#5e4169'], [.82, '#be8eae'], [1, '#4b3157']], sheen: 'softbox' },
  enamel: { stops: [[0, '#eafff6'], [.22, '#9de5c9'], [.58, '#328978'], [.84, '#19585d'], [1, '#48a899']], radial: true, sheen: 'softbox' },
  marble: { stops: [[0, '#fcf2dc'], [.28, '#e4dac7'], [.58, '#cbc8c7'], [1, '#a3a2a3']], texture: 'veining' },
  rubber: { stops: [[0, '#555761'], [.36, '#323542'], [.72, '#1b1e2b'], [1, '#12131b']], radial: true, texture: 'pebbled' },
  opal: { stops: [[0, '#fdfbf4'], [.19, '#b8f1e4'], [.36, '#a2b9ec'], [.52, '#e5c1e0'], [.7, '#c2eadb'], [.87, '#8a92bf'], [1, '#d7e8eb']], radial: true, texture: 'haze', sheen: 'rim' },
  'anodized-metal': { stops: [[0, '#102a3c'], [.16, '#36566f'], [.31, '#9dc2c7'], [.46, '#608698'], [.54, '#264f6a'], [.72, '#8bbdc5'], [1, '#183a53']], texture: 'brushed', sheen: 'strip' },
} satisfies Record<string, Surface>;
type Material = keyof typeof materials;

const lights = {
  'top-left': [0, 0, 100, 100, 225],
  'top-right': [100, 0, 0, 100, 315],
  'bottom-left': [0, 100, 100, 0, 135],
  'bottom-right': [100, 100, 0, 0, 45],
  top: [50, 0, 50, 100, 270],
  left: [0, 50, 100, 50, 180],
  right: [100, 50, 0, 50, 0],
  bottom: [50, 100, 50, 0, 90],
} as const;
type Light = keyof typeof lights;

const gradients = {
  midnight: { stops: [[0, '#26354c'], [0.5, '#151c32'], [1, '#0a0c19']] },
  dusk: { stops: [[0, '#385078'], [0.39, '#685785'], [0.7, '#c4828c'], [1, '#f5bc91']] },
  pearl: { stops: [[0, '#f9fff9'], [0.38, '#d4d7f0'], [0.76, '#a0aac5'], [1, '#5c6e96']], radial: true },
  lagoon: { stops: [[0, '#b0ffe4'], [0.42, '#389eae'], [0.77, '#24597d'], [1, '#192944']], radial: true },
} satisfies Record<string, Surface>;

const textures = {
  grain: { frequency: '.67', octaves: 3, contrast: 0.32 },
  brushed: { frequency: '.019 .83', octaves: 2, contrast: 0.38 },
  wood: { frequency: '.018 .19', octaves: 3, contrast: 0.64 },
  leather: { frequency: '.34', octaves: 3, contrast: 0.56, turbulence: true },
  fabric: { frequency: '.52 .61', octaves: 2, contrast: 0.34, pattern: 'weave' },
  stone: { frequency: '.035 .057', octaves: 4, contrast: 0.59, turbulence: true },
  paper: { frequency: '.38 .54', octaves: 3, contrast: 0.42 },
  veining: { frequency: '.018 .075', octaves: 3, contrast: 0.77 },
  pebbled: { frequency: '.26 .31', octaves: 3, contrast: 0.54, turbulence: true },
  haze: { frequency: '.011 .021', octaves: 3, contrast: 0.29 },
} satisfies Record<string, { frequency: string; octaves: number; contrast: number; turbulence?: boolean; pattern?: 'weave' }>;
type Texture = keyof typeof textures;
const textureBases: Record<Texture, string> = {
  grain: '#828384', brushed: '#929ca6', wood: '#a66a42', leather: '#824939',
  fabric: '#4d5d7b', stone: '#8b9098', paper: '#e1d6b7',
  veining: '#ddd2bf', pebbled: '#444954', haze: '#9aa5c0',
};

const patterns = {
  dots: [8, '<circle cx="2" cy="2" r="1" fill="#121522" opacity=".27"/>'],
  grid: [16, '<path d="M0 16V0H16" fill="none" stroke="#fff" opacity=".2"/>'],
  weave: [4, '<path d="M0 .5H4M0 2.5H4" stroke="#fff" opacity=".19"/><path d="M.5 0V4M2.5 0V4" stroke="#070815" opacity=".25"/>'],
} as const;
type Pattern = keyof typeof patterns;
const shadows = {
  soft: [11, 6, 0.36], hard: [6, 1, 0.6], ambient: [0, 14, 0.43],
  contact: [3, 2.5, 0.53], lift: [20, 10, 0.45], inset: [3, 3, 0.5],
} as const;
const masks = ['fade-t', 'fade-r', 'fade-b', 'fade-l', 'vignette'] as const;
const clips = ['circle', 'round', 'diamond'] as const;
const blends = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'soft-light'] as const;
const colorNames: Readonly<Record<string, string>> = {
  white: '#fff', black: '#000', red: '#e84e4e', blue: '#4b8bef', green: '#3bbf86',
  slate: '#34435a', ink: '#101522', snow: '#edf2f8', amber: '#efb64f', none: 'none', current: 'currentColor',
};
const cssColors = new Set((
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet ' +
  'brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan ' +
  'darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen ' +
  'darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey ' +
  'darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite ' +
  'forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink ' +
  'indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral ' +
  'lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen ' +
  'lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta ' +
  'maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue ' +
  'mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin ' +
  'navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen ' +
  'paleturquoise palevioletred papayawhipp peachpuff peru pink plum powderblue purple rebeccapurple ' +
  'red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue ' +
  'slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet ' +
  'wheat white whitesmoke yellow yellowgreen transparent currentcolor'
).split(' '));

export type Paint = { kind: 'solid'; value: string } | { kind: 'material'; name: Material } |
  { kind: 'gradient'; surface: Surface };
type Reference = { ref: string };
export interface Visual {
  paint?: Paint;
  texture?: Texture | 'none';
  pattern?: Pattern;
  light?: Light;
  highlight?: Highlight;
  roughness?: number;
  bevel?: typeof bevels[number];
  occlusion?: typeof occlusions[number];
  shadow?: keyof typeof shadows;
  mask?: typeof masks[number] | Reference;
  clip?: typeof clips[number] | Reference;
  blend?: typeof blends[number];
  filter?: Reference;
  blur?: string;
  glow?: string;
  warp?: string;
  saturation?: string;
  seed?: string;
}

function isKey<T extends object>(table: T, key: string): key is keyof T & string {
  return Object.hasOwn(table, key);
}

function choice<T extends string>(options: readonly T[], value: string, prefix: string): T {
  if (!options.includes(value as T)) throw new Error(`${prefix} expects ${options.join(', ')}.`);
  return value as T;
}

function key<T extends object>(table: T, value: string, prefix: string) {
  if (!isKey(table, value)) throw new Error(`${prefix} expects ${Object.keys(table).join(', ')}.`);
  return value;
}

export function color(value: string) {
  if (Object.hasOwn(colorNames, value)) return colorNames[value];
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/iu.test(value) ||
      cssColors.has(value.toLowerCase()) ||
      /^(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch))\([-\d+.,% /]+\)$/iu.test(value)) return value;
  throw new Error(`Invalid color "${value}".`);
}

function gradient(value: string, radial: boolean): Surface {
  if (isKey(gradients, value)) return { ...gradients[value], ...(radial ? { radial } : {}) };
  const colors = value.split(value.includes('|') ? '|' : ',').map(part => color(part.trim()));
  if (colors.length < 2 || colors.length > 12) throw new Error('A custom gradient needs two to twelve colors.');
  return { radial, stops: colors.map((paint, i) => [i / (colors.length - 1), paint]) };
}

function reference(value: string) {
  const ref = value.replace(/^#/u, '');
  if (!/^[\w.:-]+$/u.test(ref)) throw new Error('Expected a local SVG ID.');
  return { ref };
}

export function visualRule(prefix: string, value: string, arbitrary: boolean): Partial<Visual> | undefined {
  switch (prefix) {
    case 'fill': return { paint: { kind: 'solid', value: color(value) } };
    case 'material': return { paint: { kind: 'material', name: key(materials, value, prefix) } };
    case 'gradient': return { paint: { kind: 'gradient', surface: gradient(value, false) } };
    case 'radial': return { paint: { kind: 'gradient', surface: gradient(value, true) } };
    case 'light': return { light: key(lights, value, prefix) };
    case 'texture': return { texture: value === 'none' ? value : key(textures, value, prefix) };
    case 'pattern': return { pattern: key(patterns, value, prefix) };
    case 'highlight': return { highlight: choice(highlights, value, prefix) };
    case 'roughness': return { roughness: Number(numberValue(value, prefix, 0, 100)) };
    case 'bevel': return { bevel: choice(bevels, value, prefix) };
    case 'occlusion': return { occlusion: choice(occlusions, value, prefix) };
    case 'shadow': return { shadow: key(shadows, value, prefix) };
    case 'mask': return { mask: arbitrary ? reference(value) : choice(masks, value, prefix) };
    case 'clip': return { clip: arbitrary ? reference(value) : choice(clips, value, prefix) };
    case 'blend': return { blend: choice(blends, value, prefix) };
    case 'filter': return arbitrary ? { filter: reference(value) } : undefined;
    case 'blur': return { blur: numberValue(value, prefix, 0, 80) };
    case 'glow': return { glow: arbitrary ? color(value) : (value === 'soft' ? '#9aafff' : color(value)) };
    case 'warp': return { warp: numberValue(value, prefix, 0, 80) };
    case 'saturate': return { saturation: String(Number(numberValue(value, prefix, 0, 400)) / 100) };
    case 'seed': {
      const seed = numberValue(value, prefix, 1, 65535);
      if (!Number.isInteger(Number(seed))) throw new Error('seed expects an integer.');
      return { seed };
    }
    default: return undefined;
  }
}

export const visualFamilies = [
  presets('material', 'Materials', 'Paint a surface and supply its default texture and sheen.', Object.keys(materials)),
  family('fill', 'Paint', 'fill-<color>', 'Set the fill color.', ['fill-[#241f36]', 'fill-none']),
  presets('gradient', 'Paint', 'Paint a gradient preset or a ramp with up to 12 colors.', Object.keys(gradients), ['gradient-[#4647a8,#f0ad9a]']),
  presets('radial', 'Paint', 'Paint a radial ramp or preset.', Object.keys(gradients), ['radial-[#f8f2cd,#3a457e]']),
  presets('texture', 'Textures', 'Apply a seeded surface texture independently of paint.', [...Object.keys(textures), 'none']),
  presets('pattern', 'Textures', 'Use a vector fill or overlay tile.', Object.keys(patterns)),
  family('seed', 'Textures', 'seed-<1..65535>', 'Set the procedural noise seed.', ['seed-12']),
  presets('light', 'Lighting', 'Aim gradients, highlights, and directional shadows.', Object.keys(lights)),
  presets('highlight', 'Lighting', 'Choose the specular or rim treatment.', highlights),
  family('roughness', 'Lighting', 'roughness-<0..100>', 'Control highlight width and intensity from polished to matte.', ['roughness-32']),
  presets('bevel', 'Depth', 'Add a raised edge with its own light and shade.', bevels),
  presets('occlusion', 'Depth', 'Add a tight, soft contact shadow.', occlusions),
  presets('shadow', 'Depth', 'Apply a shadow preset.', Object.keys(shadows)),
  presets('mask', 'Compositing', 'Apply a mask preset or reference a local mask ID.', masks, ['mask-[local-id]']),
  presets('clip', 'Compositing', 'Clip a silhouette or reference a local clipPath ID.', clips, ['clip-[local-id]']),
  presets('blend', 'Compositing', 'Set the blend operation.', blends),
  family('filter', 'Effects', 'filter-[local-id]', 'Use an authored filter in place of generated filter stages.', ['filter-[local-id]']),
  family('blur', 'Effects', 'blur-<0..80>', 'Blur the surface in SVG user units.', ['blur-4']),
  family('glow', 'Effects', 'glow-<color|soft>', 'Add a tinted outer glow.', ['glow-soft', 'glow-[#9ab8ff]']),
  family('warp', 'Effects', 'warp-<0..80>', 'Displace by procedural noise in SVG user units.', ['warp-4']),
  family('saturate', 'Effects', 'saturate-<0..400>', 'Adjust saturation as a percentage.', ['saturate-120']),
] as const;

const url = (id: string) => `url(#${id})`;
type Define = (markup: string) => string;

function gradientMarkup(surface: Surface, light: Light) {
  const [x1, y1, x2, y2] = lights[light];
  const body = surface.stops.map(([offset, paint, opacity]) => {
    const alpha = opacity === undefined ? '' : ` stop-opacity="${opacity}"`;
    return `<stop offset="${Number(offset.toFixed(5))}" stop-color="${escapeAttribute(paint)}"${alpha}/>`;
  }).join('');
  if (surface.radial) {
    const cx = 50 + (x1 - 50) * 0.4;
    const cy = 50 + (y1 - 50) * 0.4;
    return `<radialGradient cx="${cx}%" cy="${cy}%" r="74%" fx="${cx}%" fy="${cy}%">${body}</radialGradient>`;
  }
  return `<linearGradient x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${body}</linearGradient>`;
}

function maskMarkup(mask: typeof masks[number], define: Define) {
  const direction = { 'fade-t': 'bottom', 'fade-r': 'left', 'fade-b': 'top', 'fade-l': 'right', vignette: 'top' } as const;
  const ramp = mask === 'vignette'
    ? '<radialGradient><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
    : gradientMarkup({ stops: [[0, '#fff'], [0.4, '#fff'], [1, '#fff', 0]] }, direction[mask]);
  return `<mask maskContentUnits="objectBoundingBox" mask-type="alpha"><rect width="1" height="1" fill="${url(define(ramp))}"/></mask>`;
}

function clipMarkup(clip: typeof clips[number]) {
  const shape = {
    circle: '<ellipse cx=".5" cy=".5" rx=".5" ry=".5"/>',
    round: '<rect width="1" height="1" rx=".18"/>',
    diamond: '<path d="M.5 0 1 .5 .5 1 0 .5Z"/>',
  };
  return `<clipPath clipPathUnits="objectBoundingBox">${shape[clip]}</clipPath>`;
}

function patternMarkup(pattern: Pattern) {
  const [size, body] = patterns[pattern];
  return `<pattern patternUnits="userSpaceOnUse" width="${size}" height="${size}">${body}</pattern>`;
}

function patternFilter(pattern: Pattern) {
  const period = pattern === 'grid' ? '.16' : pattern === 'weave' ? '.045' : '.09';
  const stroke = pattern === 'grid' ? '.006' : pattern === 'weave' ? '.008' : '.014';
  const vertical = pattern === 'grid' ? '#f8fafc' : '#111827';
  const horizontal = pattern === 'dots' ? '#111827' : '#f8fafc';
  return `<filter x="-30%" y="-30%" width="160%" height="160%" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
    <feFlood x="0" y="0" width="${stroke}" height="${period}" flood-color="${vertical}" flood-opacity=".28" result="stripeX"/>
    <feFlood x="0" y="0" width="${period}" height="${stroke}" flood-color="${horizontal}" flood-opacity=".24" result="stripeY"/>
    <feComposite x="0" y="0" width="${period}" height="${period}" in="stripeX" in2="stripeY" operator="${pattern === 'dots' ? 'in' : 'over'}" result="tile"/>
    <feTile in="tile" result="tiled"/>
    <feComposite in="tiled" in2="SourceGraphic" operator="atop"/>
  </filter>`;
}

function filterMarkup(visual: Visual, material: Surface | undefined, light: Light) {
  const nodes: string[] = [];
  let input = 'SourceGraphic';
  const seed = visual.seed ?? '8';
  const texture = visual.texture === 'none' ? undefined : visual.texture ?? material?.texture;
  const highlight = visual.highlight ?? material?.sheen ??
    (visual.roughness !== undefined || (visual.light && !material && visual.paint?.kind !== 'gradient') ? 'gloss' : undefined);
  const [x1, y1, , , azimuth] = lights[light];
  if (texture) {
    const preset = textures[texture];
    const type = 'turbulence' in preset ? 'turbulence' : 'fractalNoise';
    const contrast = preset.contrast;
    const bias = (0.5 - contrast * 0.5).toFixed(3);
    const gray = `${(contrast * 2.3).toFixed(3)} 0 0 0 ${(Number(bias) - contrast * 0.65).toFixed(3)}`;
    nodes.push(
      `<feTurbulence type="${type}" baseFrequency="${preset.frequency}" numOctaves="${preset.octaves}" seed="${seed}" result="noise"/>`,
      `<feColorMatrix in="noise" type="matrix" values="${gray} ${gray} ${gray} 0 0 0 0 ${texture === 'haze' ? '0.32' : '1'}" result="gray"/>`
    );
    if (texture === 'veining') {
      const bands = '.66 .64 .59 .53 .3 .57 .64 .48 .61 .65 .67';
      nodes.push(`<feComponentTransfer in="gray" result="veins">${['R', 'G', 'B'].map(channel =>
        `<feFunc${channel} type="table" tableValues="${bands}"/>`).join('')}</feComponentTransfer>`);
    }
    nodes.push(
      `<feComposite in="${texture === 'veining' ? 'veins' : 'gray'}" in2="SourceAlpha" operator="in" result="grain"/>`,
      `<feBlend in="grain" in2="${input}" mode="${texture === 'haze' ? 'screen' : 'soft-light'}" result="textured"/>`);
    input = 'textured';
  }
  if (highlight === 'gloss' || highlight === 'softbox' || highlight === 'strip') {
    const [blur, height, strength, exponent, elevation] = highlight === 'softbox'
      ? ['8', '12', '.72', '8', '54']
      : highlight === 'strip' ? ['1.8', '6', '.93', '37', '39'] : ['3', '7', '.65', '14', '45'];
    const roughness = visual.roughness === undefined ? undefined : visual.roughness / 100;
    const softness = roughness === undefined ? blur : (Number(blur) * (.6 + roughness * 1.8)).toFixed(2);
    const intensity = roughness === undefined ? strength : (Number(strength) * (1 - roughness * .69)).toFixed(3);
    const focus = roughness === undefined ? exponent : String(Math.max(2, Math.round(Number(exponent) * (1.7 - roughness * 1.4))));
    nodes.push(
      `<feGaussianBlur in="SourceAlpha" stdDeviation="${softness}" result="heightMap"/>`,
      `<feSpecularLighting in="heightMap" surfaceScale="${height}" specularConstant="${intensity}" specularExponent="${focus}" lighting-color="#fff5e3" result="specular"><feDistantLight azimuth="${azimuth}" elevation="${elevation}"/></feSpecularLighting>`,
      '<feComposite in="specular" in2="SourceAlpha" operator="in" result="shine"/>',
      `<feBlend in="${input}" in2="shine" mode="screen" result="glossy"/>`
    );
    input = 'glossy';
  } else if (highlight === 'rim') {
    const radius = visual.roughness === undefined ? '1.6' : (1 + visual.roughness / 40).toFixed(2);
    const opacity = visual.roughness === undefined ? '.65' : (.76 - visual.roughness * .0045).toFixed(3);
    nodes.push(
      `<feMorphology in="SourceAlpha" operator="erode" radius="${radius}" result="core"/>`,
      '<feComposite in="SourceAlpha" in2="core" operator="out" result="edge"/>',
      `<feFlood flood-color="#e6f4ff" flood-opacity="${opacity}" result="rimColor"/>`,
      '<feComposite in="rimColor" in2="edge" operator="in" result="rim"/>',
      `<feComposite in="rim" in2="${input}" operator="over" result="rimmed"/>`
    );
    input = 'rimmed';
  }
  if (visual.bevel && visual.bevel !== 'none') {
    const hard = visual.bevel === 'hard';
    const spread = hard ? 2 : 4;
    const dx = Math.sign(50 - x1) * spread;
    const dy = Math.sign(50 - y1) * spread;
    nodes.push(
      `<feGaussianBlur in="SourceAlpha" stdDeviation="${hard ? '.7' : '1.8'}" result="bevelAlpha"/>`,
      `<feOffset in="bevelAlpha" dx="${dx}" dy="${dy}" result="bevelNear"/>`,
      `<feOffset in="bevelAlpha" dx="${-dx}" dy="${-dy}" result="bevelFar"/>`,
      '<feComposite in="SourceAlpha" in2="bevelNear" operator="out" result="nearEdge"/>',
      '<feComposite in="SourceAlpha" in2="bevelFar" operator="out" result="farEdge"/>',
      `<feFlood flood-color="#fff6e8" flood-opacity="${hard ? '.64' : '.38'}" result="edgeLight"/>`,
      '<feFlood flood-color="#121622" flood-opacity=".47" result="edgeShade"/>',
      '<feComposite in="edgeLight" in2="nearEdge" operator="in" result="bevelLight"/>',
      '<feComposite in="edgeShade" in2="farEdge" operator="in" result="bevelShade"/>',
      `<feMerge result="beveled"><feMergeNode in="${input}"/><feMergeNode in="bevelShade"/><feMergeNode in="bevelLight"/></feMerge>`
    );
    input = 'beveled';
  }
  if (visual.warp && visual.warp !== '0') {
    nodes.push(
      `<feTurbulence type="fractalNoise" baseFrequency=".041" numOctaves="2" seed="${seed}" result="field"/>`,
      `<feDisplacementMap in="${input}" in2="field" scale="${visual.warp}" xChannelSelector="R" yChannelSelector="G" result="warped"/>`
    );
    input = 'warped';
  }
  if (visual.saturation !== undefined && visual.saturation !== '1') {
    nodes.push(`<feColorMatrix in="${input}" type="saturate" values="${visual.saturation}" result="colorized"/>`);
    input = 'colorized';
  }
  if (visual.blur && visual.blur !== '0') {
    nodes.push(`<feGaussianBlur in="${input}" stdDeviation="${visual.blur}" result="blurred"/>`);
    input = 'blurred';
  }
  if (visual.shadow === 'inset') {
    nodes.push(
      `<feOffset in="SourceAlpha" dx="${Math.sign(50 - x1) * 3}" dy="${Math.sign(50 - y1) * 3}" result="shifted"/>`,
      '<feGaussianBlur in="shifted" stdDeviation="3" result="softEdge"/>',
      '<feComposite in="SourceAlpha" in2="softEdge" operator="out" result="insetEdge"/>',
      '<feFlood flood-color="#0a0c17" flood-opacity=".53" result="shade"/>',
      '<feComposite in="shade" in2="insetEdge" operator="in" result="inset"/>',
      `<feComposite in="inset" in2="${input}" operator="over" result="sunk"/>`
    );
    input = 'sunk';
  }
  if (visual.occlusion === 'contact') {
    nodes.push(`<feDropShadow in="${input}" dx="0" dy="2" stdDeviation="1.7" flood-color="#0d1120" flood-opacity=".58" result="contactShade"/>`);
    input = 'contactShade';
  }
  if (visual.glow) {
    nodes.push(`<feDropShadow in="${input}" dx="0" dy="0" stdDeviation="7" flood-color="${escapeAttribute(visual.glow)}" flood-opacity=".82" result="glowing"/>`);
    input = 'glowing';
  }
  if (visual.shadow && visual.shadow !== 'inset') {
    const [offset, blur, opacity] = shadows[visual.shadow];
    const dx = Math.sign(50 - x1) * Math.round(offset * 0.55);
    const dy = Math.sign(50 - y1) * offset;
    nodes.push(`<feDropShadow in="${input}" dx="${dx}" dy="${dy}" stdDeviation="${blur}" flood-color="#080912" flood-opacity="${opacity}"/>`);
  }
  if (nodes.length) return `<filter x="-85%" y="-85%" width="270%" height="270%" color-interpolation-filters="sRGB">${nodes.join('')}</filter>`;
}

export function applyVisual(element: Element, visual: Visual, define: Define) {
  const light = visual.light ?? 'top-left';
  const paint = visual.paint;
  const material: Surface | undefined = paint?.kind === 'material' ? materials[paint.name] : undefined;
  const surface = material ?? (paint?.kind === 'gradient' ? paint.surface : undefined);
  if (surface) setAttribute(element, 'fill', url(define(gradientMarkup(surface, light))));
  else if (paint?.kind === 'solid') setAttribute(element, 'fill', paint.value);
  else if (element.attrs.fill === undefined && visual.texture && visual.texture !== 'none') {
    setAttribute(element, 'fill', textureBases[visual.texture]);
  }
  const basePattern = element.attrs.fill === undefined && !element.attrs.style ? visual.pattern : undefined;
  if (basePattern) setAttribute(element, 'fill', url(define(patternMarkup(basePattern))));
  if (visual.filter) setAttribute(element, 'filter', url(visual.filter.ref));
  else {
    const texture = visual.texture === 'none' ? undefined : visual.texture ?? material?.texture;
    const overlay = basePattern ? undefined : visual.pattern ?? (texture === 'fabric' ? 'weave' : undefined);
    const filter = filterMarkup(visual, material, light);
    const effects = [overlay && patternFilter(overlay), filter].filter((markup): markup is string => !!markup);
    if (effects.length) setAttribute(element, 'filter', effects.map(markup => url(define(markup))).join(' '));
  }
  if (visual.clip) setAttribute(element, 'clip-path', url(typeof visual.clip === 'string'
    ? define(clipMarkup(visual.clip)) : visual.clip.ref));
  if (visual.mask) setAttribute(element, 'mask', url(typeof visual.mask === 'string'
    ? define(maskMarkup(visual.mask, define)) : visual.mask.ref));
  if (visual.blend) {
    const prior = element.attrs.style?.trim().replace(/;$/u, '');
    setAttribute(element, 'style', `${prior ? `${prior};` : ''}mix-blend-mode:${visual.blend}`);
  }
}
