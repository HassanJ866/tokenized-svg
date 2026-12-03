import { escapeAttribute, escapeText } from '../packages/tailwind-svg/src/xml.ts';

const textElements = new Set(['text', 'tspan', 'textPath', 'title', 'desc', 'metadata']);

export function formatSvg(element, depth = 0, inline = false) {
  const indent = inline ? '' : '  '.repeat(depth);
  const name = element.tagName;
  const attributes = Array.from(element.attributes, ({ name, value }) =>
    ` ${name}="${escapeAttribute(value)}"`).join('');
  const children = [...element.childNodes];
  if (!children.length) return `${indent}<${name}${attributes}/>`;

  // Whitespace inside text and mixed content can affect SVG rendering.
  const inlineChildren = inline || textElements.has(element.localName) ||
    element.getAttribute('xml:space') === 'preserve' ||
    children.some(child => child.nodeType !== Node.ELEMENT_NODE);
  const separator = inlineChildren ? '' : '\n';
  const content = children.map(child => child.nodeType === Node.ELEMENT_NODE
    ? formatSvg(child, depth + 1, inlineChildren)
    : escapeText(child.nodeValue)).join(separator);
  const closingIndent = inlineChildren ? '' : indent;
  return `${indent}<${name}${attributes}>${separator}${content}${separator}${closingIndent}</${name}>`;
}
