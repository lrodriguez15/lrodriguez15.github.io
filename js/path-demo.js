/* ───────────────────────────────────────────────────────────────────────────
   Trajectory generation for a drone over the sea, in the page.

   The planner tries many smooth curves, drops the ones that hit an island and
   keeps the one with the lowest cost:

     cost = length · w1  +  bending · w2  +  closeness to the islands · w3

   Two methods. "Lattice": a grid of positions and headings joined by cubic
   curves, searched layer by layer with dynamic programming, so it finds the
   best route the grid can make. "Family": whole curves that differ only in the
   point they pass through, compared one by one. No libraries.

   The world is 100 by 52 units of 10 metres. Colours come from the stylesheet.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var canvas = document.getElementById('pathCanvas');
  if (!canvas) return;

  var ctx = canvas.getContext('2d'), base = document.createElement('canvas');
  var root = document.documentElement;
  var stateOut = document.getElementById('pathState');
  var sliders = { length: 'pathLength', smooth: 'pathSmooth', clear: 'pathClear', rows: 'pathRows' };
  Object.keys(sliders).forEach(function (k) { sliders[k] = document.getElementById(sliders[k]); });
  var methodBtns = document.querySelectorAll('[data-path-method]');
  var sceneBtns = document.querySelectorAll('[data-path-scene]');
  var presetBtns = document.querySelectorAll('[data-path-preset]');
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var W = 100, H = 52, X0 = 5, X1 = 95;
  var EDGE = 3;                                 // routes stay this far from the top and bottom
  var BODY = 1.2;                               // the drone needs this much room
  var SAMPLES = 10;                             // points checked on each piece of curve
  var SLOPES = [-0.8, -0.4, 0, 0.4, 0.8];
  var COLUMNS = 5;                              // grid columns between start and goal

  /* ── Places ────────────────────────────────────────────────────────────── */
  var scenes = {
    islands: { start: 26, goal: 26, islands: [[19, 17, 6], [34, 37, 7], [52, 14, 6], [63, 28, 6.5], [84, 10, 5]] },
    gap: { start: 26, goal: 26, islands: [[50, 19, 5], [50, 33, 5], [50, 44, 5.5]] }
  };
  var presets = {
    short: { length: 10, smooth: 1, clear: 0 },
    even: { length: 5, smooth: 4, clear: 4 },
    safe: { length: 1, smooth: 3, clear: 10 }
  };

  var world, method = 'lattice', sceneName = 'islands', result;

  function copy(s) {
    return { start: s.start, goal: s.goal, islands: s.islands.map(function (o) { return { x: o[0], y: o[1], r: o[2] }; }) };
  }
  function randomScene() {
    var s = { start: 10 + Math.random() * 32, goal: 10 + Math.random() * 32, islands: [] };
    for (var tries = 0; s.islands.length < 7 && tries < 200; tries++) {
      var o = [18 + Math.random() * 64, 6 + Math.random() * 40, 4 + Math.random() * 3.5];
      if (s.islands.every(function (p) { return Math.hypot(p[0] - o[0], p[1] - o[1]) > p[2] + o[2] + 4; })) s.islands.push(o);
    }
    return copy(s);
  }

  /* ── One piece of curve: a cubic from (x0, y0) to (x1, y1) with set slopes ─ */
  function cubic(x0, y0, m0, x1, y1, m1) {
    var d = x1 - x0, a = y1 - y0, b2 = (3 * a / d - 2 * m0 - m1) / d, b3 = (m0 + m1 - 2 * a / d) / (d * d);
    return function (x) {
      var t = x - x0;
      return [y0 + t * (m0 + t * (b2 + t * b3)), m0 + t * (2 * b2 + 3 * b3 * t), 2 * b2 + 6 * b3 * t];
    };
  }

  /* Its cost with the current weights, or Infinity if it hits something. */
  function price(f, x0, x1, w, islands) {
    var n = Math.max(SAMPLES, Math.round((x1 - x0) / 1.5)), dx = (x1 - x0) / n, sum = 0;
    for (var i = 0; i <= n; i++) {
      var x = x0 + i * dx, p = f(x);
      if (p[0] < EDGE - 0.01 || p[0] > H - EDGE + 0.01) return Infinity;
      var near = Infinity;
      for (var j = 0; j < islands.length; j++) {
        var o = islands[j], ex = x - o.x, ey = p[0] - o.y, d = Math.sqrt(ex * ex + ey * ey) - o.r;
        if (d < near) near = d;
      }
      if (near < BODY) return Infinity;
      var run = Math.sqrt(1 + p[1] * p[1]), bend = p[2] / (run * run * run);
      sum += (w.length + w.smooth * 25 * bend * bend + w.clear * 1.5 * Math.exp(-near / 4)) * run * (i === 0 || i === n ? 0.5 : 1);
    }
    return sum * dx;
  }

  function levels(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(EDGE + 1 + (H - 2 * EDGE - 2) * i / (n - 1));
    return out;
  }

  /* ── Lattice: the cheapest way to every node of a column, then the next one ─ */
  function lattice(rows, w) {
    var step = (X1 - X0) / (COLUMNS + 1), tried = 0, tree = [];
    var now = [{ x: X0, y: world.start, m: 0, cost: 0, from: null }];
    for (var c = 1; c <= COLUMNS + 1; c++) {
      var x = X0 + c * step, next = [];
      var spots = c > COLUMNS ? [{ y: world.goal, m: 0 }] : [];
      if (c <= COLUMNS) levels(rows).forEach(function (y) { SLOPES.forEach(function (m) { spots.push({ y: y, m: m }); }); });
      spots.forEach(function (s) {
        var best = null;
        now.forEach(function (a) {
          tried++;
          if (best && a.cost >= best.cost) return;
          var f = cubic(a.x, a.y, a.m, x, s.y, s.m), cost = a.cost + price(f, a.x, x, w, world.islands);
          if (cost < Infinity && (!best || cost < best.cost)) best = { x: x, y: s.y, m: s.m, cost: cost, from: a, f: f };
        });
        if (best) { next.push(best); tree.push({ f: best.f, x0: best.from.x, x1: x }); }
      });
      now = next;
    }
    var pieces = [];
    for (var n = now[0]; n && n.from; n = n.from) pieces.unshift({ f: n.f, x0: n.from.x, x1: n.x });
    return { route: pieces.length ? pieces : null, others: [tree], tried: tried, nodes: levels(rows) };
  }

  /* ── Family: every curve goes through one point between start and goal ───── */
  function family(rows, w) {
    var good = [], bad = [], best = null, tried = 0;
    [0.3, 0.5, 0.7].forEach(function (part) {
      var x = X0 + (X1 - X0) * part;
      levels(rows).forEach(function (y) {
        SLOPES.forEach(function (m) {
          var a = cubic(X0, world.start, 0, x, y, m), b = cubic(x, y, m, X1, world.goal, 0);
          var pieces = [{ f: a, x0: X0, x1: x }, { f: b, x0: x, x1: X1 }];
          var cost = price(a, X0, x, w, world.islands) + price(b, x, X1, w, world.islands);
          tried++;
          (cost < Infinity ? good : bad).push(pieces[0], pieces[1]);
          if (cost < Infinity && (!best || cost < best.cost)) best = { cost: cost, route: pieces };
        });
      });
    });
    return { route: best && best.route, others: [good, bad], tried: tried };
  }

  /* The chosen route as points, with its length and its closest call. */
  function measure(route) {
    var pts = [], long = 0, near = Infinity;
    route.forEach(function (p) {
      var n = Math.round((p.x1 - p.x0) * 2);
      for (var i = pts.length ? 1 : 0; i <= n; i++) {
        var x = p.x0 + (p.x1 - p.x0) * i / n, v = p.f(x), last = pts[pts.length - 1];
        if (last) long += Math.hypot(x - last.x, v[0] - last.y);
        pts.push({ x: x, y: v[0], m: v[1], s: long });
        world.islands.forEach(function (o) { near = Math.min(near, Math.hypot(x - o.x, v[0] - o.y) - o.r); });
      }
    });
    return { pts: pts, length: long, near: near };
  }

  function plan() {
    var w = { length: +sliders.length.value, smooth: +sliders.smooth.value, clear: +sliders.clear.value };
    w.length = Math.max(w.length, 0.05);        // with no reason to arrive soon, still prefer the shorter one
    result = (method === 'lattice' ? lattice : family)(+sliders.rows.value, w);
    result.path = result.route && measure(result.route);
  }

  /* ── Drawing ───────────────────────────────────────────────────────────── */
  var colors, k = 1, dpr = 1;
  function readColors() {
    var css = getComputedStyle(root), get = function (n) { return css.getPropertyValue(n).trim(); };
    colors = { sea: get('--bg-alt'), land: get('--border'), rim: get('--muted'), best: get('--accent-bright'), other: get('--teal'), bad: get('--muted'), ink: get('--heading'), paper: get('--surface') };
  }
  function curves(c, list) {
    c.beginPath();
    list.forEach(function (p) {
      for (var i = 0; i <= 14; i++) {
        var x = p.x0 + (p.x1 - p.x0) * i / 14, y = p.f(x)[0];
        if (i) c.lineTo(x * k, y * k); else c.moveTo(x * k, y * k);
      }
    });
  }

  function paint() {                             // everything that does not move
    var c = base.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = colors.sea; c.fillRect(0, 0, W * k, H * k);
    c.lineJoin = c.lineCap = 'round';

    if (result.others[1]) {
      curves(c, result.others[1]);
      c.strokeStyle = colors.bad; c.globalAlpha = 0.13; c.lineWidth = 1; c.stroke();
    }
    curves(c, result.others[0]);
    c.strokeStyle = colors.other; c.globalAlpha = 0.38; c.lineWidth = 1; c.stroke();
    c.globalAlpha = 1;

    world.islands.forEach(function (o) {
      c.beginPath(); c.arc(o.x * k, o.y * k, o.r * k, 0, 2 * Math.PI);
      c.fillStyle = colors.land; c.fill();
      c.strokeStyle = colors.rim; c.lineWidth = 1.5; c.stroke();
    });
    if (result.nodes) {
      c.fillStyle = colors.other; c.beginPath();
      for (var i = 1; i <= COLUMNS; i++) result.nodes.forEach(function (y) {
        var x = X0 + (X1 - X0) * i / (COLUMNS + 1);
        c.moveTo(x * k + 2, y * k); c.arc(x * k, y * k, 2, 0, 2 * Math.PI);
      });
      c.fill();
    }
    if (result.route) {
      curves(c, result.route);
      c.strokeStyle = colors.best; c.lineWidth = 4; c.stroke();
    }
    [[X0, world.start], [X1, world.goal]].forEach(function (p, i) {   // start is a ring, the goal a target
      c.beginPath(); c.arc(p[0] * k, p[1] * k, 9, 0, 2 * Math.PI);
      c.fillStyle = colors.paper; c.fill(); c.strokeStyle = colors.ink; c.lineWidth = 2.5; c.stroke();
      if (i) { c.beginPath(); c.arc(p[0] * k, p[1] * k, 4, 0, 2 * Math.PI); c.fillStyle = colors.best; c.fill(); }
    });
  }

  function drone(x, y, turn, spin) {
    ctx.save();
    ctx.translate(x * k, y * k); ctx.rotate(turn);
    var s = Math.max(0.75, Math.min(1.15, k / 9));
    ctx.scale(s, s);
    ctx.strokeStyle = colors.ink; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(-9, 9); ctx.lineTo(9, -9); ctx.stroke();
    ctx.lineWidth = 1.5;
    [[-9, -9], [9, -9], [-9, 9], [9, 9]].forEach(function (r, i) {
      ctx.beginPath(); ctx.arc(r[0], r[1], 6, 0, 2 * Math.PI);
      ctx.fillStyle = colors.paper; ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      var a = spin * (i % 3 ? 1 : -1);
      ctx.beginPath(); ctx.moveTo(r[0] - 5 * Math.cos(a), r[1] - 5 * Math.sin(a)); ctx.lineTo(r[0] + 5 * Math.cos(a), r[1] + 5 * Math.sin(a)); ctx.stroke();
    });
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, 2 * Math.PI); ctx.fillStyle = colors.best; ctx.fill();
    ctx.restore();
  }

  var SPEED = 16, REST = 1.2, flown = 0;         // units per second, seconds of rest at the goal
  function frame() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!result.path) { drone(X0, world.start, 0, 0); return; }
    var pts = result.path.pts, s = Math.min(flown, result.path.length), i = 1;
    while (i < pts.length - 1 && pts[i].s < s) i++;
    var a = pts[i - 1], b = pts[i], t = (s - a.s) / (b.s - a.s || 1);
    drone(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, Math.atan(a.m + (b.m - a.m) * t), still ? 0 : flown * 2.2);
  }

  var running = false, visible = false, before = 0;
  function tick(now) {
    if (!visible || !canvas.clientWidth) { running = false; return; }
    flown += Math.min(0.05, (now - before) / 1000) * SPEED; before = now;
    if (result.path && flown > result.path.length + REST * SPEED) flown = 0;
    frame();
    requestAnimationFrame(tick);
  }
  function go() {
    if (still || running || !visible) return;
    running = true; before = performance.now();
    requestAnimationFrame(tick);
  }

  /* ── Text and buttons ──────────────────────────────────────────────────── */
  function both(en, es) { return '<span class="lang-en">' + en + '</span><span class="lang-es">' + es + '</span>'; }
  function num(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ','); }

  function press(list, attr, value) {
    list.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute(attr) === value)); });
  }
  function render() {
    plan();
    ['length', 'smooth', 'clear', 'rows'].forEach(function (n) { document.getElementById(sliders[n].id + 'V').textContent = sliders[n].value; });
    var p = result.path, n = num(result.tried);
    stateOut.innerHTML = p
      ? both('<b>' + num(p.length * 10) + ' m</b>, ' + num(p.near * 10) + ' m from the closest island. Compared ' + n + (method === 'lattice' ? ' pieces.' : ' curves.'),
             '<b>' + num(p.length * 10) + ' m</b>, a ' + num(p.near * 10) + ' m de la isla más cercana. Comparó ' + n + (method === 'lattice' ? ' tramos.' : ' curvas.'))
      : both('<b>No way through.</b> None of the ' + n + ' it tried works.', '<b>No hay paso.</b> Ninguno de los ' + n + ' intentos sirve.');
    stateOut.classList.toggle('is-unstable', !p);
    press(methodBtns, 'data-path-method', method);
    press(sceneBtns, 'data-path-scene', sceneName);
    var on = Object.keys(presets).filter(function (name) {
      return ['length', 'smooth', 'clear'].every(function (s) { return +sliders[s].value === presets[name][s]; });
    })[0];
    press(presetBtns, 'data-path-preset', on || '');
    if (!canvas.clientWidth) return;
    paint(); frame();
  }
  var waiting = false;
  function later() {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(function () { waiting = false; render(); });
  }

  function resize() {
    var w = canvas.clientWidth;
    if (!w) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2); k = w / W;
    canvas.width = base.width = Math.round(w * dpr);
    canvas.height = base.height = Math.round(H * k * dpr);
    readColors(); render(); go();
  }

  Object.keys(sliders).forEach(function (n) { sliders[n].addEventListener('input', later); });
  methodBtns.forEach(function (b) {
    b.addEventListener('click', function () { method = b.getAttribute('data-path-method'); flown = 0; render(); });
  });
  presetBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var p = presets[b.getAttribute('data-path-preset')];
      Object.keys(p).forEach(function (n) { sliders[n].value = p[n]; });
      flown = 0; render();
    });
  });
  sceneBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      sceneName = b.getAttribute('data-path-scene'); flown = 0;
      if (scenes[sceneName]) { world = copy(scenes[sceneName]); render(); return; }
      for (var i = 0; i < 30; i++) {             // draw places until there is a way through
        world = randomScene(); plan();
        if (result.path) break;
      }
      render();
    });
  });

  /* ── Dragging the islands, the start and the goal ──────────────────────── */
  var held = null;
  function at(ev) {
    var r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) / k, y: (ev.clientY - r.top) / k };
  }
  function pickUp(p) {
    var reach = Math.max(3, 22 / k);
    if (Math.hypot(p.x - X0, p.y - world.start) < reach) return { end: 'start' };
    if (Math.hypot(p.x - X1, p.y - world.goal) < reach) return { end: 'goal' };
    var o = world.islands.filter(function (o) { return Math.hypot(p.x - o.x, p.y - o.y) < o.r + 6 / k; })[0];
    return o ? { island: o, dx: o.x - p.x, dy: o.y - p.y } : null;
  }
  function inside(v, a, b) { return Math.max(a, Math.min(b, v)); }
  canvas.addEventListener('pointerdown', function (ev) {
    held = pickUp(at(ev));
    if (held) { canvas.setPointerCapture(ev.pointerId); ev.preventDefault(); }
  });
  canvas.addEventListener('pointermove', function (ev) {
    var p = at(ev);
    if (!held) { canvas.style.cursor = pickUp(p) ? 'grab' : ''; return; }
    canvas.style.cursor = 'grabbing';
    if (held.end) world[held.end] = inside(p.y, EDGE + 1, H - EDGE - 1);
    else { held.island.x = inside(p.x + held.dx, 14, 86); held.island.y = inside(p.y + held.dy, 0, H); }
    sceneName = '';
    later();
  });
  ['pointerup', 'pointercancel'].forEach(function (n) { canvas.addEventListener(n, function () { held = null; }); });
  /* On a touch screen the page still scrolls, unless the finger lands on something that moves. */
  canvas.addEventListener('touchstart', function (ev) {
    if (pickUp(at(ev.touches[0]))) ev.preventDefault();
  }, { passive: false });

  world = copy(scenes.islands);
  readColors(); render();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);   // also fires when its tab opens
  else window.addEventListener('resize', resize);
  if (window.IntersectionObserver) new IntersectionObserver(function (seen) { visible = seen[0].isIntersecting; go(); }).observe(canvas);
  new MutationObserver(function () { readColors(); render(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
})();
