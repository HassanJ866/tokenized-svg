import { examples, mountGallery } from '../landing/example-gallery.js';
import { isPacked } from '../packages/tokenized-svg/src/packed-format.ts';
import { limits } from '../packages/tokenized-svg/src/limits.ts';

const sources = import.meta.glob('../examples/*.tokensvg', { import: 'default', query: '?raw' });
const requestedExample = new URLSearchParams(location.search).get('example');
const get = id => document.getElementById(id);
const source = get('source');
const image = get('image');
const error = get('error');
const openFile = get('file');
const download = get('download');
const savePacked = get('download-packed');
const copy = get('copy');
const motion = get('motion');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const encoder = new TextEncoder();
const parser = new DOMParser();
const compiler = new Worker(new URL('./compiler-worker.js', import.meta.url), { type: 'module' });
const initialExample = examples.find(example => example.id === requestedExample)
  ?? examples.find(example => example.id === 'deep-signal');
let documentName = initialExample.id;
let blobUrl;
let timer;
let revision = 0;
let revealRevision;
let ready = false;
let loading = false;
let copyTimer;

function updateEditorMeta() {
  const bytes = encoder.encode(source.value).length;
  get('filename').textContent = documentName + '.tokensvg';
  get('code-size').textContent = bytes >= 1000 ? (bytes / 1000).toFixed(1) + ' kB' : bytes + ' B';
  copy.disabled = !isPacked(source.value);
}

function setReady(value) {
  ready = value;
  download.disabled = !value;
  savePacked.disabled = !value;
}

function begin(status, opening = false) {
  clearTimeout(timer);
  loading = opening;
  setReady(false);
  error.hidden = true;
  source.removeAttribute('aria-invalid');
  get('status').textContent = status;
  return ++revision;
}

function render(reveal = false) {
  const request = begin('Rendering');
  revealRevision = reveal ? request : undefined;
  compiler.postMessage({ revision: request, packet: source.value, motion: motion.value });
}

function showError(message) {
  loading = false;
  setReady(false);
  error.textContent = message;
  error.hidden = false;
  source.setAttribute('aria-invalid', 'true');
  get('status').textContent = blobUrl ? 'Last valid preview' : 'SVG could not render';
  get('live-dot').setAttribute('data-error', '');
}

function showPacket(packet, name, example) {
  source.value = packet.trimEnd();
  source.scrollTop = 0;
  documentName = name;
  for (const [id, card] of exampleCards) card.setAttribute('aria-pressed', String(id === example));
  updateEditorMeta();
}

compiler.addEventListener('error', event => showError(event.message || 'The renderer could not start.'));
compiler.addEventListener('message', ({ data }) => {
  if (data.revision !== revision) return;
  if (!data.ok) {
    const { message, location } = data.diagnostics[0];
    showError(location ? 'Line ' + location.line + ', column ' + location.column + ' · ' + message : message);
    return;
  }
  if (data.name) {
    showPacket(data.packet, data.name);
    if (data.motion !== motion.value) {
      render();
      return;
    }
  }
  loading = false;
  const svg = parser.parseFromString(data.svg, 'image/svg+xml').documentElement;
  const bounds = svg.getAttribute('viewBox')?.split(/[\s,]+/u).slice(2);
  const width = svg.getAttribute('width') ?? bounds?.[0];
  const height = svg.getAttribute('height') ?? bounds?.[1];
  get('preview-size').textContent = width && height ? width + ' × ' + height : 'SVG';
  const previousUrl = blobUrl;
  blobUrl = URL.createObjectURL(new Blob([data.svg], { type: 'image/svg+xml' }));
  image.src = blobUrl;
  if (previousUrl) URL.revokeObjectURL(previousUrl);
  get('status').textContent = 'Ready';
  get('live-dot').removeAttribute('data-error');
  setReady(true);
  if (data.revision === revealRevision) {
    requestAnimationFrame(() => {
      if (data.revision === revision && document.activeElement === preview) {
        preview.scrollIntoView({ block: 'start', behavior: motionPreference.matches ? 'instant' : 'smooth' });
      }
    });
  }
});

source.addEventListener('input', () => {
  begin('Rendering');
  for (const card of exampleCards.values()) card.setAttribute('aria-pressed', 'false');
  updateEditorMeta();
  timer = setTimeout(render, 150);
});

get('import').addEventListener('click', () => openFile.click());
openFile.addEventListener('change', async () => {
  const file = openFile.files[0];
  openFile.value = '';
  if (!file) return;
  const request = begin('Opening file', true);
  try {
    if (file.size > limits.inputBytes) throw new Error('Input exceeds 4 MiB.');
    const text = await file.text();
    if (request !== revision) return;
    const name = file.name.replace(/\.(?:svg|tokensvg)$/iu, '') || 'drawing';
    const native = /\.svg$/iu.test(file.name);
    compiler.postMessage({ revision: request, packet: text, native, name, motion: motion.value });
  } catch (failure) {
    if (request === revision) showError(failure.message);
  }
});

function downloadAs(url, extension) {
  const link = document.createElement('a');
  link.href = url;
  link.download = documentName + extension;
  link.click();
}

download.addEventListener('click', () => {
  if (ready) downloadAs(blobUrl, '.svg');
});
savePacked.addEventListener('click', () => {
  if (!ready) return;
  const url = URL.createObjectURL(new Blob([source.value + '\n'], { type: 'text/plain' }));
  downloadAs(url, '.tokensvg');
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

copy.addEventListener('click', async () => {
  const label = copy.querySelector('span');
  try {
    await navigator.clipboard.writeText(source.value);
    label.textContent = 'Copied';
  } catch {
    source.select();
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
  if (source.value && !loading) render();
});
motion.addEventListener('change', () => { if (source.value && !loading) render(); });

async function loadExample(example, reveal = false) {
  const request = begin('Loading example', true);
  try {
    const text = await sources['../examples/' + example.id + '.tokensvg']();
    if (request !== revision) return;
    showPacket(text, example.id, example.id);
    render(reveal);
  } catch {
    if (request === revision) showError('Could not load ' + example.title + '.');
  }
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
    preview.focus({ preventScroll: true });
    loadExample(example, true);
  });
  return card;
});

updateEditorMeta();
loadExample(initialExample);
