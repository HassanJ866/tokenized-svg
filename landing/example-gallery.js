import { exampleCatalog } from '../examples/catalog.mjs';
import tokenUsage from '../examples/token-usage.json';

const images = import.meta.glob('../examples/*.svg', { eager: true, import: 'default', query: '?url&no-inline' });
const previews = import.meta.glob('./thumbnails/*-480.webp', { eager: true, import: 'default', query: '?url&no-inline' });

const filters = [
  ['all', 'All'],
  ['tropical', 'Happy Art Tropical'],
  ['swiss', 'Swiss modernist'],
  ['pixel', 'Pixel art'],
  ['woodblock', 'Woodblock'],
  ['isometric', 'Isometric'],
  ['paper', 'Paper cut'],
  ['showcase', 'Light & materials'],
];

export const examples = exampleCatalog.map(example => ({ ...example, image: images[`../examples/${example.id}.svg`] }));

function tokenStat(id) {
  const { tsvgTokens, packedTokens, nativeTokens, packedSavingsPercent } = tokenUsage.counts[id];
  const percent = Math.abs(packedSavingsPercent).toFixed(1);
  const stat = document.createElement('span');
  stat.className = 'gallery-token-stat';
  if (packedTokens > nativeTokens) stat.dataset.trend = 'increase';
  const direction = packedTokens < nativeTokens ? 'fewer' : 'more';
  stat.textContent = packedTokens === nativeTokens ? 'Same token count' : `${percent}% ${direction} tokens`;
  stat.title = `${packedTokens.toLocaleString('en-US')} packed TSVG tokens · ${tsvgTokens.toLocaleString('en-US')} editable TSVG tokens · ${nativeTokens.toLocaleString('en-US')} minified SVG tokens`;
  return stat;
}

export function mountGallery(section, createCard) {
  const list = section.querySelector('[data-gallery-items]');
  const options = section.querySelector('[data-gallery-filters]');
  const status = section.querySelector('[data-gallery-status]');
  const thumbnails = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      target.src = target.dataset.src;
      delete target.dataset.src;
      thumbnails.unobserve(target);
    }
  }, { rootMargin: '950px 0px' });
  section.querySelector('[data-gallery-tokenizer]').textContent = tokenUsage.tokenizer;
  const cards = new Map(examples.map(example => {
    const preview = previews[`./thumbnails/${example.id}-480.webp`] ?? example.image;
    const thumb = new Image(720, 480);
    thumb.alt = '';
    thumb.decoding = 'async';
    thumb.fetchPriority = 'low';
    if (thumbnails) {
      thumb.dataset.src = preview;
      thumbnails.observe(thumb);
    } else {
      thumb.loading = 'lazy';
      thumb.src = preview;
    }
    const caption = document.createElement('span');
    caption.className = 'gallery-caption';
    const name = document.createElement('strong');
    name.textContent = example.title;
    const description = document.createElement('small');
    description.textContent = example.description;
    const savings = tokenStat(example.id);
    caption.append(name, description, savings);
    const card = createCard(example, { caption, description, savings });
    card.dataset.example = example.id;
    card.dataset.style = example.style;
    card.append(thumb, caption);
    return [example.id, card];
  }));
  list.replaceChildren(...cards.values());

  const chips = new Map();
  function showStyle(style) {
    let visible = 0;
    for (const card of cards.values()) {
      card.hidden = style !== 'all' && card.dataset.style !== style;
      if (!card.hidden) visible++;
    }
    for (const [value, chip] of chips) chip.setAttribute('aria-pressed', String(value === style));
    status.textContent = `${visible} ${visible === 1 ? 'example' : 'examples'}`;
  }

  for (const [style, label] of filters) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'gallery-filter';
    chip.textContent = label;
    chip.setAttribute('aria-controls', list.id);
    chip.addEventListener('click', () => showStyle(style));
    options.append(chip);
    chips.set(style, chip);
  }
  showStyle('all');
  return cards;
}
