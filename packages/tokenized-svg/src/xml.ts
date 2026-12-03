import { SaxesParser } from 'saxes';
import { CompileError, withContext, type SourceLocation } from './diagnostics.js';
import { limits } from './limits.js';

export interface Element {
  tag: string;
  attrs: Record<string, string>;
  children: (Element | string)[];
  location?: SourceLocation;
}

export const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';
const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const tags = new Set((
  'svg g defs symbol use image a switch title desc metadata ' +
  'path rect circle ellipse line polyline polygon text tspan textPath ' +
  'linearGradient radialGradient stop pattern marker mask clipPath filter ' +
  'feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting ' +
  'feDisplacementMap feDistantLight feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR ' +
  'feGaussianBlur feImage feMerge feMergeNode feMorphology feOffset fePointLight ' +
  'feSpecularLighting feSpotLight feTile feTurbulence'
).split(' '));
const presentation = new Set((
  'alignment-baseline baseline-shift clip clip-path clip-rule color color-interpolation ' +
  'color-interpolation-filters color-rendering direction display dominant-baseline fill fill-opacity ' +
  'fill-rule filter flood-color flood-opacity font-family font-size font-style font-weight ' +
  'image-rendering isolation letter-spacing lighting-color marker-end marker-mid marker-start mask ' +
  'mask-type mix-blend-mode opacity overflow paint-order pointer-events shape-rendering stop-color ' +
  'stop-opacity stroke stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin ' +
  'stroke-miterlimit stroke-opacity stroke-width text-anchor text-decoration text-rendering ' +
  'unicode-bidi vector-effect visibility white-space word-spacing'
).split(' '));
const attributes = new Set((
  'id class u role tabindex version viewBox preserveAspectRatio width height x y x1 y1 x2 y2 ' +
  'cx cy r rx ry fx fy fr d points transform pathLength dx dy rotate textLength lengthAdjust ' +
  'startOffset method spacing side gradientUnits gradientTransform spreadMethod offset patternUnits ' +
  'patternContentUnits patternTransform clipPathUnits maskUnits maskContentUnits filterUnits ' +
  'primitiveUnits refX refY markerWidth markerHeight markerUnits orient in in2 result mode type ' +
  'values operator k1 k2 k3 k4 tableValues slope intercept amplitude exponent order kernelMatrix ' +
  'divisor bias targetX targetY edgeMode kernelUnitLength preserveAlpha surfaceScale diffuseConstant ' +
  'specularConstant specularExponent scale xChannelSelector yChannelSelector azimuth elevation ' +
  'z pointsAtX pointsAtY pointsAtZ limitingConeAngle stdDeviation radius baseFrequency numOctaves ' +
  'seed stitchTiles requiredFeatures requiredExtensions systemLanguage'
).split(' '));
const local = /^#[^\s"'()<>&\\]+$/u;
const cssFunctions = new Set('rgb rgba hsl hsla hwb lab lch oklab oklch color color-mix calc min max clamp rect'.split(' '));
const definitionTags = new Set('linearGradient radialGradient pattern marker mask clipPath filter symbol'.split(' '));
const localUrlPattern = /url\(\s*(?:"(#[^"]+)"|'(#[^']+)'|(#[^\s()]+))\s*\)/giu;

function validXml(value: string) {
  return !/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(value);
}

function cssValue(value: string) {
  if (/[\\;{}@]/u.test(value) || value.includes('/*')) return false;
  const withoutUrls = value.replace(localUrlPattern,
    (match, double, single, bare) => local.test(double ?? single ?? bare) ? '' : match);
  for (const [, fn] of withoutUrls.matchAll(/([\w-]+)\(/gu)) {
    if (!cssFunctions.has(fn.toLowerCase())) return false;
  }
  return true;
}

export function setAttribute(element: Element, name: string, value: string) {
  if (typeof value !== 'string' || !validXml(value)) {
    throw new Error(`Invalid value for ${name} on <${element.tag}>.`);
  }
  if (name.toLowerCase().startsWith('data-tsvg-motion')) {
    throw new Error(`The attribute "${name}" is reserved for generated motion.`);
  }
  if (name === 'href' || name === 'xlink:href') {
    const raster = element.tag === 'image' && /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/]+=*$/iu.test(value);
    if (!local.test(value) && !raster) throw new Error(`Only local fragments or embedded raster images are allowed in ${name}.`);
  } else if (name === 'style') {
    for (const declaration of value.split(';')) {
      if (!declaration.trim()) continue;
      const property = declaration.slice(0, declaration.indexOf(':')).trim().toLowerCase();
      const css = declaration.slice(declaration.indexOf(':') + 1).trim();
      if (!declaration.includes(':') || !presentation.has(property) || !cssValue(css)) {
        throw new Error(`Unsupported inline style on <${element.tag}>.`);
      }
    }
  } else if (presentation.has(name)) {
    if (!cssValue(value)) throw new Error(`Unsupported CSS value for ${name} on <${element.tag}>.`);
  } else if (!attributes.has(name) && !/^(?:aria|data)-[\w.-]+$/u.test(name) &&
      name !== 'xml:space' && name !== 'xml:lang') {
    throw new Error(`Unsupported attribute "${name}" on <${element.tag}>.`);
  }
  if (name === 'id' && (!value || /\s/u.test(value))) throw new Error(`Invalid ID "${value}".`);
  element.attrs[name] = value;
}

export function referencesFrom(element: Element) {
  const references = [];
  const href = element.attrs.href ?? element.attrs['xlink:href'];
  if (element.tag !== 'a' && href && local.test(href)) references.push(href.slice(1));
  for (const [name, value] of Object.entries(element.attrs)) {
    if (presentation.has(name) || name === 'style') {
      for (const [, double, single, bare] of value.matchAll(localUrlPattern)) {
        references.push((double ?? single ?? bare).slice(1));
      }
    }
  }
  return references.map(id => {
    try { return decodeURIComponent(id); }
    catch { return id; }
  });
}

function parse(source: string, complete = true): Element {
  if (typeof source !== 'string') throw new CompileError('invalid_xml', 'Expected SVG source as a string.');
  if (source.length > limits.inputCodeUnits) {
    throw new CompileError('resource_limit', 'SVG source exceeds 1 MiB of UTF-16 code units.');
  }
  const parser = new SaxesParser({ xmlns: true });
  const stack: Element[] = [];
  let root: Element | undefined;
  let nodeCount = 0;
  let tagStart = { line: 1, column: 1 };
  const location = () => ({ line: parser.line, column: Math.max(1, parser.column) });
  parser.on('opentagstart', ({ name }) => {
    tagStart = { line: parser.line, column: Math.max(1, parser.column - [...name].length - 1) };
  });
  parser.on('error', error => { throw withContext(error, 'invalid_xml', { location: location() }); });
  parser.on('doctype', () => {
    throw new CompileError('unsupported_svg', 'DOCTYPE declarations are unsupported.', { location: location() });
  });
  parser.on('processinginstruction', () => {
    throw new CompileError('unsupported_svg', 'XML processing instructions are unsupported.', { location: location() });
  });
  parser.on('opentag', ({ local: tag, uri, attributes: inputAttrs }) => {
    const context = { location: tagStart, element: tag, objectId: inputAttrs.id?.value };
    if (++nodeCount > limits.inputNodes || stack.length >= limits.inputDepth) {
      throw new CompileError('resource_limit', 'SVG exceeds the node or depth limit.', context);
    }
    if ((uri !== SVG_NS && uri !== '') || !tags.has(tag)) {
      throw new CompileError('unsupported_svg', `Unsupported SVG element <${tag}>.`, context);
    }
    const element: Element = { tag, attrs: Object.create(null), children: [], location: tagStart };
    for (const attr of Object.values(inputAttrs)) {
      if (attr.uri === 'http://www.w3.org/2000/xmlns/') continue;
      const name = attr.uri === XLINK_NS ? `xlink:${attr.local}` :
        attr.uri === XML_NS ? `xml:${attr.local}` : attr.name;
      if (attr.uri && attr.uri !== XLINK_NS && attr.uri !== XML_NS) {
        throw new CompileError('unsupported_svg', `Unsupported attribute namespace for "${attr.name}".`, context);
      }
      try { setAttribute(element, name, attr.value); }
      catch (error) { throw withContext(error, 'unsupported_svg', context); }
    }
    const parent = stack.at(-1);
    if (parent) parent.children.push(element);
    else root = element;
    stack.push(element);
  });
  parser.on('closetag', () => { stack.pop(); });
  const addText = (value: string) => { stack.at(-1)?.children.push(value); };
  parser.on('text', addText);
  parser.on('cdata', addText);
  parser.write(source);
  if (complete) parser.close();
  if (!root) throw new CompileError('invalid_xml', 'Expected an SVG document.');
  return root;
}

function requireSvgRoot(root: Element): Element {
  if (root.tag !== 'svg') {
    throw new CompileError('unsupported_svg', 'Expected an <svg> root.', { location: root.location, element: root.tag });
  }
  return root;
}

export function parseSvg(source: string): Element {
  return requireSvgRoot(parse(source));
}

export function parseSvgPrefix(source: string): Element {
  return requireSvgRoot(parse(source, false));
}

export function parseNativeSvg(source: string): Element {
  const root = parseSvg(source);
  walk(root, element => {
    if (element.attrs.u !== undefined) {
      throw new CompileError('unsupported_svg', 'The u attribute belongs to the retired utility source format.',
        { location: element.location, element: element.tag, objectId: element.attrs.id });
    }
  });
  return root;
}

export function parseDefinition(markup: string): Element {
  const element = parse(markup);
  if (!definitionTags.has(element.tag) || element.attrs.id) {
    throw new Error('Expected one gradient, pattern, marker, mask, clipPath, filter, or symbol without an ID.');
  }
  walk(element, child => {
    if (child.attrs.id) throw new Error('Generated definitions cannot contain nested IDs.');
  });
  return element;
}

export function walk(element: Element, visit: (element: Element) => void) {
  visit(element);
  for (const child of element.children) {
    if (typeof child !== 'string') walk(child, visit);
  }
}

export function bindSvgNamespaces(root: Element) {
  root.attrs.xmlns = SVG_NS;
  walk(root, element => {
    if (element.attrs['xlink:href']) root.attrs['xmlns:xlink'] = XLINK_NS;
  });
}

export const escapeText = (value: string) => value.replace(/&/gu, '&amp;').replace(/</gu, '&lt;')
  .replace(/>/gu, '&gt;').replace(/\r/gu, '&#13;');
export const escapeAttribute = (value: string) => escapeText(value).replace(/"/gu, '&quot;')
  .replace(/\n/gu, '&#10;').replace(/\t/gu, '&#9;');
const textTags = new Set('text tspan textPath title desc metadata'.split(' '));

export function serialize(element: Element, keepTextSpace = false, preserveSpace = false): string {
  const attrs = Object.entries(element.attrs).map(([key, value]) => ` ${key}="${escapeAttribute(value)}"`).join('');
  const preserve = element.attrs['xml:space'] === 'preserve' ||
    (element.attrs['xml:space'] !== 'default' && preserveSpace);
  const textSpace = keepTextSpace || textTags.has(element.tag);
  const body = element.children.map(child => typeof child === 'string'
    ? (preserve || textSpace || child.trim() ? escapeText(child) : '')
    : serialize(child, textSpace, preserve)).join('');
  return body ? `<${element.tag}${attrs}>${body}</${element.tag}>` : `<${element.tag}${attrs}/>`;
}
