/* ───────────────────────────────────────────────────────────────────────────
   The tabs above the home-page demos. Each button names its panel with
   aria-controls; only the selected panel is shown.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.demo-tabs [role="tab"]'));

  function select(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { select(tab); });
    tab.addEventListener('keydown', function (ev) {
      var step = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      var next = tabs[(i + step + tabs.length) % tabs.length];
      select(next);
      next.focus();
      ev.preventDefault();
    });
  });
})();
