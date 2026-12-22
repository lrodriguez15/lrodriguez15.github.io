/* ───────────────────────────────────────────────────────────────────────────
   The career map on the home page.

   Everything it shows comes from the <li class="stop"> list in index.html:
   edit a date or a text there and the pins, route and timeline follow.
   No libraries, no tile server. Without JavaScript the list is still readable.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var box = document.getElementById('careerMap');
  var geo = window.CAREER_GEO;
  if (!box || !geo) return;

  var NS = 'http://www.w3.org/2000/svg', UNIT = 100;
  var root = document.documentElement;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var view = box.querySelector('.cmap-view'), time = box.querySelector('.cmap-time');
  var bar = box.querySelector('.cmap-bar'), allBtn = box.querySelector('.cmap-all'), list = box.querySelector('.stops');

  function px(lon) { return lon * UNIT; }
  function py(lat) { return -Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI * UNIT; }
  function nowYear() { var d = new Date(); return d.getFullYear() + d.getMonth() / 12; }
  function text(el) {                              // text in the visible language
    var es = root.getAttribute('data-lang') === 'es';
    var one = el.querySelector(es ? '.lang-es' : '.lang-en');
    return (one || el).textContent.trim();
  }

  var stops = [].map.call(list.querySelectorAll('.stop'), function (li, i) {
    var d = li.dataset;
    return {
      li: li, i: i, x: px(+d.lon), y: py(+d.lat), zoom: +d.zoom,
      from: +d.from, to: d.to === 'now' ? nowYear() : +d.to,
      label: d.label, bar: d.bar, group: d.group || 's' + i, key: d.lon + ',' + d.lat,
      towns: (d.towns || '').split(';').filter(Boolean).map(function (t) {
        var p = t.split(','); return { name: p[0], x: px(+p[1]), y: py(+p[2]), side: p[3] };
      })
    };
  });

  /* One pin per place, even when it was home twice. */
  var places = [];
  stops.forEach(function (s) {
    var p = places.filter(function (q) { return q.key === s.key; })[0];
    if (!p) { p = { key: s.key, x: s.x, y: s.y, label: s.label, side: s.li.dataset.side, stops: [] }; places.push(p); }
    p.stops.push(s); s.place = p;
  });

  /* ── Build the SVG ─────────────────────────────────────────────────────── */
  function svgEl(name, cls, parent, d) {
    var e = document.createElementNS(NS, name);
    e.setAttribute('class', cls);
    if (d) e.setAttribute('d', d);
    parent.appendChild(e);
    return e;
  }
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  view.appendChild(svg);
  svgEl('path', 'm-land', svg, geo.land);
  svgEl('path', 'm-lake', svg, geo.lakes);
  svgEl('path', 'm-state', svg, geo.states);
  svgEl('path', 'm-border', svg, geo.borders);

  var legs = [];
  for (var n = 1; n < stops.length; n++) {
    var a = stops[n - 1], b = stops[n];
    var dx = b.x - a.x, dy = b.y - a.y;
    var bend = dx > 0 ? 0.18 : -0.18;              // always bow towards the north
    legs.push(svgEl('path', 'm-leg', svg, 'M' + a.x + ' ' + a.y + 'Q' +
      ((a.x + b.x) / 2 + dy * bend) + ' ' + ((a.y + b.y) / 2 - dx * bend) + ' ' + b.x + ' ' + b.y));
  }
  var pins = document.createElement('div');
  pins.className = 'cmap-pins';
  view.appendChild(pins);

  /* ── Camera ────────────────────────────────────────────────────────────── */
  var W = 0, H = 0, cam = null, target = null, anim = null;
  var active = stops.length - 1, overview = true;

  function fit(items, pad) {
    var xs = items.map(function (p) { return p.x; }), ys = items.map(function (p) { return p.y; });
    var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs);
    var y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2,
             s: Math.min((W - 2 * pad) / Math.max(x1 - x0, 1), (H - 2 * pad) / Math.max(y1 - y0, 1)) };
  }
  function aim() {
    if (overview) { var o = fit(places, W < 600 ? 36 : 90); o.y -= 10 / o.s; return o; }
    var s = stops[active], span = s.zoom * (W < 600 ? 0.6 : 1);
    return { x: s.x, y: s.y, s: W / (span * UNIT) };
  }

  function goTo(jump) {
    target = aim();
    if (anim) cancelAnimationFrame(anim);
    if (jump || still || !cam) { cam = target; paint(); return; }
    var from = cam, t0 = null, far = Math.hypot(from.x - target.x, from.y - target.y);
    /* Pull back mid-flight on long hops so the crossing is visible. */
    var low = Math.min(from.s, target.s, far ? W / (far * 1.7) : Infinity);
    var dip = Math.log(low / Math.min(from.s, target.s));
    anim = requestAnimationFrame(function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / 1100), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(2 - 2 * p, 3) / 2;
      cam = {
        x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e,
        s: Math.exp(Math.log(from.s) + (Math.log(target.s) - Math.log(from.s)) * e + dip * Math.sin(Math.PI * e))
      };
      if (p === 1) cam = target;
      paint();
      if (p < 1) anim = requestAnimationFrame(step);
    });
  }

  /* ── Pins, grouped when they would overlap ─────────────────────────────── */
  function sx(p) { return (p.x - cam.x) * cam.s + W / 2; }
  function sy(p) { return (p.y - cam.y) * cam.s + H / 2; }

  function paint() {
    svg.setAttribute('viewBox', [cam.x - W / 2 / cam.s, cam.y - H / 2 / cam.s, W / cam.s, H / cam.s].join(' '));
    var groups = [];
    places.forEach(function (p) {
      var x = sx(p), y = sy(p);
      var g = groups.filter(function (q) { return Math.hypot(q.x - x, q.y - y) < 25; })[0];
      if (g) g.places.push(p); else groups.push({ x: x, y: y, places: [p] });
    });
    /* Reuse the buttons while the grouping is unchanged, so focus survives a move. */
    var sig = groups.map(function (g) { return g.places.map(function (p) { return p.key; }).join('+'); }).join('|');
    if (sig !== pins.dataset.sig) { pins.dataset.sig = sig; buildPins(groups); }
    groups.forEach(function (g, i) {
      var el = pins.children[i];
      el.style.transform = 'translate(' + g.x.toFixed(1) + 'px,' + g.y.toFixed(1) + 'px)';
      el.hidden = g.x < -10 || g.y < -10 || g.x > W + 10 || g.y > H + 10;
      el.classList.toggle('flip', g.x > W - 130);
      el.classList.toggle('is-active', g.places.indexOf(stops[active].place) >= 0);
    });
    pins.classList.toggle('no-labels', W < 600 && overview);
    var zoomed = cam.s * UNIT > 80;
    [].forEach.call(pins.querySelectorAll('.town'), function (el) {
      var t = el._town;
      el.hidden = !zoomed;
      el.style.transform = 'translate(' + sx(t).toFixed(1) + 'px,' + sy(t).toFixed(1) + 'px)';
    });
  }

  function buildPins(groups) {
    var had = document.activeElement && document.activeElement._group;
    pins.textContent = '';
    groups.forEach(function (g) {
      var el = document.createElement('button');
      el.type = 'button'; el._group = g;
      var nums = [];
      g.places.forEach(function (p) { p.stops.forEach(function (s) { nums.push(s.i + 1); }); });
      nums.sort(function (a, b) { return a - b; });
      var many = g.places.length > 1;
      el.className = 'pin' + (many ? ' is-many' : '') + (!many && g.places[0].stops[0].towns.length ? ' lab-below' : '') +
        (nums.length > 1 && !many ? ' is-wide' : '') +
        (g.places[0].side === 'left' ? ' lab-left' : '');
      var dot = document.createElement('i');
      dot.textContent = many ? '+' + g.places.length : nums.join('·');
      el.appendChild(dot);
      var lab = document.createElement('span');
      var region = g.places[0].stops[0].li.dataset.region;
      if (!many) lab.textContent = g.places[0].label;
      else if (region && g.places.every(function (p) { return p.stops[0].li.dataset.region === region; })) {
        ['en', 'es'].forEach(function (lang, n) {     // a cluster is named after its country
          var name = document.createElement('em');
          name.className = 'lang-' + lang; name.textContent = region.split('|')[n];
          lab.appendChild(name);
        });
      }
      el.appendChild(lab);
      el.setAttribute('aria-label', g.places.map(function (p) { return p.label; }).join(', '));
      el.addEventListener('click', function () { pick(g); });
      pins.appendChild(el);
      if (had && had.places[0] === g.places[0]) el.focus({ preventScroll: true });
    });
    stops.forEach(function (s) {
      s.towns.forEach(function (t) {
        var el = document.createElement('span');
        el.className = 'town side-' + t.side; el.innerHTML = '<b></b>'; el.firstChild.textContent = t.name; el._town = t;
        pins.appendChild(el);
      });
    });
  }

  function pick(g) {
    stop();
    var all = [];
    g.places.forEach(function (p) { all = all.concat(p.stops); });
    all.sort(function (a, b) { return a.i - b.i; });
    /* Clicking a place again moves on to the next time I was there. */
    var at = all.indexOf(stops[active]);
    select(all[overview || at < 0 ? 0 : (at + 1) % all.length].i);
  }

  /* ── Timeline ──────────────────────────────────────────────────────────── */
  var T0 = Math.floor(stops[0].from), T1 = nowYear() + 0.25, bars = [], lanes = [];
  function pct(y) { return (y - T0) / (T1 - T0) * 100; }
  var track = document.createElement('div');
  track.className = 'time-track';
  time.appendChild(track);
  stops.forEach(function (s) {
    if (bars.some(function (b) { return b.group === s.group; })) return;
    var lane = 0;
    while (lanes[lane] > s.from + 0.01) lane++;
    lanes[lane] = Math.max(s.to, s.from + 0.6);
    var el = document.createElement('button');
    el.type = 'button';
    el.className = 'time-bar' + (s.from === s.to ? ' is-point' : '');
    el.style.left = pct(s.from) + '%';
    if (s.from !== s.to) el.style.width = 'calc(' + (pct(s.to) - pct(s.from)) + '% - 2px)';
    el.style.top = lane * 32 + 'px';
    el.innerHTML = '<span></span>';
    el.firstChild.textContent = s.bar;
    el.addEventListener('click', function () { stop(); select(s.i); });
    track.appendChild(el);
    bars.push({ el: el, group: s.group, stop: s });
  });
  track.style.height = lanes.length * 32 + 'px';
  var years = document.createElement('div');
  years.className = 'time-years';
  for (var yr = T0 + T0 % 2; yr < T1; yr += 2) {
    var tick = document.createElement('span');
    tick.style.left = pct(yr) + '%'; tick.textContent = yr;
    years.appendChild(tick);
  }
  time.appendChild(years);

  function label() {
    bars.forEach(function (b) {
      var name = b.stop.bar + ', ' + text(b.stop.li.querySelector('.stop-date'));
      b.el.title = name; b.el.setAttribute('aria-label', name);
    });
    setPlay();
  }

  /* ── Selection and controls ────────────────────────────────────────────── */
  function mark() {
    allBtn.hidden = overview;
    stops.forEach(function (s) { s.li.hidden = s.i !== active; });
    bars.forEach(function (b) {
      var on = b.group === stops[active].group;
      b.el.classList.toggle('is-active', on);
      b.el.setAttribute('aria-pressed', String(on));
    });
    legs.forEach(function (l, i) { l.classList.toggle('is-active', !overview && i === active - 1); });
  }
  function select(i) {
    active = (i + stops.length) % stops.length; overview = false;
    mark(); goTo();
  }

  var timer = null, playBtn = bar.querySelector('[data-act="play"]'), playHTML = playBtn.innerHTML;
  function setPlay() {
    playBtn.innerHTML = timer ? '<span class="lang-en">Stop</span><span class="lang-es">Detener</span>' : playHTML;
    list.setAttribute('aria-live', timer ? 'off' : 'polite');
  }
  function stop() { if (timer) { clearTimeout(timer); timer = null; setPlay(); } }
  function play(i) {
    select(i);
    timer = setTimeout(function () {
      if (i + 1 < stops.length) play(i + 1);
      else { stop(); overview = true; mark(); goTo(); }
    }, 3400);
  }
  box.addEventListener('click', function (ev) {
    var btn = ev.target.closest('[data-act]');
    if (!btn) return;
    var act = btn.getAttribute('data-act'), playing = !!timer;
    stop();
    if (act === 'play') { if (!playing) { play(0); setPlay(); } }
    else if (act === 'all') { overview = true; mark(); goTo(); }
    else select(active + (act === 'next' ? 1 : -1));
  });

  function resize() {
    var w = view.clientWidth;
    if (!w || w === W) return;
    W = w; H = Math.round(Math.max(300, Math.min(500, w * 0.47)));
    view.style.height = H + 'px';
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    goTo(true);
  }

  view.hidden = time.hidden = bar.hidden = false;
  box.classList.add('is-live');
  mark(); label(); resize();
  window.addEventListener('resize', resize);
  new MutationObserver(label).observe(root, { attributes: true, attributeFilter: ['data-lang'] });
})();
