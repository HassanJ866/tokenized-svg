import { examples, mountGallery } from '../landing/example-gallery.js';
import { isPacked } from '../packages/tokenized-svg/src/packed-format.ts';
import { limits } from '../packages/tokenized-svg/src/limits.ts';

const sources = import.meta.glob('../examples/*.tokensvg', { import: 'default', query: '?raw' });
const requestedExample = new URLSearchParams(location.search).get('example');
const get = id => document.getElementById(id);
const source = get('source');
const svgCode = get('svg-code');
const editorLabel = get('editor-label');
const wordTools = get('word-tools');
const image = get('image');
const previewStage = get('preview-stage');
const previewSize = get('preview-size');
const status = get('status');
const error = get('error');
const openFile = get('file');
const download = get('download');
const toggleCode = get('toggle-code');
const copy = get('copy');
const editSvg = get('edit-svg');
const applySvg = get('apply-svg');
const restorePacket = get('restore-packet');
const motion = get('motion');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const encoder = new TextEncoder();
const parser = new DOMParser();
const compiler = new Worker(new URL('./compiler-worker.js', import.meta.url), { type: 'module' });
const initialExample = examples.find(example => example.id === requestedExample)
  ?? examples.find(example => example.id === 'deep-signal');
let documentName = initialExample.id;
let selectedExample;
let lastValid;
let blobUrl;
let timer;
let revision = 0;
let revealRevision;
let ready = false;
let editorView = 'packed';
let loading = false;
let copyTimer;

function updateEditorMeta() {
  const showingSvg = editorView !== 'packed';
  const bytes = encoder.encode(showingSvg ? svgCode.value : source.value).length;
  get('filename').textContent = documentName + (showingSvg ? '.svg' : '.tokensvg');
  get('code-size').textContent = bytes >= 1000 ? (bytes / 1000).toFixed(1) + ' kB' : bytes + ' B';
  copy.disabled = editorView === 'edit' ? !svgCode.value : showingSvg ? !ready : !isPacked(source.value);
  toggleCode.disabled = !showingSvg && !ready;
  restorePacket.hidden = showingSvg || !lastValid || loading || ready;
}

function setReady(value) {
  ready = value;
  download.disabled = !value;
  editSvg.disabled = loading || !lastValid;
  applySvg.disabled = loading;
  updateEditorMeta();
}

function begin(message, opening = false) {
  clearTimeout(timer);
  loading = opening;
  setReady(false);
  error.hidden = true;
  source.removeAttribute('aria-invalid');
  svgCode.removeAttribute('aria-invalid');
  status.textContent = message;
  return ++revision;
}

function render(reveal = false) {
  const request = begin('Rendering');
  revealRevision = reveal ? request : undefined;
  const native = source.value.trimStart().startsWith('<');
  compiler.postMessage({
    revision: request, packet: source.value, native, name: native ? 'pasted-svg' : undefined, motion: motion.value,
  });
}

function showError(message) {
  loading = false;
  setReady(false);
  error.textContent = message;
  error.hidden = false;
  const field = editorView === 'edit' ? svgCode : source;
  field.setAttribute('aria-invalid', 'true');
  status.textContent = blobUrl ? 'Last valid preview' : 'SVG could not render';
  get('live-dot').setAttribute('data-error', '');
}

function selectExample(example) {
  selectedExample = example;
  for (const [id, card] of exampleCards) card.setAttribute('aria-pressed', String(id === example));
}

function showPacket(packet, name, example) {
  source.value = packet;
  source.scrollTop = 0;
  documentName = name;
  selectExample(example);
  if (editorView === 'edit') setEditorView('packed');
  else updateEditorMeta();
}

function svgSize(svg) {
  const root = parser.parseFromString(svg, 'image/svg+xml').documentElement;
  const bounds = root.getAttribute('viewBox')?.split(/[\s,]+/u).slice(2);
  const width = root.getAttribute('width') ?? bounds?.[0];
  const height = root.getAttribute('height') ?? bounds?.[1];
  return width && height ? width + ' × ' + height : 'SVG';
}

compiler.addEventListener('error', event => showError(event.message || 'The renderer could not start.'));
compiler.addEventListener('message', ({ data }) => {
  if (data.revision !== revision) return;
  if (!data.ok) {
    const { message, location } = data.diagnostics[0];
    showError(location ? 'Line ' + location.line + ', column ' + location.column + ' · ' + message : message);
    return;
  }
  if (data.intent === 'edit-svg') {
    loading = false;
    svgCode.value = data.editableSvg;
    svgCode.scrollTop = 0;
    setEditorView('edit');
    setReady(false);
    status.textContent = 'Editing SVG';
    get('live-dot').removeAttribute('data-error');
    svgCode.focus({ preventScroll: true });
    return;
  }
  const draft = data.intent === 'svg-draft';
  if (draft) {
    source.value = data.packet;
  } else if (data.name) {
    showPacket(data.packet.trimEnd(), data.name);
    if (data.motion !== motion.value) {
      render();
      return;
    }
  }
  loading = false;
  const size = svgSize(data.svg);
  previewSize.textContent = size;
  const previousUrl = blobUrl;
  blobUrl = URL.createObjectURL(new Blob([data.svg], { type: 'image/svg+xml' }));
  image.src = blobUrl;
  if (!draft) svgCode.value = data.svg;
  if (previousUrl) URL.revokeObjectURL(previousUrl);
  status.textContent = 'Ready';
  get('live-dot').removeAttribute('data-error');
  if (!draft) lastValid = { packet: source.value, name: documentName, example: selectedExample };
  setReady(true);
  if (data.revision === revealRevision) {
    requestAnimationFrame(() => {
      if (data.revision === revision && document.activeElement === preview) {
        preview.scrollIntoView({ block: 'start', behavior: motionPreference.matches ? 'instant' : 'smooth' });
      }
    });
  }
});

function queueEdit() {
  begin('Rendering');
  selectExample();
  timer = setTimeout(render, 150);
}

function queueSvgDraft() {
  const request = begin('Packing SVG');
  timer = setTimeout(() => packSvgDraft(request, 'svg-draft'), 150);
}

function packSvgDraft(request, intent) {
  compiler.postMessage({
    revision: request, packet: svgCode.value, native: true, name: documentName, motion: motion.value, intent,
  });
}

function applySvgDraft() {
  packSvgDraft(begin('Packing SVG', true));
}

function pasteSvg(event) {
  const text = event.clipboardData?.getData('text/plain') ?? '';
  // Only a whole SVG replaces the document. Ordinary SVG fragments still paste at the caret.
  if (!/^\s*(?:<\?xml\s[^?]*\?>\s*)?(?:<!--(?:(?!-->)[\s\S])*-->\s*)*<(?:svg(?=[\s/>])|!DOCTYPE\s+svg(?=[\s>]))/u.test(text)) return;
  event.preventDefault();
  if (editorView === 'edit') {
    svgCode.value = text;
    applySvgDraft();
  } else {
    setEditorView('packed');
    source.value = text;
    source.focus({ preventScroll: true });
    queueEdit();
  }
}

source.addEventListener('input', queueEdit);
source.addEventListener('paste', pasteSvg);
svgCode.addEventListener('paste', pasteSvg);
svgCode.addEventListener('input', () => {
  if (editorView === 'edit') queueSvgDraft();
});

function restoreLastPacket() {
  if (!lastValid) return;
  setEditorView('packed');
  showPacket(lastValid.packet, lastValid.name, lastValid.example);
  source.focus({ preventScroll: true });
  render();
}

restorePacket.addEventListener('click', restoreLastPacket);
get('cancel-svg').addEventListener('click', restoreLastPacket);
editSvg.addEventListener('click', () => {
  if (!lastValid) return;
  const request = begin('Preparing SVG', true);
  compiler.postMessage({ revision: request, packet: lastValid.packet, motion: 'static', intent: 'edit-svg' });
});
applySvg.addEventListener('click', applySvgDraft);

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

function setEditorView(view) {
  editorView = view;
  const showingSvg = view !== 'packed';
  const editing = view === 'edit';
  source.hidden = showingSvg;
  svgCode.hidden = !showingSvg;
  svgCode.readOnly = !editing;
  wordTools.hidden = editing;
  get('svg-edit-tools').hidden = !editing;
  editorLabel.htmlFor = showingSvg ? svgCode.id : source.id;
  editorLabel.textContent = editing ? 'SVG source' : showingSvg ? 'SVG code' : 'Packed words';
  toggleCode.hidden = editing;
  toggleCode.textContent = showingSvg ? 'Show packed words' : 'Show SVG';
  clearTimeout(copyTimer);
  copy.querySelector('span').textContent = 'Copy';
  updateEditorMeta();
}

toggleCode.addEventListener('click', () => {
  setEditorView(editorView === 'packed' ? 'svg' : 'packed');
});

copy.addEventListener('click', async () => {
  const label = copy.querySelector('span');
  const field = editorView === 'packed' ? source : svgCode;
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
  previewStage.dataset.backdrop = event.currentTarget.value;
});

function useSystemMotion() {
  motion.value = motionPreference.matches ? 'static' : 'enabled';
}
useSystemMotion();
motionPreference.addEventListener('change', () => {
  useSystemMotion();
  if (source.value && !loading && editorView !== 'edit') render();
});
motion.addEventListener('change', () => { if (source.value && !loading && editorView !== 'edit') render(); });

async function loadExample(example, reveal = false) {
  const request = begin('Loading example', true);
  try {
    const text = await sources['../examples/' + example.id + '.tokensvg']();
    if (request !== revision) return;
    showPacket(text.trimEnd(), example.id, example.id);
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
