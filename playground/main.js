import { groupUtilities, utilityManifest } from 'tailwind-svg/manifest';
import { examples, mountGallery } from '../landing/example-gallery.js';
import { isPacked } from '../packages/tailwind-svg/src/packed-format.ts';
import defaultSource from '../examples/deep-signal.tsvg?raw';
import { formatSvg } from './format-svg.js';

const sources = import.meta.glob(['../examples/*.tsvg', '!../examples/deep-signal.tsvg'], { import: 'default', query: '?raw' });
const requestedExample = new URLSearchParams(location.search).get('example');
const get = id => document.getElementById(id);
const source = get('source');
const output = get('output');
const image = get('image');
const editors = [source, output].map(field => {
  const panel = get(`${field.id}-panel`);
  return { field, highlight: panel.querySelector('pre') };
});
const error = get('error');
const download = get('download');
const copy = get('copy');
const packButton = get('pack');
const motion = get('motion');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const tabs = [get('source-tab'), get('output-tab')];
const encoder = new TextEncoder();
const parser = new DOMParser();
const compiler = new Worker(new URL('./compiler-worker.js', import.meta.url), { type: 'module' });
let activeTab = 0;
let activeExample = examples.find(example => example.id === requestedExample) ?? examples.find(example => example.id === 'deep-signal');
let blobUrl;
let pendingExample;
let pendingOutput;
let timer;
let valid = false;
let revision = 0;
let highlightFrame;

const formatBytes = text => {
  const bytes = encoder.encode(text).length;
  return bytes >= 1000 ? `${(bytes / 1000).toFixed(1)} kB` : `${bytes} B`;
};

function syncScroll({ field, highlight }) {
  highlight.scrollTop = field.scrollTop;
}

function fitHighlight(editor) {
  const { field, highlight } = editor;
  if (highlight.hidden || !field.clientWidth) return;
  // Match the textarea's wrap width after the browser reserves room for its scrollbar.
  highlight.style.insetInlineEnd = `${field.offsetWidth - field.clientWidth}px`;
  syncScroll(editor);
}

function highlightFits(text) {
  if (text.length > 32_000) return false;
  let newline = -1;
  for (let line = 0; line < 500; line++) {
    newline = text.indexOf('\n', newline + 1);
    if (newline === -1) return true;
  }
  return false;
}

function colorize(editor) {
  const { field, highlight } = editor;
  const text = field.value;
  // Keep the native textarea responsive when a large paste would create thousands of spans.
  const plain = !highlightFits(text);
  highlight.hidden = plain;
  field.toggleAttribute('data-plain', plain);
  if (plain) {
    highlight.replaceChildren();
    updateEditorMeta();
    return;
  }
  const fragment = document.createDocumentFragment();
  function newLine() {
    const row = document.createElement('span');
    row.className = 'code-line';
    fragment.append(row);
    return row;
  }
  let line = newLine();
  function append(text, className) {
    for (const [index, segment] of text.split('\n').entries()) {
      if (index) line = newLine();
      if (!segment) continue;
      if (!className) {
        line.append(segment);
        continue;
      }
      const span = document.createElement('span');
      span.className = className;
      span.textContent = segment;
      line.append(span);
    }
  }

  const tokens = /<!--[^]*?-->|<\/?[\w:-]+|(?<=[\s\n])[\w:-]+(?=\s*=)|"[^"]*"|'[^']*'|\/>|>/gu;
  let end = 0;
  for (const token of text.matchAll(tokens)) {
    const value = token[0];
    append(text.slice(end, token.index));
    const className = value.startsWith('<!--') ? 'syntax-comment' :
      /^[<\/>]/u.test(value) ? 'syntax-tag' : /^['"]/u.test(value) ? 'syntax-value' : 'syntax-attr';
    append(value, className);
    end = token.index + value.length;
  }
  append(text.slice(end));
  highlight.replaceChildren(fragment);
  fitHighlight(editor);
  updateEditorMeta();
}

function scheduleSourceHighlight() {
  if (highlightFrame !== undefined) return;
  highlightFrame = requestAnimationFrame(() => {
    highlightFrame = undefined;
    colorize(editors[0]);
  });
}

function showOutput() {
  if (!pendingOutput) return;
  const formatted = formatSvg(pendingOutput);
  pendingOutput = undefined;
  if (formatted === output.value) return;
  output.value = formatted;
  colorize(editors[1]);
}

function fileName(extension) {
  const packed = extension === 'tsvg' && isPacked(source.value) ? '.packed' : '';
  return `${activeExample.id}${packed}.${extension}`;
}

function updateEditorMeta() {
  get('filename').textContent = fileName(activeTab === 0 ? 'tsvg' : 'svg');
  get('code-size').textContent = formatBytes(editors[activeTab].field.value);
}

function updatePackButton() {
  const packed = isPacked(source.value);
  packButton.textContent = packed ? 'Unpack' : 'Pack';
  packButton.title = packed ? 'Restore editable TSVG' : 'Pack TSVG for sharing with fewer tokens';
  packButton.disabled = !source.value.trim();
}

function markPending(status) {
  valid = false;
  download.disabled = true;
  copy.disabled = activeTab === 1;
  get('status').textContent = status;
}

function render() {
  if (pendingExample) return;
  clearTimeout(timer);
  updatePackButton();
  markPending('Compiling');
  compiler.postMessage({ revision: ++revision, source: source.value, motion: motion.value });
}

function showError(message) {
  valid = false;
  error.textContent = message;
  error.hidden = false;
  source.setAttribute('aria-invalid', 'true');
  get('status').textContent = blobUrl ? 'Last valid preview' : 'SVG could not compile';
  get('live-dot').setAttribute('data-error', '');
  download.disabled = true;
  copy.disabled = activeTab === 1;
}

compiler.addEventListener('error', event => showError(event.message || 'The compiler could not start.'));
compiler.addEventListener('message', ({ data }) => {
  if (data.revision !== revision) return;
  if (data.operation) {
    updatePackButton();
    if (!data.ok) {
      showError(data.diagnostics[0].message);
      return;
    }
    source.value = data.operation === 'unpack' ?
      formatSvg(parser.parseFromString(data.source, 'image/svg+xml').documentElement) : data.source;
    source.scrollTop = 0;
    scheduleSourceHighlight();
    render();
    return;
  }
  if (!data.ok) {
    const { message, location } = data.diagnostics[0];
    showError(location ? `Line ${location.line}, column ${location.column} · ${message}` : message);
  } else {
    const svg = parser.parseFromString(data.svg, 'image/svg+xml').documentElement;
    const bounds = svg.getAttribute('viewBox')?.split(/[\s,]+/u).slice(2);
    const width = svg.getAttribute('width') ?? bounds?.[0];
    const height = svg.getAttribute('height') ?? bounds?.[1];
    get('preview-size').textContent = width && height ? `${width} × ${height}` : 'SVG';
    const count = svg.querySelectorAll('defs [id^="tsvg-"]').length;
    get('status').textContent = `${count} shared ${count === 1 ? 'definition' : 'definitions'}`;
    const previousUrl = blobUrl;
    blobUrl = URL.createObjectURL(new Blob([data.svg], { type: 'image/svg+xml' }));
    image.src = blobUrl;
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    pendingOutput = svg;
    if (activeTab === 1) showOutput();
    valid = true;
    error.hidden = true;
    source.removeAttribute('aria-invalid');
    get('live-dot').removeAttribute('data-error');
    download.disabled = false;
    copy.disabled = false;
  }
});

function setTab(index, focus = false) {
  activeTab = index;
  for (const [i, tab] of tabs.entries()) {
    tab.setAttribute('aria-selected', String(i === index));
    tab.tabIndex = i === index ? 0 : -1;
    get(tab.getAttribute('aria-controls')).hidden = i !== index;
  }
  if (index === 1) showOutput();
  updateEditorMeta();
  copy.disabled = index === 1 && !valid;
  packButton.hidden = index === 1;
  if (focus) tabs[index].focus();
  fitHighlight(editors[index]);
}

for (const [i, tab] of tabs.entries()) {
  tab.addEventListener('click', () => setTab(i));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - i;
    setTab(next, true);
  });
}

const editorResize = new ResizeObserver(() => editors.forEach(fitHighlight));
for (const editor of editors) {
  editorResize.observe(editor.field);
  editor.field.addEventListener('scroll', () => syncScroll(editor));
}
source.addEventListener('input', () => {
  pendingExample = undefined;
  revision++;
  updatePackButton();
  scheduleSourceHighlight();
  clearTimeout(timer);
  markPending('Compiling');
  timer = setTimeout(render, 150);
});

packButton.addEventListener('click', () => {
  clearTimeout(timer);
  packButton.disabled = true;
  const operation = isPacked(source.value) ? 'unpack' : 'pack';
  compiler.postMessage({ revision: ++revision, source: source.value, operation });
});

download.addEventListener('click', () => {
  if (!valid) return;
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName('svg');
  link.click();
});

let copyTimer;
copy.addEventListener('click', async () => {
  const label = copy.querySelector('span');
  const field = editors[activeTab].field;
  try {
    await navigator.clipboard.writeText(field.value);
    label.textContent = 'Copied';
  } catch {
    field.select();
    label.textContent = 'Selected';
  }
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { label.textContent = 'Copy'; }, 1400);
});

get('backdrop').addEventListener('change', event => {
  get('preview-stage').dataset.backdrop = event.currentTarget.value;
});

function useSystemMotion() {
  motion.value = motionPreference.matches ? 'static' : 'enabled';
}
useSystemMotion();
motionPreference.addEventListener('change', () => {
  useSystemMotion();
  render();
});
motion.addEventListener('change', render);

async function loadExample(example) {
  clearTimeout(timer);
  revision++;
  const request = {};
  pendingExample = request;
  markPending('Loading example');
  packButton.disabled = true;
  let text;
  try {
    text = example.id === 'deep-signal' ? defaultSource : await sources[`../examples/${example.id}.tsvg`]();
  } catch {
    if (pendingExample !== request) return;
    pendingExample = undefined;
    updatePackButton();
    showError(`Could not load ${example.title}.`);
    return;
  }
  if (pendingExample !== request) return;
  pendingExample = undefined;
  activeExample = example;
  source.value = text.trimEnd();
  source.scrollTop = 0;
  for (const [id, card] of exampleCards) card.setAttribute('aria-pressed', String(id === example.id));
  setTab(0);
  scheduleSourceHighlight();
  render();
}
const preview = get('live-preview');
const exampleAction = get('example-action');
const exampleCards = mountGallery(get('examples'), (example, { caption, description, savings }) => {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'example';
  description.hidden = true;
  description.id = `example-${example.id}-description`;
  savings.id = `example-${example.id}-savings`;
  card.setAttribute('aria-label', `Show ${example.title} in live preview`);
  card.setAttribute('aria-describedby', `${description.id} ${savings.id}`);
  card.setAttribute('aria-controls', preview.id);
  caption.append(exampleAction.content.cloneNode(true));
  card.addEventListener('click', () => {
    loadExample(example);
    preview.focus({ preventScroll: true });
    preview.scrollIntoView({ block: 'start', behavior: motionPreference.matches ? 'auto' : 'smooth' });
  });
  return card;
});

const reference = get('reference');
get('open-reference').addEventListener('click', () => {
  const body = get('reference-body');
  if (!body.hasChildNodes()) {
    const groups = groupUtilities([...utilityManifest.families, ...utilityManifest.compact.geometry]);
    for (const group of groups) {
      const section = document.createElement('section');
      const title = document.createElement('h3');
      title.textContent = group.name;
      const items = document.createElement('ul');
      for (const utility of group.utilities) {
        const item = document.createElement('li');
        const code = document.createElement('code');
        code.textContent = utility;
        item.append(code);
        items.append(item);
      }
      section.append(title, items);
      body.append(section);
    }
  }
  reference.showModal();
});
loadExample(activeExample);
