import { groupUtilities, utilityManifest } from 'tailwind-svg/manifest';
import { formatSvg } from './format-svg.js';
import deepSignal from '../examples/deep-signal.tsvg?raw';
import prism from '../examples/prism.tsvg?raw';
import koi from '../examples/koi.tsvg?raw';
import arc from '../examples/arc.tsvg?raw';
import materials from '../examples/materials.tsvg?raw';
import spectral from '../examples/spectral.tsvg?raw';
import deepSignalImage from '../examples/deep-signal.svg';
import prismImage from '../examples/prism.svg';
import koiImage from '../examples/koi.svg';
import arcImage from '../examples/arc.svg';
import materialsImage from '../examples/materials.svg';
import spectralImage from '../examples/spectral.svg';
import './style.css';

const examples = [
  { id: 'deep-signal', title: 'Deep signal', description: 'Bioluminescent jellyfish', source: deepSignal, image: deepSignalImage },
  { id: 'prism', title: 'Prism No. 7', description: 'Studio-lit glass and reflections', source: prism, image: prismImage },
  { id: 'koi', title: 'Ink and ember', description: 'Koi on textured paper', source: koi, image: koiImage },
  { id: 'spectral', title: 'Spectral valley', description: 'Grain, glow, and layered masks', source: spectral, image: spectralImage },
  { id: 'arc', title: 'Arc Studio headphones', description: 'Anodized metal, rubber, and marble', source: arc, image: arcImage },
  { id: 'materials', title: 'Material studies', description: 'Six surfaces under light', source: materials, image: materialsImage },
];
const get = id => document.getElementById(id);
const source = get('source');
const output = get('output');
const image = get('image');
const editors = [source, output].map(field => {
  const panel = get(`${field.id}-panel`);
  return { field, highlight: panel.querySelector('pre'), gutter: panel.querySelector('.gutter') };
});
const error = get('error');
const download = get('download');
const copy = get('copy');
const motion = get('motion');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const tabs = [get('source-tab'), get('output-tab')];
const encoder = new TextEncoder();
const parser = new DOMParser();
const compiler = new Worker(new URL('./compiler-worker.js', import.meta.url), { type: 'module' });
let activeTab = 0;
let activeExample = examples[0];
let blobUrl;
let timer;
let valid = false;
let revision = 0;

const formatBytes = text => {
  const bytes = encoder.encode(text).length;
  return bytes >= 1000 ? `${(bytes / 1000).toFixed(1)} kB` : `${bytes} B`;
};

function syncScroll({ field, highlight, gutter }) {
  highlight.scrollTop = field.scrollTop;
  highlight.scrollLeft = field.scrollLeft;
  gutter.scrollTop = field.scrollTop;
}

function colorize(editor) {
  const { field, highlight, gutter } = editor;
  const text = field.value;
  const fragment = document.createDocumentFragment();
  const tokens = /<!--[^]*?-->|<\/?[\w:-]+|(?<=[\s\n])[\w:-]+(?=\s*=)|"[^"]*"|'[^']*'|\/>|>/gu;
  let end = 0;
  for (const token of text.matchAll(tokens)) {
    const value = token[0];
    fragment.append(text.slice(end, token.index));
    const span = document.createElement('span');
    span.className = value.startsWith('<!--') ? 'syntax-comment' :
      /^[<\/>]/u.test(value) ? 'syntax-tag' : /^['"]/u.test(value) ? 'syntax-value' : 'syntax-attr';
    span.textContent = value;
    fragment.append(span);
    end = token.index + value.length;
  }
  fragment.append(text.slice(end), '\n');
  highlight.replaceChildren(fragment);
  const lines = text.split('\n').length;
  gutter.textContent = Array.from({ length: lines }, (_, index) => index + 1).join('\n');
  syncScroll(editor);
  get('code-size').textContent = formatBytes(editors[activeTab].field.value);
}

function fileName(extension) {
  return `${activeExample.id}.${extension}`;
}

function render() {
  clearTimeout(timer);
  valid = false;
  download.disabled = true;
  copy.disabled = activeTab === 1;
  get('status').textContent = 'Compiling';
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
    output.value = formatSvg(svg);
    colorize(editors[1]);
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
  get('filename').textContent = fileName(index === 0 ? 'tsvg' : 'svg');
  get('code-size').textContent = formatBytes(editors[index].field.value);
  copy.disabled = index === 1 && !valid;
  if (focus) tabs[index].focus();
  syncScroll(editors[index]);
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

for (const editor of editors) editor.field.addEventListener('scroll', () => syncScroll(editor));
source.addEventListener('input', () => {
  revision++;
  valid = false;
  colorize(editors[0]);
  clearTimeout(timer);
  download.disabled = true;
  copy.disabled = activeTab === 1;
  get('status').textContent = 'Compiling';
  timer = setTimeout(render, 150);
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

const exampleList = get('example-list');
function loadExample(example) {
  activeExample = example;
  source.value = example.source.trimEnd();
  source.scrollTop = 0;
  source.scrollLeft = 0;
  for (const card of exampleList.children) card.setAttribute('aria-pressed', String(card.dataset.example === example.id));
  setTab(0);
  colorize(editors[0]);
  render();
}
for (const example of examples) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'example';
  card.dataset.example = example.id;
  const thumb = new Image(84, 56);
  thumb.src = example.image;
  thumb.alt = '';
  const caption = document.createElement('span');
  const name = document.createElement('strong');
  name.textContent = example.title;
  const description = document.createElement('small');
  description.textContent = example.description;
  caption.append(name, description);
  card.append(thumb, caption);
  card.addEventListener('click', () => loadExample(example));
  exampleList.append(card);
}

const reference = get('reference');
get('open-reference').addEventListener('click', () => reference.showModal());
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
  get('reference-body').append(section);
}
loadExample(examples[0]);
