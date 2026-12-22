/* ───────────────────────────────────────────────────────────────────────────
   A small neural network that trains in the page.

   Two inputs, one hidden layer of 0 to 8 tanh neurons, one sigmoid output that
   says which of two groups a point belongs to. With 0 hidden neurons it is a
   perceptron (strictly, logistic regression). Training is gradient descent with
   momentum on the cross-entropy, over all the points at once. No libraries.

   Colours come from the stylesheet, so the drawing follows the theme.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var plane = document.getElementById('nnPlane');
  var graph = document.getElementById('nnGraph');
  if (!plane || !graph) return;

  var root = document.documentElement;
  var hiddenIn = document.getElementById('nnHidden'), rateIn = document.getElementById('nnRate');
  var playBtn = document.getElementById('nnPlay');
  var stateOut = document.getElementById('nnState');
  var dataBtns = document.querySelectorAll('[data-nn-data]');
  var groupBtns = document.querySelectorAll('[data-nn-group]');

  /* ── Data: points in the square from -1 to 1, group 1 (good, orange) or 0 (bad, green).
     Across is softness and up is size ── */
  function random(seed) {                       // mulberry32: same seed, same data
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var makers = {
    blobs: function (r, k) {
      var c = k ? 0.42 : -0.42;
      return [c + (r() + r() - 1) * 0.42, c + (r() + r() - 1) * 0.42];
    },
    xor: function (r, k) {
      var x = 0.12 + r() * 0.74, y = 0.12 + r() * 0.74, s = r() < 0.5 ? 1 : -1;
      return [x * s, y * s * (k ? 1 : -1)];
    },
    ring: function (r, k) {
      var a = r() * 2 * Math.PI, d = k ? r() * 0.36 : 0.62 + r() * 0.26;
      return [d * Math.cos(a), d * Math.sin(a)];
    }
  };

  /* Two or three round areas of good avocados in random places, bad ones everywhere else. */
  function islands(r) {
    var spots = [], count = r() < 0.5 ? 2 : 3, tries = 0;
    while (spots.length < count) {
      if (++tries % 50 === 0) spots = [];       // no room left for the next one: start over
      var s = { x: r() * 1.3 - 0.65, y: r() * 1.3 - 0.65, r: 0.2 + r() * 0.1 };
      if (spots.every(function (o) { return Math.hypot(o.x - s.x, o.y - s.y) > 0.8; })) spots.push(s);
    }
    var turn = 0;
    return function (r, k) {
      if (k) {
        var s = spots[turn++ % count], a = r() * 2 * Math.PI, d = Math.sqrt(r()) * s.r;
        return [s.x + d * Math.cos(a), s.y + d * Math.sin(a)];
      }
      for (;;) {
        var x = r() * 1.88 - 0.94, y = r() * 1.88 - 0.94;
        if ((x < -0.25 && y > 0.8) || (x > 0.25 && y < -0.8)) continue;   // keep the axis labels clear
        if (spots.every(function (o) { return Math.hypot(o.x - x, o.y - y) > o.r + 0.14; })) return [x, y];
      }
    };
  }

  function makeData(name, seed) {
    var r = random(seed || 7), make = makers[name] || islands(r), out = [];
    for (var i = 0; i < 80; i++) {
      var k = i % 2, p = make(r, k);
      out.push({ x: p[0], y: p[1], k: k });
    }
    return out;
  }

  /* ── The network ───────────────────────────────────────────────────────── */
  var GAIN = 2.5;                               // inputs are scaled up so the lines can be sharp
  var STEPS = 1200, STEPS_PER_FRAME = 4;

  /* Hidden neuron: [wx, wy, bias]. Output: one weight per hidden neuron (or per input), then a bias. */
  function makeNet(n, seed) {
    var r = random(seed), hidden = [], out = [];
    for (var i = 0; i < n; i++) {
      var a = 2 * Math.PI * (i + r()) / n;      // spread the first lines around the square
      hidden.push([Math.cos(a), Math.sin(a), r() - 0.5]);
    }
    for (var j = 0; j < (n || 2); j++) out.push((r() - 0.5) * 0.8);
    out.push(0);
    var zero = function (w) { return w.map(function () { return 0; }); };
    return { hidden: hidden, out: out, vHidden: hidden.map(zero), vOut: zero(out) };
  }

  function neuron(w, x, y) { return Math.tanh(w[0] * x * GAIN + w[1] * y * GAIN + w[2]); }

  function forward(net, x, y) {
    var h = net.hidden.length
      ? net.hidden.map(function (w) { return neuron(w, x, y); })
      : [x * GAIN, y * GAIN];
    var z = net.out[h.length];
    for (var i = 0; i < h.length; i++) z += net.out[i] * h[i];
    return { h: h, p: 1 / (1 + Math.exp(-z)) };
  }

  function train(net, data, rate) {
    var n = net.hidden.length;
    var gOut = net.out.map(function () { return 0; });
    var gHidden = net.hidden.map(function () { return [0, 0, 0]; });
    data.forEach(function (d) {
      var f = forward(net, d.x, d.y), e = (f.p - d.k) / data.length;
      f.h.forEach(function (h, i) { gOut[i] += e * h; });
      gOut[f.h.length] += e;
      for (var i = 0; i < n; i++) {
        var g = e * net.out[i] * (1 - f.h[i] * f.h[i]);
        gHidden[i][0] += g * d.x * GAIN; gHidden[i][1] += g * d.y * GAIN; gHidden[i][2] += g;
      }
    });
    function update(w, v, g) {
      for (var i = 0; i < w.length; i++) { v[i] = 0.9 * v[i] - rate * g[i]; w[i] += v[i]; }
    }
    update(net.out, net.vOut, gOut);
    net.hidden.forEach(function (w, i) { update(w, net.vHidden[i], gHidden[i]); });
  }

  function accuracy(net, data) {
    return data.filter(function (d) { return (forward(net, d.x, d.y).p >= 0.5) === (d.k === 1); }).length / data.length;
  }

  /* ── Drawing ───────────────────────────────────────────────────────────── */
  var colors;
  function readColors() {
    var css = getComputedStyle(root);
    var get = function (name) { return css.getPropertyValue(name).trim(); };
    colors = {
      on: get('--accent-bright'), off: get('--teal'), paper: get('--bg-alt'),
      ink: get('--heading'), muted: get('--muted'), surface: get('--surface'),
      font: '600 ' + parseFloat(get('--fs-small')) * 16 + 'px ' + get('--font-sans')
    };
  }

  function rgb(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); }); }

  function prepare(canvas) {
    var dpr = window.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
    var W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }

  /* An image of f over the square: orange where f is near 1, green near -1, plain at 0. */
  function shade(f, size) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var ctx = c.getContext('2d'), img = ctx.createImageData(size, size);
    var on = rgb(colors.on), off = rgb(colors.off), paper = rgb(colors.paper);
    for (var j = 0; j < size; j++) for (var i = 0; i < size; i++) {
      var v = f((i + 0.5) / size * 2 - 1, 1 - (j + 0.5) / size * 2);
      var to = v > 0 ? on : off, a = Math.abs(v) * 0.5, at = (j * size + i) * 4;
      for (var k = 0; k < 3; k++) img.data[at + k] = paper[k] + (to[k] - paper[k]) * a;
      img.data[at + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  /* The line where the network changes its answer (marching squares on a grid). */
  function drawBoundary(ctx, w, h) {
    var N = 60, v = [];
    for (var j = 0; j <= N; j++) for (var i = 0; i <= N; i++) {
      v.push(forward(net, i / N * 2 - 1, 1 - j / N * 2).p - 0.5);
    }
    ctx.strokeStyle = colors.ink; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      var c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], cut = [];
      for (var k = 0; k < 4; k++) {
        var a = c[k], b = c[(k + 1) % 4], va = v[a[1] * (N + 1) + a[0]], vb = v[b[1] * (N + 1) + b[0]];
        if ((va < 0) === (vb < 0)) continue;
        var t = va / (va - vb);
        cut.push([(a[0] + (b[0] - a[0]) * t) / N * w, (a[1] + (b[1] - a[1]) * t) / N * h]);
      }
      for (k = 0; k + 1 < cut.length; k += 2) {
        ctx.moveTo(cut[k][0], cut[k][1]); ctx.lineTo(cut[k + 1][0], cut[k + 1][1]);
      }
    }
    ctx.stroke();
  }

  function drawPlane() {
    var d = prepare(plane), ctx = d.ctx;
    ctx.drawImage(shade(function (x, y) { return forward(net, x, y).p * 2 - 1; }, 60), 0, 0, d.w, d.h);
    drawBoundary(ctx, d.w, d.h);
    ctx.lineWidth = 1.5; ctx.strokeStyle = colors.surface;
    data.forEach(function (p) {
      var x = (p.x + 1) / 2 * d.w, y = (1 - p.y) / 2 * d.h;
      ctx.beginPath();
      if (p.k) ctx.arc(x, y, 5.5, 0, 2 * Math.PI); else ctx.rect(x - 5, y - 5, 10, 10);
      ctx.fillStyle = p.k ? colors.on : colors.off;
      ctx.fill(); ctx.stroke();
    });

    /* what each direction means */
    var es = root.getAttribute('data-lang') === 'es';
    ctx.fillStyle = colors.ink; ctx.font = colors.font;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(es ? '↑ Más grande' : '↑ Bigger', 12, 10);
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(es ? 'Más suave →' : 'Softer →', d.w - 12, d.h - 8);
  }

  function drawGraph() {
    var d = prepare(graph), ctx = d.ctx, n = net.hidden.length, es = root.getAttribute('data-lang') === 'es';
    var top = 34, room = d.h - top - 14, R = 17;
    var column = function (x, count, gap) {
      var out = [];
      for (var i = 0; i < count; i++) out.push([x, top + room / 2 + (i - (count - 1) / 2) * gap]);
      return out;
    };
    var ins = column(R + 14, 2, Math.min(110, room / 2));
    var mids = column(d.w / 2, n, Math.min(70, room / Math.max(n, 1)));
    var end = column(d.w - R - 14, 1, 0)[0];

    function link(a, b, w) {
      ctx.strokeStyle = w > 0 ? colors.on : colors.off;
      ctx.globalAlpha = Math.min(1, 0.25 + Math.abs(w) / 4);
      ctx.lineWidth = Math.min(7, 0.75 + Math.abs(w) * 0.9);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    net.hidden.forEach(function (w, i) {
      link(ins[0], mids[i], w[0]); link(ins[1], mids[i], w[1]); link(mids[i], end, net.out[i]);
    });
    if (!n) { link(ins[0], end, net.out[0]); link(ins[1], end, net.out[1]); }

    /* Every node shows its own answer over the same square as the plot. */
    function node(at, f) {
      ctx.save();
      ctx.beginPath(); ctx.arc(at[0], at[1], R, 0, 2 * Math.PI); ctx.clip();
      ctx.drawImage(shade(f, 24), at[0] - R, at[1] - R, 2 * R, 2 * R);
      ctx.restore();
      ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(at[0], at[1], R, 0, 2 * Math.PI); ctx.stroke();
    }
    node(ins[0], function (x) { return x; });
    node(ins[1], function (x, y) { return y; });
    net.hidden.forEach(function (w, i) { node(mids[i], function (x, y) { return neuron(w, x, y); }); });
    node(end, function (x, y) { return forward(net, x, y).p * 2 - 1; });

    ctx.fillStyle = colors.muted; ctx.font = colors.font; ctx.textBaseline = 'top';
    ctx.textAlign = 'left'; ctx.fillText(es ? 'Aguacate' : 'Avocado', 12, 10);
    if (n) { ctx.textAlign = 'center'; ctx.fillText(es ? 'Neuronas' : 'Neurons', d.w / 2, 10); }
    ctx.textAlign = 'left';
    ctx.fillText(es ? 'Suavidad' : 'Softness', 12, ins[0][1] - R - 24);
    ctx.fillText(es ? 'Tamaño' : 'Size', 12, ins[1][1] + R + 6);
    ctx.textAlign = 'right'; ctx.fillText(es ? 'Respuesta' : 'Answer', d.w - 12, 10);
  }

  function report() {
    var es = root.getAttribute('data-lang') === 'es';
    var right = Math.round(accuracy(net, data) * data.length);
    stateOut.textContent = es
      ? right + ' de ' + data.length + ' aguacates correctos · vuelta ' + step
      : right + ' of ' + data.length + ' avocados right · round ' + step;
    document.getElementById('nnHiddenV').textContent = hiddenIn.value;
    document.getElementById('nnRateV').textContent = rate().toFixed(2);
    playBtn.textContent = step >= STEPS ? (es ? 'Aprender de nuevo' : 'Learn again')
      : playing ? (es ? 'Pausar' : 'Pause') : (es ? 'Continuar' : 'Continue');
  }

  function draw() {
    if (!plane.clientWidth) return;             // the other tab is open
    if (!colors) readColors();
    drawPlane(); drawGraph(); report();
  }

  /* ── Running ───────────────────────────────────────────────────────────── */
  var data = makeData('ring'), net, step = 0, playing = false, frame = null, seed = 3, group = 1;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function rate() { return Math.pow(10, +rateIn.value); }

  function tick() {
    frame = null;
    if (!playing || !plane.clientWidth) return; // stops while hidden; the resize observer resumes it
    var end = still ? STEPS : Math.min(STEPS, step + STEPS_PER_FRAME);
    while (step < end) { train(net, data, rate()); step++; }
    if (step >= STEPS) playing = false;
    draw();
    if (playing) frame = requestAnimationFrame(tick);
  }

  function play() { playing = true; if (!frame) frame = requestAnimationFrame(tick); }

  function restart() { net = makeNet(+hiddenIn.value, seed); step = 0; play(); }

  hiddenIn.addEventListener('input', restart);
  rateIn.addEventListener('input', restart);

  playBtn.addEventListener('click', function () {
    if (step >= STEPS) { seed++; restart(); }   // new starting weights
    else if (playing) { playing = false; draw(); }
    else play();
  });

  function press(buttons, chosen) {
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b === chosen)); });
  }

  dataBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      press(dataBtns, b);
      data = makeData(b.getAttribute('data-nn-data'), 1 + Math.floor(Math.random() * 1e9));
      restart();
    });
  });

  groupBtns.forEach(function (b) {
    b.addEventListener('click', function () { press(groupBtns, b); group = +b.getAttribute('data-nn-group'); });
  });

  /* A click adds a point and training goes on from where it was. */
  plane.addEventListener('click', function (ev) {
    var box = plane.getBoundingClientRect();
    data.push({ x: (ev.clientX - box.left) / box.width * 2 - 1, y: 1 - (ev.clientY - box.top) / box.height * 2, k: group });
    step = 0;
    play();
  });

  new MutationObserver(function () { colors = null; draw(); })
    .observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-lang'] });

  new ResizeObserver(function () { if (playing) play(); else draw(); }).observe(plane);

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);

  restart();
})();
