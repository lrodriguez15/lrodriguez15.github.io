/* ───────────────────────────────────────────────────────────────────────────
   Deck viewer — renders a Beamer PDF as slides, on the page.

   Replaces the <object data="...pdf"> embed, which iOS Safari refuses to
   render, so the decks are readable on a phone. Renders each page to a canvas
   with PDF.js, which works everywhere.

   Markup:
     <div class="deck" data-pdf="../files/at/at-05-slides.pdf"></div>

   Keyboard: ← → · Home End · G index · F fullscreen · Esc close
   Touch:    swipe left / right
   Deep link: #slide=7

   PDF.js loads from the CDN only when a deck is present on the page. If it
   cannot load, the download link stays as the fallback.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var decks = document.querySelectorAll('.deck[data-pdf]');
  if (!decks.length) return;

  var PDFJS_VER = '3.11.174';
  var BASE = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + PDFJS_VER + '/';

  function t(en, es) {
    return document.documentElement.getAttribute('data-lang') === 'es' ? es : en;
  }

  function loadPdfJs() {
    if (window.__pdfjsPromise) return window.__pdfjsPromise;
    window.__pdfjsPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = BASE + 'pdf.min.js';
      s.onload = function () {
        if (!window.pdfjsLib) { reject(new Error('pdfjsLib missing')); return; }
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = BASE + 'pdf.worker.min.js';
        resolve(window.pdfjsLib);
      };
      s.onerror = function () { reject(new Error('pdf.js failed to load')); };
      document.head.appendChild(s);
    });
    return window.__pdfjsPromise;
  }

  function build(el) {
    var url = el.getAttribute('data-pdf');

    el.innerHTML =
      '<div class="deck-stage">' +
        '<canvas class="deck-canvas"></canvas>' +
        '<button class="deck-arrow deck-arrow-prev" type="button" aria-label="' + t('Previous slide','Diapositiva anterior') + '">&#8249;</button>' +
        '<button class="deck-arrow deck-arrow-next" type="button" aria-label="' + t('Next slide','Siguiente diapositiva') + '">&#8250;</button>' +
        '<p class="deck-msg">' + t('Loading slides…','Cargando diapositivas…') + '</p>' +
      '</div>' +
      '<div class="deck-bar">' +
        '<button class="deck-btn" type="button" data-act="prev" aria-label="' + t('Previous','Anterior') + '">&#8592;</button>' +
        '<span class="deck-count"><b class="deck-cur">–</b> / <span class="deck-total">–</span></span>' +
        '<button class="deck-btn" type="button" data-act="next" aria-label="' + t('Next','Siguiente') + '">&#8594;</button>' +
        '<span class="deck-gap"></span>' +
        '<button class="deck-btn" type="button" data-act="index">' + t('Index','Índice') + '</button>' +
        '<button class="deck-btn" type="button" data-act="full">' + t('Fullscreen','Pantalla completa') + '</button>' +
        '<a class="deck-btn" href="' + url + '" download>PDF &#8595;</a>' +
      '</div>' +
      '<div class="deck-index" hidden><div class="deck-thumbs"></div></div>';

    var stage   = el.querySelector('.deck-stage');
    var canvas  = el.querySelector('.deck-canvas');
    var ctx     = canvas.getContext('2d');
    var msg     = el.querySelector('.deck-msg');
    var curEl   = el.querySelector('.deck-cur');
    var totEl   = el.querySelector('.deck-total');
    var indexEl = el.querySelector('.deck-index');
    var thumbs  = el.querySelector('.deck-thumbs');

    var pdf = null, page = 1, total = 0, rendering = false, queued = null, thumbsDone = false;

    function pad(n) { return (n < 10 ? '0' : '') + n; }

    function render(n) {
      if (!pdf) return;
      if (!stage.clientWidth) {            // not laid out yet — try next frame
        requestAnimationFrame(function () { render(n); });
        return;
      }
      if (rendering) { queued = n; return; }
      rendering = true;
      pdf.getPage(n).then(function (pg) {
        var dpr   = Math.min(window.devicePixelRatio || 1, 2);
        var wCss  = stage.clientWidth || 800;
        var base  = pg.getViewport({ scale: 1 });
        var scale = wCss / base.width;
        var vp    = pg.getViewport({ scale: scale * dpr });

        canvas.width  = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        canvas.style.width  = '100%';
        canvas.style.height = 'auto';

        return pg.render({ canvasContext: ctx, viewport: vp }).promise;
      }).then(function () {
        rendering = false;
        if (queued !== null) { var q = queued; queued = null; render(q); }
      }).catch(function (err) {
        rendering = false;
        if (window.console) console.warn('deck: page ' + n + ' failed to render', err);
      });
    }

    function go(n, pushHash) {
      if (!total) return;
      page = Math.max(1, Math.min(total, n));
      curEl.textContent = pad(page);
      render(page);
      if (pushHash !== false && decks.length === 1) {
        try { history.replaceState(null, '', '#slide=' + page); } catch (e) {}
      }
      [].forEach.call(thumbs.children, function (b, i) {
        b.classList.toggle('is-cur', i + 1 === page);
      });
    }

    function makeThumbs() {
      if (thumbsDone || !pdf) return;
      thumbsDone = true;
      for (var i = 1; i <= total; i++) {
        (function (n) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'deck-thumb' + (n === page ? ' is-cur' : '');
          b.innerHTML = '<canvas></canvas><span>' + pad(n) + '</span>';
          b.addEventListener('click', function () {
            go(n); indexEl.hidden = true; el.classList.remove('is-indexing');
          });
          thumbs.appendChild(b);
          pdf.getPage(n).then(function (pg) {
            var c = b.querySelector('canvas');
            var base = pg.getViewport({ scale: 1 });
            var vp = pg.getViewport({ scale: 220 / base.width });
            c.width = Math.round(vp.width); c.height = Math.round(vp.height);
            return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
          }).catch(function () {});
        })(i);
      }
    }

    el.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-act], .deck-arrow');
      if (!btn) return;
      if (btn.classList.contains('deck-arrow-prev')) return go(page - 1);
      if (btn.classList.contains('deck-arrow-next')) return go(page + 1);
      var act = btn.getAttribute('data-act');
      if (act === 'prev') go(page - 1);
      else if (act === 'next') go(page + 1);
      else if (act === 'index') {
        var open = indexEl.hidden;
        indexEl.hidden = !open;
        el.classList.toggle('is-indexing', open);
        if (open) makeThumbs();
      } else if (act === 'full') {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (el.requestFullscreen) el.requestFullscreen();
      }
    });

    el.setAttribute('tabindex', '0');
    el.addEventListener('keydown', function (ev) {
      var k = ev.key;
      if (k === 'ArrowRight' || k === 'PageDown' || k === ' ') { ev.preventDefault(); go(page + 1); }
      else if (k === 'ArrowLeft' || k === 'PageUp') { ev.preventDefault(); go(page - 1); }
      else if (k === 'Home') { ev.preventDefault(); go(1); }
      else if (k === 'End') { ev.preventDefault(); go(total); }
      else if (k === 'g' || k === 'G' || k === 'i' || k === 'I') {
        ev.preventDefault();
        var open = indexEl.hidden;
        indexEl.hidden = !open; el.classList.toggle('is-indexing', open);
        if (open) makeThumbs();
      } else if (k === 'f' || k === 'F') {
        ev.preventDefault();
        if (document.fullscreenElement) document.exitFullscreen();
        else if (el.requestFullscreen) el.requestFullscreen();
      } else if (k === 'Escape' && !indexEl.hidden) {
        indexEl.hidden = true; el.classList.remove('is-indexing');
      }
    });

    var tx = null, ty = null;
    stage.addEventListener('touchstart', function (ev) {
      tx = ev.changedTouches[0].clientX; ty = ev.changedTouches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', function (ev) {
      if (tx === null) return;
      var dx = ev.changedTouches[0].clientX - tx;
      var dy = ev.changedTouches[0].clientY - ty;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.6) go(dx < 0 ? page + 1 : page - 1);
      tx = ty = null;
    }, { passive: true });

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt); rt = setTimeout(function () { render(page); }, 150);
    });
    document.addEventListener('fullscreenchange', function () { setTimeout(function () { render(page); }, 60); });

    loadPdfJs().then(function (lib) {
      return lib.getDocument(url).promise;
    }).then(function (doc) {
      pdf = doc; total = doc.numPages;
      totEl.textContent = pad(total);
      msg.remove();
      el.classList.add('is-ready');
      var start = 1;
      var m = /#slide=(\d+)/.exec(location.hash);
      if (m && decks.length === 1) start = parseInt(m[1], 10) || 1;
      go(start, false);
    }).catch(function () {
      el.classList.add('is-failed');
      msg.innerHTML = t('The slide viewer could not load. ', 'No se pudo cargar el visor. ') +
        '<a href="' + url + '">' + t('Open the PDF instead', 'Abre el PDF') + ' &#8599;</a>';
    });
  }

  // Only build a deck once it is close to the viewport.
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { io.unobserve(e.target); build(e.target); }
      });
    }, { rootMargin: '600px' });
    [].forEach.call(decks, function (d) { io.observe(d); });
  } else {
    [].forEach.call(decks, build);
  }
})();
