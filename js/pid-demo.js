/* ───────────────────────────────────────────────────────────────────────────
   Step response of a PID-controlled second-order plant, with transport delay.

       plant:   y'' + c y' + k y = u          (m = 1, c = 1.2, k = 1)
       control: u = Kp e + Ki ∫e dt + Kd de/dt,  e = r − y(t − Td)

   Simulated with semi-implicit Euler at 4 ms over 8 s. No libraries. Colours
   are read from the stylesheet at draw time, so it follows the theme.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var canvas = document.getElementById('pidCanvas');
  if (!canvas) return;

  var ctx    = canvas.getContext('2d');
  var stateEl = document.getElementById('pidState');
  var root   = document.documentElement;

  var DT = 0.004, T_END = 8, N = Math.round(T_END / DT);
  var SETPOINT = 1, U_MAX = 30, Y_RUNAWAY = 3;

  var ids = ['kp', 'ki', 'kd', 'td'];
  var inputs = {}, valueEls = {};
  ids.forEach(function (id) {
    inputs[id]   = document.getElementById(id);
    valueEls[id] = document.getElementById(id + 'V');
  });

  /* ── Simulation ────────────────────────────────────────────────────────── */
  function simulate(kp, ki, kd, deadMs) {
    var c = 1.2, k = 1;
    var y = 0, v = 0, integral = 0, prevErr = SETPOINT;
    var delaySteps = Math.round((deadMs / 1000) / DT);
    var buf = new Float64Array(delaySteps + 1);   // measurement delay line
    var bi = 0;

    var ys = new Float64Array(N + 1);
    var unstable = false, peak = 0, settleIdx = 0;

    for (var i = 0; i <= N; i++) {
      ys[i] = y;
      if (!isFinite(y) || Math.abs(y) > Y_RUNAWAY) { unstable = true; ys[i] = Math.max(-Y_RUNAWAY, Math.min(Y_RUNAWAY, y || 0)); for (var j = i + 1; j <= N; j++) ys[j] = ys[i]; break; }

      if (y > peak) peak = y;
      if (Math.abs(y - SETPOINT) > 0.02 * SETPOINT) settleIdx = i;

      var measured = delaySteps > 0 ? buf[bi] : y;
      var err = SETPOINT - measured;

      integral += err * DT;
      if (ki > 0) {                                   // simple anti-windup
        var lim = U_MAX / ki;
        if (integral >  lim) integral =  lim;
        if (integral < -lim) integral = -lim;
      }
      var deriv = (err - prevErr) / DT;
      prevErr = err;

      var u = kp * err + ki * integral + kd * deriv;
      if (u >  U_MAX) u =  U_MAX;
      if (u < -U_MAX) u = -U_MAX;

      var acc = u - c * v - k * y;                    // semi-implicit Euler
      v += acc * DT;
      y += v * DT;

      if (delaySteps > 0) { buf[bi] = y; bi = (bi + 1) % (delaySteps + 1); }
    }

    return {
      ys: ys,
      unstable: unstable,
      overshoot: Math.max(0, (peak - SETPOINT) / SETPOINT * 100),
      settle: settleIdx >= N ? null : settleIdx * DT,
      finalErr: Math.abs(SETPOINT - ys[N])
    };
  }

  /* ── Drawing ───────────────────────────────────────────────────────────── */
  function cssVar(name, fallback) {
    var v = getComputedStyle(root).getPropertyValue(name).trim();
    return v || fallback;
  }

  var PAD = { l: 54, r: 22, t: 22, b: 36 };

  function layout() {
    var dpr  = window.devicePixelRatio || 1;
    var wCss = canvas.clientWidth || 900;
    var hCss = Math.max(260, Math.min(420, Math.round(wCss * 0.36)));
    canvas.width  = Math.round(wCss * dpr);
    canvas.height = Math.round(hCss * dpr);
    canvas.style.height = hCss + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: wCss, h: hCss };
  }

  function draw(sim, progress) {
    var dim = layout();
    var W = dim.w, H = dim.h;
    var x0 = PAD.l, x1 = W - PAD.r, y0 = PAD.t, y1 = H - PAD.b;

    var ink    = cssVar('--heading', '#151f35');
    var muted  = cssVar('--muted', '#5d6a7d');
    var border = cssVar('--border', '#ded8ca');
    var accent = cssVar('--accent-bright', '#d97757');
    var teal   = cssVar('--teal', '#0a7260');
    var red    = cssVar('--red', '#b3261e');
    var mono   = '600 10px "JetBrains Mono", ui-monospace, monospace';

    ctx.clearRect(0, 0, W, H);

    var yMin = -0.35, yMax = 2.1;
    var sx = function (t) { return x0 + (t / T_END) * (x1 - x0); };
    var sy = function (val) { return y1 - ((val - yMin) / (yMax - yMin)) * (y1 - y0); };

    /* grid */
    ctx.strokeStyle = border; ctx.lineWidth = 1; ctx.font = mono;
    ctx.fillStyle = muted; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    [0, 0.5, 1, 1.5, 2].forEach(function (val) {
      var py = Math.round(sy(val)) + 0.5;
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.moveTo(x0, py); ctx.lineTo(x1, py); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillText(val.toFixed(1), x0 - 10, py);
    });
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (var t = 0; t <= T_END; t += 2) {
      var px = Math.round(sx(t)) + 0.5;
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y1); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillText(t + 's', px, y1 + 9);
    }

    /* the 2% settling band */
    ctx.fillStyle = teal; ctx.globalAlpha = 0.09;
    ctx.fillRect(x0, sy(SETPOINT * 1.02), x1 - x0, sy(SETPOINT * 0.98) - sy(SETPOINT * 1.02));
    ctx.globalAlpha = 1;

    /* setpoint */
    ctx.strokeStyle = teal; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(x0, sy(SETPOINT)); ctx.lineTo(x1, sy(SETPOINT)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = teal; ctx.font = mono; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText('SETPOINT', x0 + 6, sy(SETPOINT) - 5);

    /* axes */
    ctx.strokeStyle = border; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + 0.5, y0); ctx.lineTo(x0 + 0.5, y1); ctx.lineTo(x1, y1);
    ctx.stroke();

    /* response */
    var stop = Math.max(1, Math.round(N * progress));
    ctx.strokeStyle = sim.unstable ? red : accent;
    ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    for (var i = 0; i <= stop; i++) {
      var vy = Math.max(yMin, Math.min(yMax, sim.ys[i]));
      var px2 = sx(i * DT), py2 = sy(vy);
      if (i === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
    }
    ctx.stroke();

    /* settling marker */
    if (!sim.unstable && sim.settle !== null && progress >= 1) {
      var mx = Math.round(sx(sim.settle)) + 0.5;
      ctx.strokeStyle = muted; ctx.globalAlpha = 0.6; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(mx, y0); ctx.lineTo(mx, y1); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.fillStyle = muted; ctx.textBaseline = 'top';
      var flip = mx + 62 > x1;                   // keep the label on the canvas
      ctx.textAlign = flip ? 'right' : 'left';
      ctx.fillText('SETTLED', flip ? mx - 5 : mx + 5, y0 + 2);
    }

    ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('POSITION', x0 + 6, y0 + 2);
  }

  /* ── Readout ───────────────────────────────────────────────────────────── */
  function report(sim) {
    var es = root.getAttribute('data-lang') === 'es';
    if (sim.unstable) {
      stateEl.className = 'demo-state is-unstable';
      stateEl.innerHTML = es ? '<b>INESTABLE</b> — el lazo se dispara'
                             : '<b>UNSTABLE</b> — the loop is running away';
      return;
    }
    stateEl.className = 'demo-state';
    var over = sim.overshoot.toFixed(0) + '%';
    if (sim.settle === null) {
      stateEl.innerHTML = es
        ? 'Sobreimpulso <b>' + over + '</b> · <b>no se asienta</b> en 8 s'
        : 'Overshoot <b>' + over + '</b> · <b>never settles</b> within 8 s';
    } else {
      stateEl.innerHTML = es
        ? 'Sobreimpulso <b>' + over + '</b> · se asienta en <b>' + sim.settle.toFixed(1) + ' s</b>'
        : 'Overshoot <b>' + over + '</b> · settles in <b>' + sim.settle.toFixed(1) + ' s</b>';
    }
  }

  /* ── Wiring ────────────────────────────────────────────────────────────── */
  var current = null, animId = null;

  function run(animate) {
    var kp = +inputs.kp.value, ki = +inputs.ki.value,
        kd = +inputs.kd.value, td = +inputs.td.value;

    valueEls.kp.textContent = kp.toFixed(1);
    valueEls.ki.textContent = ki.toFixed(2).replace(/\.00$/, '.0');
    valueEls.kd.textContent = kd.toFixed(1);
    valueEls.td.textContent = td + ' ms';

    current = simulate(kp, ki, kd, td);
    report(current);

    if (animId) cancelAnimationFrame(animId);
    if (!animate) { draw(current, 1); return; }

    var start = null;
    (function step(ts) {
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / 420);
      draw(current, p);
      if (p < 1) animId = requestAnimationFrame(step);
    })(performance.now());
  }

  ids.forEach(function (id) { inputs[id].addEventListener('input', function () { run(false); }); });

  function preset(kp, ki, kd, td) {
    inputs.kp.value = kp; inputs.ki.value = ki;
    inputs.kd.value = kd; inputs.td.value = td;
    run(true);
  }
  var presets = {
    btnTuned:    [6, 2, 1.5, 0],
    btnRing:     [32, 6, 0, 0],
    btnDelay:    [6, 2, 1.5, 300],
    btnSluggish: [1, 0.25, 0.5, 0]
  };
  Object.keys(presets).forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', function () { preset.apply(null, presets[id]); });
  });

  /* Follow the theme and the language without re-simulating. */
  new MutationObserver(function () {
    if (current) { draw(current, 1); report(current); }
  }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-lang'] });

  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { if (current) draw(current, 1); }, 120);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { if (current) draw(current, 1); });
  }

  run(true);
})();
