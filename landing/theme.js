const root = document.documentElement;
const toggle = document.querySelector('[data-theme-toggle]');
const storageKey = 'tokenized-svg-theme';

function showTheme(isDark) {
  root.dataset.theme = isDark ? 'dark' : 'light';
  toggle?.setAttribute('aria-pressed', String(isDark));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#1c1820' : '#fff9ee');
}

showTheme(root.dataset.theme === 'dark');

if (toggle) {
  toggle.addEventListener('click', () => {
    const isDark = root.dataset.theme !== 'dark';
    showTheme(isDark);
    try { localStorage.setItem(storageKey, root.dataset.theme); } catch { /* The active page still uses the selected theme. */ }
  });
}
