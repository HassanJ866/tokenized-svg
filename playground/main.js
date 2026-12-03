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
const trialImage = get('trial-image');
const trialMessage = get('trial-message');
const showOriginal = get('show-original');
const exportLabel = get('export-label');
const error = get('error');
const openFile = get('file');
const download = get('download');
const toggleCode = get('toggle-code');
const copy = get('copy');
const editSvg = get('edit-svg');
const applySvg = get('apply-svg');
const swapWords = get('swap-words');
const removeWord = get('remove-word');
const restorePacket = get('restore-packet');
const wordChange = get('word-change');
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
let trialUrl;
let timer;
let revision = 0;
let revealRevision;
let ready = false;
let editorView = 'packed';
let loading = false;
let copyTimer;
let trialPacket;
const triedWords = { swap: new Set(), remove: new Set() };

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
  swapWords.disabled = !value;
  removeWord.disabled = !value;
  updateEditorMeta();
}

function begin(message, opening = false) {
  clearTimeout(timer);
  clearTrial();
  loading = opening;
  setReady(false);
  wordChange.textContent = '';
  error.hidden = true;
  source.removeAttribute('aria-invalid');
  svgCode.removeAttribute('aria-invalid');
  status.textContent = message;
  return ++revision;
}

function render(reveal = false) {
  const request = begin('Rendering');
  revealRevision = reveal ? request : undefined;
  compiler.postMessage({ revision: request, packet: source.value, motion: motion.value });
}

function showError(message) {
  clearTrial();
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
  wordChange.textContent = '';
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

function clearTrialImage() {
  trialImage.hidden = true;
  trialImage.removeAttribute('src');
  if (trialUrl) URL.revokeObjectURL(trialUrl);
  trialUrl = undefined;
}

function showTrial(label, svg) {
  clearTrialImage();
  image.hidden = true;
  showOriginal.hidden = false;
  exportLabel.textContent = 'Export original SVG';
  status.textContent = label;
  trialMessage.hidden = Boolean(svg);
  trialMessage.textContent = svg ? '' : label;
  previewSize.textContent = svg ? svgSize(svg) : '';
  if (svg) {
    trialUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    trialImage.src = trialUrl;
    trialImage.hidden = false;
  }
}

function clearTrial() {
  if (showOriginal.hidden) return;
  clearTrialImage();
  trialMessage.hidden = true;
  showOriginal.hidden = true;
  image.hidden = false;
  wordChange.textContent = '';
  exportLabel.textContent = 'Export SVG';
  previewSize.textContent = lastValid?.size ?? '';
  status.textContent = 'Ready';
}

showOriginal.addEventListener('click', () => {
  revision++;
  clearTrial();
  swapWords.focus({ preventScroll: true });
});

compiler.addEventListener('error', event => showError(event.message || 'The renderer could not start.'));
compiler.addEventListener('message', ({ data }) => {
  if (data.revision !== revision) return;
  if (data.intent === 'experiment') {
    const outcome = data.ok ? 'The edited packet passed validation.' : data.diagnostics[0].message;
    wordChange.textContent += ' ' + outcome;
    if (data.ok) showTrial('Edited packet rendered', data.svg);
    else if (data.recoveredSvg) {
      showTrial('Partial SVG recovered', data.recoveredSvg);
      wordChange.textContent += ' Showing artwork decoded before the edit.';
    } else showTrial('No image decoded');
    previewStage.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    return;
  }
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
  if (data.name) {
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
  svgCode.value = data.svg;
  if (previousUrl) URL.revokeObjectURL(previousUrl);
  status.textContent = 'Ready';
  get('live-dot').removeAttribute('data-error');
  lastValid = { packet: source.value, name: documentName, example: selectedExample, size };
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

source.addEventListener('input', queueEdit);
svgCode.addEventListener('input', () => {
  if (editorView === 'edit') begin('SVG changes pending');
});

function randomWord(words) {
  return words[Math.floor(Math.random() * words.length)];
}

function tryWordEdit(action) {
  if (!ready) return;
  const packet = source.value;
  if (packet !== trialPacket) {
    trialPacket = packet;
    triedWords.swap.clear();
    triedWords.remove.clear();
  }
  // Keep the format marker and the final word, which contains the end bit.
  const words = [...packet.matchAll(/\S+/gu)].slice(1, -1);
  // Prefer words after the 8-byte header so the decoder reaches the compressed data.
  const body = words.slice(5);
  const candidates = body.length > 2 ? body : words;
  const tried = triedWords[action];
  const untried = candidates.filter(word => !tried.has(word.index));
  if (!untried.length) tried.clear();
  const available = untried.length ? untried : candidates;
  const first = randomWord(available);
  if (!first) return;
  tried.add(first.index);
  const describeWord = word => 'word ' + (words.indexOf(word) + 1) + ' (“' + word[0] + '”)';
  let firstAffected = first;
  let changed;
  if (action === 'swap') {
    const different = word => word[0] !== first[0];
    const newPartners = available.filter(different);
    const bodyPartners = newPartners.length ? newPartners : candidates.filter(different);
    const other = randomWord(bodyPartners.length ? bodyPartners : words.filter(different));
    if (!other) {
      wordChange.textContent = 'A swap needs two different words in the packet.';
      return;
    }
    tried.add(other.index);
    const [left, right] = first.index < other.index ? [first, other] : [other, first];
    firstAffected = left;
    changed = packet.slice(0, left.index) + right[0] + packet.slice(left.index + left[0].length, right.index) +
      left[0] + packet.slice(right.index + right[0].length);
    wordChange.textContent = 'Swapped ' + describeWord(left) + ' with ' + describeWord(right) + ' in a test copy.';
  } else {
    changed = packet.slice(0, first.index) + packet.slice(first.index + first[0].length);
    wordChange.textContent = 'Removed ' + describeWord(first) + ' from a test copy, cutting 15 bits.';
  }
  showTrial('Decoding edited packet…');
  compiler.postMessage({
    revision: ++revision,
    packet: changed,
    motion: motion.value,
    intent: 'experiment',
    wordsBeforeEdit: words.indexOf(firstAffected),
  });
}

swapWords.addEventListener('click', () => tryWordEdit('swap'));
removeWord.addEventListener('click', () => tryWordEdit('remove'));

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
applySvg.addEventListener('click', () => {
  const request = begin('Packing SVG', true);
  compiler.postMessage({ revision: request, packet: svgCode.value, native: true, name: documentName, motion: motion.value });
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

function setEditorView(view) {
  editorView = view;
  const showingSvg = view !== 'packed';
  const editing = view === 'edit';
  source.hidden = showingSvg;
  svgCode.hidden = !showingSvg;
  svgCode.readOnly = !editing;
  wordTools.hidden = editing;
  get('svg-edit-tools').hidden = !editing;
  get('preview-trials').hidden = showingSvg;
  if (showingSvg && !showOriginal.hidden) {
    revision++;
    clearTrial();
  }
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
