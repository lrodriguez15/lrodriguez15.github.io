/* ───────────────────────────────────────────────────────────────────────────
   The career map on the home page.

   Everything it shows comes from the <li class="stop"> list in index.html:
   edit a date or a text there and the pins, route and timeline follow.
   It is drawn as a globe (orthographic projection) on a canvas, always centred
   on the camera, so no country is stretched. No libraries, no tile server. Without JavaScript the list is still readable.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var box = document.getElementById('careerMap');
  var geo = window.CAREER_GEO;
  if (!box || !geo) return;

  var RAD = Math.PI / 180;
  var root = document.documentElement;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var view = box.querySelector('.cmap-view'), time = box.querySelector('.cmap-time');
  var bar = box.querySelector('.cmap-bar'), allBtn = box.querySelector('.cmap-all'), list = box.querySelector('.stops');

  /* Positions are unit vectors on the sphere. */
  function vec(lon, lat) {
    var c = Math.cos(lat * RAD);
    return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function unit(a) { var l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; }
  function angle(a, b) { return Math.acos(Math.max(-1, Math.min(1, dot(a, b)))); }
  function slerp(a, b, t) {
    var w = angle(a, b);
    if (w < 1e-6) return b;
    var p = Math.sin((1 - t) * w) / Math.sin(w), q = Math.sin(t * w) / Math.sin(w);
    return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
  }
  function nowYear() { var d = new Date(); return d.getFullYear() + d.getMonth() / 12; }
  function text(el) {                              // text in the visible language
    var es = root.getAttribute('data-lang') === 'es';
    var one = el.querySelector(es ? '.lang-es' : '.lang-en');
    return (one || el).textContent.trim();
  }

  var stops = [].map.call(list.querySelectorAll('.stop'), function (li, i) {
    var d = li.dataset;
    return {
      li: li, i: i, v: vec(+d.lon, +d.lat), lat: +d.lat, zoom: +d.zoom,
      from: +d.from, to: d.to === 'now' ? nowYear() : +d.to,
      label: d.label, bar: d.bar, group: d.group || 's' + i, key: d.lon + ',' + d.lat,
      towns: (d.towns || '').split(';').filter(Boolean).map(function (t) {
        var p = t.split(','); return { name: p[0], v: vec(+p[1], +p[2]), side: p[3] };
      })
    };
  });

  /* One pin per place, even when it was home twice. */
  var places = [];
  stops.forEach(function (s) {
    var p = places.filter(function (q) { return q.key === s.key; })[0];
    if (!p) { p = { key: s.key, v: s.v, label: s.label, side: s.li.dataset.side, stops: [] }; places.push(p); }
    p.stops.push(s); s.place = p;
  });

  /* ── Shapes ────────────────────────────────────────────────────────────── */
  function shapes(d) {                             // 'Mx yl dx dy …' to flat lists of unit vectors
    return d.split('M').slice(1).map(function (part) {
      var n = part.match(/-?\d+/g), x = 0, y = 0, pts = new Float32Array(n.length / 2 * 3), mid = [0, 0, 0], i, v;
      for (i = 0; i < n.length / 2; i++) {
        x += +n[2 * i]; y += +n[2 * i + 1];
        v = vec(x / 100, y / 100);
        pts.set(v, 3 * i);
        mid[0] += v[0]; mid[1] += v[1]; mid[2] += v[2];
      }
      mid = unit(mid);
      var reach = 0;                               // angular radius, to skip what is out of view
      for (i = 0; i < pts.length; i += 3) reach = Math.max(reach, angle(mid, pts.subarray(i, i + 3)));
      return { pts: pts, mid: mid, reach: reach };
    });
  }
  var land = shapes(geo.land), lakes = shapes(geo.lakes), states = shapes(geo.states), borders = shapes(geo.borders);

  /* Great-circle legs, lifted a little off the surface in the middle. */
  var legs = [];
  for (var n = 1; n < stops.length; n++) {
    var a = stops[n - 1].v, b = stops[n].v, lift = angle(a, b) * 0.16, pts = new Float32Array(65 * 3);
    for (var k = 0; k <= 64; k++) {
      var at = slerp(a, b, k / 64), up = 1 + lift * Math.sin(Math.PI * k / 64);
      pts.set([at[0] * up, at[1] * up, at[2] * up], 3 * k);
    }
    legs.push(pts);
  }
  var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  canvas.setAttribute('aria-hidden', 'true');
  view.appendChild(canvas);
  var pins = document.createElement('div');
  pins.className = 'cmap-pins';
  view.appendChild(pins);

  /* ── Camera ────────────────────────────────────────────────────────────── */
  var W = 0, H = 0, cam = null, target = null, anim = null;
  var active = stops.length - 1, overview = true;
  var FLIGHT = 700, STEP = 1900;                   // ms per move, and per stop when the route plays

  /* A camera is the point it looks at (v) and the globe's radius in pixels (r). */
  function whole() {
    var pad = W < 600 ? 34 : 120, v = [0, 0, 0], r = 1;
    places.forEach(function (p) { v = [v[0] + p.v[0], v[1] + p.v[1], v[2] + p.v[2]]; });
    v = unit(v);
    for (var i = 0; i < 12; i++) {                 // centre the pins, then size the globe to them
      var f = frame(v), x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      places.forEach(function (p) {
        var x = dot(f.e, p.v), y = dot(f.n, p.v);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      });
      r = Math.min((W - 2 * pad) / (x1 - x0), (H - 70) / (y1 - y0), Math.max(W, H) * 0.47);
      var mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      v = unit([0, 1, 2].map(function (j) { return v[j] + f.e[j] * mx + f.n[j] * my; }));
    }
    return { v: v, r: r };
  }
  function aim() {
    if (overview) return whole();
    var s = stops[active], span = s.zoom * (W < 600 ? 0.6 : 1);
    return { v: s.v, r: W / (span * RAD * Math.cos(s.lat * RAD)) };
  }

  function goTo(jump) {
    target = aim();
    if (anim) cancelAnimationFrame(anim);
    if (jump || still || !cam) { cam = target; paint(); return; }
    var from = cam, t0 = null, far = angle(from.v, target.v);
    /* Pull back mid-flight on long hops so the crossing is visible. */
    var low = Math.min(from.r, target.r, far ? W / (far * 1.7) : Infinity);
    var dip = Math.log(low / Math.min(from.r, target.r));
    anim = requestAnimationFrame(function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / FLIGHT), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(2 - 2 * p, 3) / 2;
      cam = {
        v: unit(slerp(from.v, target.v, e)),
        r: Math.exp(Math.log(from.r) + (Math.log(target.r) - Math.log(from.r)) * e + dip * Math.sin(Math.PI * e))
      };
      if (p === 1) cam = target;
      paint();
      if (p < 1) anim = requestAnimationFrame(step);
    });
  }

  /* ── Drawing ───────────────────────────────────────────────────────────── */
  function frame(v) {                              // east and north on screen, looking down at v
    var e = unit([-v[1], v[0], 0]);
    return { e: e, n: [v[1] * e[2] - v[2] * e[1], v[2] * e[0] - v[0] * e[2], v[0] * e[1] - v[1] * e[0]], u: v };
  }
  var axes = null;
  function sx(p) { return W / 2 + cam.r * dot(axes.e, p.v); }
  function sy(p) { return H / 2 - cam.r * dot(axes.n, p.v); }

  /* Adds one shape to the path. Points over the horizon break a line; in a fill they slide along the rim. */
  function trace(pts, fill) {
    var e = axes.e, n = axes.n, u = axes.u, r = cam.r, cx = W / 2, cy = H / 2;
    var pen = false, lx = 0, ly = 0, last = pts.length - 3;
    for (var i = 0; i <= last; i += 3) {
      var a = pts[i], b = pts[i + 1], c = pts[i + 2];
      var x = e[0] * a + e[1] * b + e[2] * c, y = n[0] * a + n[1] * b + n[2] * c;
      if (u[0] * a + u[1] * b + u[2] * c < 0) {
        var l = Math.sqrt(x * x + y * y);
        if (fill) { x /= l; y /= l; } else if (l < 1) { pen = false; continue; }
      }
      x = cx + r * x; y = cy - r * y;
      if (!pen) { ctx.moveTo(x, y); pen = true; }
      else if (i !== last && Math.abs(x - lx) + Math.abs(y - ly) < 0.8) continue;
      else ctx.lineTo(x, y);
      lx = x; ly = y;
    }
    if (fill) ctx.closePath();
  }
  function layer(list, stroke, alpha, width, fill) {
    var half = Math.asin(Math.min(1, Math.hypot(W, H) / 2 / cam.r));
    var seen = list.filter(function (s) { return angle(s.mid, cam.v) < s.reach + half; });
    if (fill) {
      ctx.beginPath();
      seen.forEach(function (s) { trace(s.pts, true); });
      ctx.fillStyle = fill; ctx.fill('evenodd');
    }
    ctx.beginPath();
    seen.forEach(function (s) { trace(s.pts, false); });
    ctx.strokeStyle = stroke; ctx.globalAlpha = alpha; ctx.lineWidth = width; ctx.stroke();
    ctx.globalAlpha = 1;
  }

  var ink = {};
  function readInk() {                             // colours come from the stylesheet
    var css = getComputedStyle(view);
    ['sea', 'land', 'coast', 'state', 'rim', 'leg', 'leg-on'].forEach(function (k) {
      ink[k] = css.getPropertyValue('--map-' + k).trim();
    });
  }
  function draw() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.arc(W / 2, H / 2, cam.r, 0, 2 * Math.PI);
    ctx.fillStyle = ink.sea; ctx.fill();
    layer(land, ink.coast, 0.45, 0.8, ink.land);
    if (cam.r > 330) layer(states, ink.state, 1, 0.7);
    layer(borders, ink.coast, 0.5, 0.8);
    layer(lakes, ink.coast, 0.45, 0.8, ink.sea);
    ctx.beginPath(); ctx.arc(W / 2, H / 2, cam.r, 0, 2 * Math.PI);
    ctx.strokeStyle = ink.rim; ctx.lineWidth = 1.2; ctx.stroke();

    var on = overview ? -1 : active - 1;
    ctx.beginPath();
    legs.forEach(function (l, i) { if (i !== on) trace(l, false); });
    ctx.setLineDash([4, 4]); ctx.strokeStyle = ink.leg; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (on >= 0) {
      ctx.beginPath(); trace(legs[on], false);
      ctx.strokeStyle = ink['leg-on']; ctx.lineWidth = 2.2; ctx.stroke();
    }
  }

  /* ── Pins, grouped when they would overlap ─────────────────────────────── */
  function paint() {
    var zoomed = cam.r > 6000;                     // close enough to show nearby towns
    axes = frame(cam.v);
    draw();
    var groups = [];
    places.forEach(function (p) {
      if (dot(p.v, cam.v) < 0) return;             // on the far side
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
      el.classList.toggle('lab-below', zoomed && g.places.length === 1 && g.places[0].stops[0].towns.length > 0);
      el.classList.toggle('flip', g.x > W - 130);
      el.classList.toggle('is-active', g.places.indexOf(stops[active].place) >= 0);
    });
    pins.classList.toggle('no-labels', W < 600 && overview);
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
      el.className = 'pin' + (many ? ' is-many' : '') +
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
    }, STEP);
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
    W = w; H = Math.round(Math.max(300, Math.min(540, w * 0.52)));
    view.style.height = H + 'px';
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    goTo(true);
  }

  view.hidden = time.hidden = bar.hidden = false;
  box.classList.add('is-live');
  readInk(); mark(); label(); resize();
  window.addEventListener('resize', resize);
  function recolour() { readInk(); paint(); }
  new MutationObserver(recolour).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolour);
  new MutationObserver(label).observe(root, { attributes: true, attributeFilter: ['data-lang'] });
})();
