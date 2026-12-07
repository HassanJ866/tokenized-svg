import { mountGallery } from './example-gallery.js';

const menu = document.querySelector('.menu-button');
const nav = document.getElementById('site-nav');
const desktop = matchMedia('(min-width: 760px)');

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('is-open', open);
}

menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
nav.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false);
});
desktop.addEventListener('change', () => setMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});

mountGallery(document.getElementById('examples'), example => {
  const card = document.createElement('a');
  card.className = 'gallery-card';
  card.href = `./playground/?example=${encodeURIComponent(example.id)}`;
  return card;
});
