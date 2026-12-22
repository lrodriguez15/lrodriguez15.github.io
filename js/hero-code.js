/* ───────────────────────────────────────────────────────────────────────────
   The word "Code" in the headline of the home page. Pressing it types out the
   T-shirt Leo wears in the photo; pressing it again puts it away.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var box = document.getElementById('heroShirt');
  if (!box) return;

  var words = [].slice.call(document.querySelectorAll('.hero-code'));   // one per language
  var screen = box.querySelector('pre');
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SHIRT = 'try {\n  // Code a happy life\n} catch (Exception e) {\n  // Debug it\n}';
  var timer = null;

  function type(n) {
    screen.textContent = SHIRT.slice(0, n);
    if (n < SHIRT.length) timer = setTimeout(function () { type(n + 1); }, 28);
  }

  words.forEach(function (w) {
    w.addEventListener('click', function () {
      var open = box.hidden;
      clearTimeout(timer);
      box.hidden = !open;
      words.forEach(function (x) { x.setAttribute('aria-expanded', String(open)); });
      if (open) type(still ? SHIRT.length : 0);
    });
  });
})();
