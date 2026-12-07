export interface MarkupEncoding {
  readonly dictionary: Uint8Array;
  readonly phrases: readonly Uint8Array[];
  encode(text: string, byteLength: number): Uint8Array;
}

const encoder = new TextEncoder();
export const markupEscape = 128;

/** Use one byte for common XML phrases. Literal UTF-8 bytes stay reversible. */
function markupEncoding(phrases: readonly string[], dictionary: string): MarkupEncoding {
  const vocabulary = [...new Set(phrases)].slice(0, 126);
  const codes = new Map(vocabulary.map((phrase, index) => [phrase, markupEscape + 1 + index]));
  const escaped = vocabulary.map(phrase => phrase.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'));
  const pattern = new RegExp(escaped.sort((a, b) => b.length - a.length).join('|'), 'gu');

  function encode(text: string, byteLength: number): Uint8Array {
    const bytes = new Uint8Array(byteLength * 2);
    let offset = 0;
    function appendLiteral(literal: string) {
      for (const byte of encoder.encode(literal)) {
        if (byte >= markupEscape) bytes[offset++] = markupEscape;
        bytes[offset++] = byte;
      }
    }
    let end = 0;
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? 0;
      appendLiteral(text.slice(end, start));
      bytes[offset++] = codes.get(match[0])!;
      end = start + match[0].length;
    }
    appendLiteral(text.slice(end));
    return bytes.subarray(0, offset);
  }

  return {
    dictionary: encode(dictionary, encoder.encode(dictionary).length),
    phrases: vocabulary.map(phrase => encoder.encode(phrase)),
    encode,
  };
}

export function markupEncodings(tags: readonly string[], attrs: readonly string[], dictionary: string) {
  const syntax = [
    '<svg class="canvas-', '" role="img" aria-labelledby="title"><title id="title">', '</title><desc>', '</desc>',
    ' font-family="Helvetica, Arial, sans-serif"', ' font-family="Courier New, monospace"', ' lengthAdjust="spacingAndGlyphs"',
    ' patternUnits="userSpaceOnUse"', ' stroke-linecap="round"', ' stroke-linejoin="round"', 'clip-path="url(#',
    ' opacity=".', 'fill="none"', 'stroke="none"', 'text-anchor="end"', 'stop-color="#', 'stroke-width="',
    '<rect u="box-', '<circle u="dot-', '<path d="M', '<g transform="translate(', '<g transform="rotate(',
    'fill="#', 'stroke="#', '><', '"/>', 'class="', ' u="', 'id="',
    ...tags.flatMap(tag => [`<${tag}`, `</${tag}>`]), ...attrs.map(name => ` ${name}="`),
  ];
  const geometry = [
    '><', '"/>', 'fill="#', 'stroke="#', 'x="', ' y="', 'width="', 'height="', '<path', 'd="M', '<g', '</g>',
    'opacity=".', '<rect', '<circle', 'radius="', ' href="#', 'stroke-width="', ' id="', 'class="', ' u="', 'fill="none"',
    'H0Z', 'h0Z', 'Z"', 'Z M', 'zM', 'Zm', 'z"', ' font-family="', 'font-size="', 'letter-spacing="', 'stroke-linecap="round"',
    ' textLength="', ' lengthAdjust="spacingAndGlyphs"', '"><', 'text-anchor="end"', 'patternUnits="userSpaceOnUse"',
    '<use ', 'transform="', 'translate(', 'rotate(', 'scale(', 'matrix(', 'clip-path="url(#', '<clipPath ', 'role="img"',
    'aria-labelledby="title"', '<title id="title">', '</title><desc>', '</desc>', ...syntax,
  ];
  return [markupEncoding(syntax, dictionary), markupEncoding(geometry, dictionary)];
}
