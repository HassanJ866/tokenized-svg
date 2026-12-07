import { setAttribute, type Element } from './xml.js';

export const scalar = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/u;
export const length = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:%|px|em|rem|cm|mm|in|pt|pc)?$/u;

export function numberValue(value: string, label: string, min = -1_000_000, max = 1_000_000) {
  const parsed = Number(value);
  if (!scalar.test(value) || !Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new Error(`${label} expects a number from ${min} to ${max}.`);
  }
  return String(parsed);
}

export function lengthValue(value: string, label: string, nonnegative = false) {
  if (!length.test(value)) throw new Error(`${label} expects an SVG length.`);
  const magnitude = value.match(/^[+-.\d]+/u)![0];
  numberValue(magnitude, label, nonnegative ? 0 : -1_000_000);
  return value;
}

export type Viewport = [x: number, y: number, width: number, height: number];

export function canvas(element: Element, value: string) {
  if (element.tag !== 'svg') throw new Error('canvas requires an <svg> element.');
  const dimensions = value.split(/[x,]/u).map(part => numberValue(part.trim(), 'canvas', 1, 16_384));
  if (dimensions.length > 2) throw new Error('canvas expects one size or width × height.');
  const [width, height = width] = dimensions;
  setAttribute(element, 'width', width);
  setAttribute(element, 'height', height);
  setAttribute(element, 'viewBox', `0 0 ${width} ${height}`);
}

function userUnits(value: string | undefined, extent?: number) {
  if (!value) return undefined;
  if (value.endsWith('%') && extent !== undefined) return extent * Number(value.slice(0, -1)) / 100;
  const units = value.replace(/px$/u, '');
  if (scalar.test(units)) return Number(units);
}

export function viewportFor(element: Element, inherited?: Viewport): Viewport | undefined {
  if (element.tag !== 'svg' && element.tag !== 'symbol') return inherited;
  const viewBox = element.attrs.viewBox?.trim().split(/[\s,]+/u).map(Number);
  if (viewBox?.length === 4 && viewBox.every(Number.isFinite) && viewBox[2] > 0 && viewBox[3] > 0) {
    return [viewBox[0], viewBox[1], viewBox[2], viewBox[3]];
  }
  const width = userUnits(element.attrs.width, inherited?.[2]) ?? inherited?.[2];
  const height = userUnits(element.attrs.height, inherited?.[3]) ?? inherited?.[3];
  if (width && height && width > 0 && height > 0) return [0, 0, width, height];
}

export function center(element: Element, axis: 0 | 1, attr: string, viewport: Viewport | undefined) {
  if (!viewport) throw new Error('center requires a canvas size or a numeric viewBox.');
  if (!['circle', 'ellipse', 'rect', 'image', 'svg', 'text', 'use'].includes(element.tag)) {
    throw new Error(`center is unsupported on <${element.tag}>.`);
  }
  const extent = viewport[axis + 2];
  let size = 0;
  if (['rect', 'image', 'svg', 'use'].includes(element.tag)) {
    const dimension = axis === 0 ? 'width' : 'height';
    const units = userUnits(element.attrs[dimension], extent);
    if (units === undefined || !Number.isFinite(units)) {
      throw new Error(`center needs a numeric, px, or percentage ${dimension} on <${element.tag}>.`);
    }
    size = units;
  }
  setAttribute(element, attr, String(viewport[axis] + (extent - size) / 2));
  if (element.tag === 'text' && axis === 0 && element.attrs['text-anchor'] === undefined) {
    setAttribute(element, 'text-anchor', 'middle');
  }
}
