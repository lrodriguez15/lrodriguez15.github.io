/* ───────────────────────────────────────────────────────────────────────────
   The submenu of the home page: marks the part of the page that is in view.
   The links are plain anchors in index.html and work without this file.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var row = document.querySelector('.sub-inner');
  if (!row) return;

  var links = [].slice.call(row.querySelectorAll('a'));
  var parts = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  var current = null, waiting = false;

  function mark() {
    waiting = false;
    var line = row.getBoundingClientRect().bottom + 80, now = -1;
    parts.forEach(function (el, i) { if (el.getBoundingClientRect().top <= line) now = i; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) now = parts.length - 1;
    if (now === current) return;
    current = now;
    links.forEach(function (a, i) {
      a.classList.toggle('is-current', i === now);
      if (i === now) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    /* On a phone the row scrolls sideways, so bring the marked link into sight. */
    var a = links[Math.max(now, 0)];
    row.scrollTo({ left: a.offsetLeft - (row.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
  }
  function later() { if (!waiting) { waiting = true; requestAnimationFrame(mark); } }

  window.addEventListener('scroll', later, { passive: true });
  window.addEventListener('resize', later);
  mark();
})();
