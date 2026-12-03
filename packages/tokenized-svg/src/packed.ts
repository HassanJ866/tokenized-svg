import { deflateSync, Inflate } from 'fflate';
import { CompileError } from './diagnostics.js';
import { stableHash, validateGraph } from './graph.js';
import { limits } from './limits.js';
import { frontCodedAlphabet } from './packed-alphabet.js';
import { isPacked, packedFormat } from './packed-format.js';
import { markupEncodings, markupEscape, type MarkupEncoding } from './packed-markup.js';
import { bindSvgNamespaces, parseNativeSvg, parseSvg, serialize } from './xml.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const bitsPerWord = 15;
const wordMask = (1 << bitsPerWord) - 1;
const headerBytes = 8;
const utilityFlag = 1 << 29;
const sizeMask = utilityFlag - 1;

// Version 1 uses the same SVG syntax dictionary for every document. There are
// no scene names, stored contours, or image references in the format.
const tags = 'svg defs g circle rect path title desc ellipse polygon use pattern clipPath linearGradient radialGradient stop text line polyline mask style tspan filter feTurbulence feColorMatrix feGaussianBlur feBlend feComposite feFlood feOffset symbol metadata'.split(' ');
const attributes = 'd fill stroke width height x y cx cy r opacity id viewBox stroke-width x1 y1 x2 y2 points transform href rx ry class u fill-rule stroke-linecap stroke-linejoin font-family font-weight font-size text-anchor offset stop-color patternUnits clip-path aria-labelledby role shape-rendering fill-opacity stroke-opacity stroke-dasharray font-style textLength lengthAdjust patternTransform gradientUnits gradientTransform mask filter stroke-dashoffset mixing result operator in in2 aria-label color-interpolation-filters letter-spacing'.split(' ');
const words = ('an a in on of with at and the by from for through about at to among under above filled tinted dark light light-blue scene illustration editorial portrait abstract typography type specimen poster graphic design modernist Swiss grid geometric measured curves lines a slant row circular sculpture silver pastel cream purple red blue green black white teal violet lavender amber coral yellow turquoise orange pink ochre and chartreuse disc star sun moon shadows pattern layer depth design artist ink spray printed glass woodblock pixel paper paper-cut isometric geometric diagonal motion sound experience visual exhibition edition print drawing style wave technical diagram movement season warm color landscape product translucent market garden glass gradient vector wood clay display angular wordmark rail transit night line sky house mountain animal architecture building studio reflects scene style type black cream paper precision native SVG').split(' ');
const dictionaryText = [
  ...tags.flatMap(tag => [`<${tag}`, `</${tag}>`]),
  ...attributes.map(name => ` ${name}="`),
  'Arial, sans-serif', 'Helvetica, Arial, sans-serif', 'Courier New, monospace', 'system-ui, sans-serif',
  'ui-monospace, monospace', 'Georgia, serif', 'font-size', 'text-anchor', 'letter-spacing', 'translate', 'rotate',
  'scale', 'userSpaceOnUse', 'patternUnits', 'clipPath', 'textLength', 'lengthAdjust', 'spacingAndGlyphs', 'stroke-dasharray',
  'round', 'stroke-linecap', 'stroke-linejoin', 'fill-rule', 'evenodd', 'fill="none"', 'stroke="none"', 'fill="#fff"',
  'fill="#000"', 'role="img"', 'aria-labelledby="title"', 'http://www.w3.org/2000/svg',
  '<svg class="canvas-720x480" role="img" aria-labelledby="title"><title id="title">',
  '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="480" viewBox="0 0 720 480">',
  '</title><desc>', '</desc><defs>', '</defs><rect ', '<desc>', '</desc>', '<linearGradient id="', '<radialGradient id="',
  '<pattern id="', 'patternUnits="userSpaceOnUse"', '</pattern><clipPath id="', '<clipPath id="', 'clip-path="url(#',
  '<stop offset="0" stop-color="#', '<stop offset="1" stop-color="#', '<g transform="translate(', '<g transform="rotate(',
  '<g fill="none" stroke="#', '<g fill="#', '<g id="', '<g id="title" fill="#', '<use href="#', ' transform="scale(',
  '<path d="M', '<path id="', '<path fill="none" d="M', '<rect x="', ' y="', ' width="', ' height="', ' fill="#', ' stroke="#',
  '<circle cx="', ' cy="', ' r="', '<circle u="dot-', '<rect u="box-0,0,720,480 f-[#', '<rect class="w-720 h-480 fill-[#',
  'opacity=".', ' stroke-width="1"', ' stroke-width="2"', ' stroke-width="1.5"', ' fill="none" stroke-width="',
  ' stroke-linecap="round"', ' stroke-linejoin="round"', 'fill-rule="evenodd"', 'stroke-dasharray="4 5"', 'text-anchor="end"',
  'font-weight="800"', 'font-weight="bold"', '<text x="', ' textLength="', ' lengthAdjust="spacingAndGlyphs">',
  ' font-family="Helvetica, Arial, sans-serif"', ' font-family="Courier New, monospace"', ' font-size="12" letter-spacing="',
  ' font-size="11" letter-spacing="', ' font-size="36"', ' font-size="72"', ' font-size="48"', ' font-size="64"',
  'font-family="Arial, sans-serif"', ' font-family="Helvetica, Arial, sans-serif" font-weight="800"',
  'font-family="Courier New, monospace" font-size="11"', 'stroke-dasharray', '" paint-order="', 'shape-rendering="crispEdges"',
  'fill-opacity="', 'stroke-opacity="', 'stroke-linecap="round" stroke-linejoin="round"', 'refX="', ' refY="',
  ' marker-end="url(#', 'clipPathUnits="userSpaceOnUse"', 'class="shadow-soft"', 'class="shadow-hard"', 'class="gradient-[#',
  'material-', 'texture-', 'highlight-', 'shadow-', 'light-top-left', 'mask-fade-b', ' a-float ms-', 't-wood', 'u="dot-', 'u="at-', 'u="box-',
  ...words.map(word => ` ${word} `),
].join('|');
const dictionary = encoder.encode(dictionaryText);

let alphabet: string[] | undefined;
let wordIds: Map<string, number> | undefined;
let markupVariants: readonly MarkupEncoding[] | undefined;

function markupOptions() {
  return markupVariants ??= markupEncodings(tags, attributes, dictionaryText);
}

function alphabetWords() {
  let previous = '';
  return alphabet ??= frontCodedAlphabet.split(' ').map(entry => {
    previous = previous.slice(0, Number.parseInt(entry[0], 36)) + entry.slice(1);
    return previous;
  });
}

function alphabetLookup() {
  return wordIds ??= new Map(alphabetWords().map((word, index) => [word, index]));
}

function badPack(message: string): CompileError {
  return new CompileError('invalid_packed', message);
}

function encodeWords(data: Uint8Array) {
  const symbols = alphabetWords();
  const result: string[] = [];
  let buffer = 0;
  let bits = 0;
  for (const byte of data) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    if (bits >= bitsPerWord) {
      bits -= bitsPerWord;
      result.push(symbols[(buffer >>> bits) & wordMask]);
      buffer &= (1 << bits) - 1;
    }
  }
  // A final 1 bit marks the boundary between the bytes and zero padding.
  result.push(symbols[((buffer << 1) | 1) << (bitsPerWord - bits - 1)]);
  return result.join(' ');
}

function decodeWords(symbols: string[]) {
  const last = alphabetLookup().get(symbols.at(-1) ?? '');
  if (!last) throw badPack('Packed SVG is missing its end marker.');
  const padding = 31 - Math.clz32(last & -last);
  const bitLength = symbols.length * bitsPerWord - padding - 1;
  const leftoverBits = bitLength % 8;
  if (leftoverBits) {
    const remaining = leftoverBits === 1 ? '1 bit remains' : `${leftoverBits} bits remain`;
    throw badPack(`Packed SVG has an invalid payload length. ${remaining} after grouping into 8-bit bytes.`);
  }
  if (bitLength / 8 <= headerBytes) throw badPack('Packed SVG has an invalid payload length.');
  return readWordBytes(symbols, bitLength / 8);
}

function readWordBytes(symbols: string[], byteLength: number) {
  const lookup = alphabetLookup();
  const data = new Uint8Array(byteLength);
  let offset = 0;
  let buffer = 0;
  let bits = 0;
  for (const word of symbols) {
    const value = lookup.get(word);
    if (value === undefined) throw badPack('Packed SVG contains an unknown word.');
    buffer = (buffer << bitsPerWord) | value;
    bits += bitsPerWord;
    while (bits >= 8 && offset < byteLength) {
      bits -= 8;
      data[offset++] = (buffer >>> bits) & 255;
      buffer &= (1 << bits) - 1;
    }
  }
  if (offset !== byteLength) throw badPack('Packed SVG has a truncated payload.');
  return data;
}

function packetChecksum(text: string, usesUtilities: boolean): number {
  return Number.parseInt(stableHash(usesUtilities ? 'utility:' + text : text), 36);
}

/** Pack supported standard SVG. Class names remain ordinary SVG attributes. */
export function pack(source: string): string {
  return encodePacket(source, false);
}

// Used to migrate bundled artwork that relies on the private utility renderer.
export function packUtilityScene(source: string): string {
  return encodePacket(source, true);
}

function encodePacket(source: string, usesUtilities: boolean): string {
  const root = usesUtilities ? parseSvg(source) : parseNativeSvg(source);
  validateGraph(root);
  bindSvgNamespaces(root);
  delete root.attrs.xmlns;
  const text = serialize(root);
  const input = encoder.encode(text);
  if (input.length > limits.inputBytes || text.length > limits.inputCodeUnits) {
    throw new CompileError('resource_limit', 'SVG exceeds the packing input limit.');
  }
  let data = deflateSync(input, { level: 9, dictionary });
  let mode = 0;
  for (const [index, scheme] of markupOptions().entries()) {
    const compressed = deflateSync(scheme.encode(text, input.length), { level: 9, dictionary: scheme.dictionary });
    if (compressed.length < data.length) {
      data = compressed;
      mode = index + 1;
    }
  }
  const packet = new Uint8Array(headerBytes + data.length);
  const header = new DataView(packet.buffer);
  header.setUint32(0, (mode << 30) | (usesUtilities ? utilityFlag : 0) | input.length);
  header.setUint32(4, packetChecksum(text, usesUtilities));
  packet.set(data, headerBytes);
  const result = `${packedFormat.marker} ${encodeWords(packet)}`;
  if (result.length > limits.inputCodeUnits) throw new CompileError('resource_limit', 'Packed SVG exceeds the input limit.');
  return result;
}

function packetWords(source: string) {
  if (!isPacked(source)) throw badPack(`Expected a ${packedFormat.marker} document.`);
  if (source.length > limits.inputCodeUnits) throw new CompileError('resource_limit', 'Packed SVG exceeds the input limit.');
  return source.trim().split(/\s+/u).slice(1);
}

function inflatePacket(packet: Uint8Array, complete: boolean) {
  const header = new DataView(packet.buffer, packet.byteOffset, headerBytes);
  const sizeAndMode = header.getUint32(0);
  const mode = sizeAndMode >>> 30;
  const usesUtilities = Boolean(sizeAndMode & utilityFlag);
  const outputLength = sizeAndMode & sizeMask;
  const checksum = header.getUint32(4);
  if (!outputLength) throw badPack('Packed SVG has an invalid output size.');
  if (outputLength > limits.inputBytes) {
    throw new CompileError('resource_limit', 'Packed SVG exceeds the decompression limit.');
  }
  const data = packet.subarray(headerBytes);
  const output = new Uint8Array(outputLength);
  let offset = 0;
  let escapedByte = false;
  const markup = mode ? markupOptions()[mode - 1] : undefined;
  if (mode && !markup) throw badPack('Packed SVG uses an unknown markup encoding.');
  function write(bytes: Uint8Array) {
    if (bytes.length > output.length - offset) throw badPack('Packed SVG expands past its declared size.');
    output.set(bytes, offset);
    offset += bytes.length;
  }
  // Limit each inflation step as well as total output, including for a forged header.
  const inflater = new Inflate({ dictionary: markup?.dictionary ?? dictionary }, (chunk) => {
    if (!markup) {
      write(chunk);
      return;
    }
    for (const byte of chunk) {
      if (escapedByte || byte < markupEscape) {
        if (offset >= output.length) throw badPack('Packed SVG expands past its declared size.');
        output[offset++] = byte;
        escapedByte = false;
      } else if (byte === markupEscape) {
        escapedByte = true;
      } else {
        const phrase = markup.phrases[byte - markupEscape - 1];
        if (!phrase) throw badPack('Packed SVG contains an invalid markup code.');
        write(phrase);
      }
    }
  });
  try {
    const chunkSize = 1024;
    for (let start = 0; start < data.length; start += chunkSize) {
      const end = Math.min(start + chunkSize, data.length);
      inflater.push(data.subarray(start, end), complete && end === data.length);
    }
    if (complete && (offset !== outputLength || escapedByte)) throw badPack('Packed SVG expands to an incorrect size.');
    return { bytes: output.subarray(0, offset), usesUtilities, checksum };
  } catch (error) {
    if (error instanceof CompileError) throw error;
    throw badPack('Packed SVG contains invalid compressed data.');
  }
}

export function decodePacked(source: string): { text: string; usesUtilities: boolean } {
  const { bytes, usesUtilities, checksum } = inflatePacket(decodeWords(packetWords(source)), true);
  let text: string;
  try { text = decoder.decode(bytes); }
  catch { throw badPack('Packed SVG contains invalid compressed data.'); }
  if (packetChecksum(text, usesUtilities) !== checksum) throw badPack('Packed SVG checksum does not match.');
  return { text, usesUtilities };
}

// Playground only. Read whole bytes before the edit and keep any trailing UTF-8 fragment buffered.
export function decodePackedPrefix(source: string, wordCount: number) {
  const words = packetWords(source);
  if (!Number.isInteger(wordCount) || wordCount < 1 || wordCount >= words.length) return;
  const byteLength = Math.floor(wordCount * bitsPerWord / 8);
  if (byteLength <= headerBytes) return;
  const { bytes, usesUtilities } = inflatePacket(readWordBytes(words.slice(0, wordCount), byteLength), false);
  return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: true }), usesUtilities };
}
