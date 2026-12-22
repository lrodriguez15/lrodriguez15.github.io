/* ───────────────────────────────────────────────────────────────────────────
   Site behaviour: theme (light/dark) and language (EN/ES).
   Both choices persist in localStorage and apply on every page that loads
   this file. Pages with no toggle buttons still get the stored preference.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var root = document.documentElement;
  var THEME_KEY = 'lr-theme';
  var LANG_KEY  = 'lr-lang';

  function store(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* private mode */ }
  }
  function read(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  /* ── Theme: dark unless the visitor picks light ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    labelThemeButton();
  }

  /* The button is only an icon, so its name for screen readers follows theme and language. */
  function labelThemeButton() {
    var dark = root.getAttribute('data-theme') === 'dark';
    var text = root.getAttribute('data-lang') === 'es'
      ? (dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro')
      : (dark ? 'Switch to light theme' : 'Switch to dark theme');
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.setAttribute('aria-label', text);
    });
  }

  applyTheme(read(THEME_KEY) || 'dark');

  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('[data-theme-toggle]');
    if (!btn) return;
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    store(THEME_KEY, next);
  });

  /* ── Language ──────────────────────────────────────────────────────────── */
  function applyLang(lang) {
    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', lang);
    document.querySelectorAll('[data-lang-set]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lang-set') === lang));
    });
    labelThemeButton();
  }

  function preferredLang() {
    var saved = read(LANG_KEY);
    if (saved === 'en' || saved === 'es') return saved;
    var nav = (navigator.language || 'en').toLowerCase();
    return nav.indexOf('es') === 0 ? 'es' : 'en';
  }

  if (document.querySelector('.lang-en, .lang-es, [data-lang-set]')) {
    applyLang(preferredLang());
  }

  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('[data-lang-set]');
    if (!btn) return;
    var lang = btn.getAttribute('data-lang-set');
    applyLang(lang);
    store(LANG_KEY, lang);
  });
})();
