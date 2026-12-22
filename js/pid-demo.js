/* ───────────────────────────────────────────────────────────────────────────
   Step response of one second-order plant under three controllers, with
   transport delay in the measurement.

       plant:   y'' + c y' + k y = u          (m = 1, c = 1.2, k = 1)
       PID:     u = Kp e + Ki ∫e dt + Kd de/dt,  e = r − y(t − Td)
       PD:      the same Kp and Kd, no integral
       LQR:     state feedback on a predicted state, see simulateLqr()

   The setpoint r is a slider and can also be dragged on the plot.
   Simulated with semi-implicit Euler at 4 ms over 8 s. No libraries. Colours
   are read from the stylesheet at draw time, so it follows the theme.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var canvas = document.getElementById('pidCanvas');
  if (!canvas) return;

  var ctx    = canvas.getContext('2d');
  var root   = document.documentElement;

  var DT = 0.004, T_END = 8, N = Math.round(T_END / DT);
  var SETPOINT = 1, U_MAX = 30, RUNAWAY = 3;       // unstable beyond 3 setpoints

  var ids = ['sp', 'kp', 'ki', 'kd', 'td'];
  var inputs = {}, valueEls = {};
  var shown = { pid: true, pd: true, lqr: true }, rows = {};
  [].forEach.call(document.querySelectorAll('.ctl-row'), function (el) {
    rows[el.getAttribute('data-ctl')] = el;
  });
  ids.forEach(function (id) {
    inputs[id]   = document.getElementById(id);
    valueEls[id] = document.getElementById(id + 'V');
  });

  /* ── Simulation ────────────────────────────────────────────────────────── */
  /* Runs the plant against any controller: control(yMeasured, uPrevious) → u. */
  function simulate(control, deadMs) {
    var c = 1.2, k = 1, Y_RUNAWAY = RUNAWAY * SETPOINT;
    var y = 0, v = 0, u = 0;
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
      u = control(measured, u);
      if (u >  U_MAX) u =  U_MAX;
      if (u < -U_MAX) u = -U_MAX;

      var acc = u - c * v - k * y;                    // semi-implicit Euler
      v += acc * DT;
      y += v * DT;

      if (delaySteps > 0) { buf[bi] = y; bi = (bi + 1) % (delaySteps + 1); }
    }

    var lo = Infinity, hi = -Infinity;                // movement left in the last second
    for (var m = N - Math.round(1 / DT); m <= N; m++) { lo = Math.min(lo, ys[m]); hi = Math.max(hi, ys[m]); }

    return {
      ys: ys,
      swing: hi - lo,
      unstable: unstable,
      overshoot: Math.max(0, (peak - SETPOINT) / SETPOINT * 100),
      settle: settleIdx >= N ? null : settleIdx * DT,
      finalErr: Math.abs(SETPOINT - ys[N]) / SETPOINT
    };
  }

  function pid(kp, ki, kd) {
    var integral = 0, prevErr = SETPOINT;
    return function (measured) {
      var err = SETPOINT - measured;
      integral += err * DT;
      if (ki > 0) {                                   // simple anti-windup
        var lim = U_MAX / ki;
        if (integral >  lim) integral =  lim;
        if (integral < -lim) integral = -lim;
      }
      var deriv = (err - prevErr) / DT;
      prevErr = err;
      return kp * err + ki * integral + kd * deriv;
    };
  }

  /* LQR with an observer and a predictor.
       model:     y'' + 1.0 y' + 0.85 y = 0.85 (u + d)   — 15% off the real plant on purpose
       observer:  estimates y, y' and the input disturbance d from the delayed measurement
       predictor: runs the model forward over the last Td seconds of applied control
       control:   u = N r − K x̂(t) − d̂
     K minimises ∫(60 e² + y'² + u²) dt for the model; L is the matching Kalman gain. */
  function lqr(deadMs) {
    var b = 0.85, c = 1.0, k = 0.85;
    var K1 = 6.81, K2 = 3.114, N = K1 + k / b;
    var L1 = 9.77, L2 = 42.68, L3 = 100;
    var lag = Math.round((deadMs / 1000) / DT);
    var past = [];                                    // control applied since t − Td
    for (var i = 0; i < lag; i++) past.push(0);
    var y = 0, v = 0, d = 0, first = true;            // estimate of the state at t − Td

    return function (measured, uPrev) {
      if (first) { first = false; }
      else {
        past.push(uPrev);
        var u0 = past.shift(), miss = measured - y;
        var dy = v + L1 * miss, dv = b * (u0 + d) - c * v - k * y + L2 * miss;
        y += dy * DT; v += dv * DT; d += L3 * miss * DT;
      }
      var py = y, pv = v;
      for (var j = 0; j < past.length; j++) {
        pv += (b * (past[j] + d) - c * pv - k * py) * DT;
        py += pv * DT;
      }
      return N * SETPOINT - K1 * py - K2 * pv - d;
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

  var Y_MIN = -0.35, Y_MAX = 2.7;
  var grip = document.getElementById('spGrip'), plot = null;

  function draw(sims, progress) {
    var es = root.getAttribute('data-lang') === 'es';
    var dim = layout();
    var W = dim.w, H = dim.h;
    var x0 = PAD.l, x1 = W - PAD.r, y0 = PAD.t, y1 = H - PAD.b;

    var ink    = cssVar('--heading', '#151f35');
    var muted  = cssVar('--muted', '#5d6a7d');
    var border = cssVar('--border', '#ded8ca');
    var accent = cssVar('--accent-bright', '#d97757');
    var teal   = cssVar('--teal', '#0a7260');
    var colors = { pid: accent, pd: cssVar('--blue', '#1d4f91'), lqr: teal };
    var small  = '600 ' + parseFloat(cssVar('--fs-small', '1rem')) * 16 + 'px ' + cssVar('--font-sans', 'sans-serif');

    ctx.clearRect(0, 0, W, H);

    var yMin = Y_MIN, yMax = Y_MAX;
    plot = { top: y0, bottom: y1, line: 0 };
    var sx = function (t) { return x0 + (t / T_END) * (x1 - x0); };
    var sy = function (val) { return y1 - ((val - yMin) / (yMax - yMin)) * (y1 - y0); };

    /* grid */
    ctx.strokeStyle = border; ctx.lineWidth = 1; ctx.font = small;
    ctx.fillStyle = muted; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    [0, 0.5, 1, 1.5, 2, 2.5].forEach(function (val) {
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
    ctx.strokeStyle = muted; ctx.lineWidth = 1.5; ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(x0, sy(SETPOINT)); ctx.lineTo(x1, sy(SETPOINT)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = muted; ctx.font = small; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(es ? 'Objetivo' : 'Goal', x1 - 26, sy(SETPOINT) - 7);
    plot.line = sy(SETPOINT);
    grip.style.transform = 'translate(' + x1 + 'px,' + plot.line + 'px)';

    /* axes */
    ctx.strokeStyle = border; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + 0.5, y0); ctx.lineTo(x0 + 0.5, y1); ctx.lineTo(x1, y1);
    ctx.stroke();

    /* responses: PID last, so the curve being tuned is on top */
    var stop = Math.max(1, Math.round(N * progress));
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ['lqr', 'pd', 'pid'].forEach(function (id) {
      if (!shown[id]) return;
      ctx.strokeStyle = colors[id];
      ctx.lineWidth = id === 'pid' ? 2.6 : 2;
      ctx.setLineDash(id === 'pd' ? [8, 6] : []);
      ctx.beginPath();
      for (var i = 0; i <= stop; i++) {
        var vy = Math.max(yMin, Math.min(yMax, sims[id].ys[i]));
        var px2 = sx(i * DT), py2 = sy(vy);
        if (i === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
      }
      ctx.stroke();
    });
    ctx.setLineDash([]);

    ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(es ? 'Posición' : 'Position', x0 + 6, y0 + 2);
  }

  /* ── Readout ───────────────────────────────────────────────────────────── */
  function describe(sim, es) {
    if (sim.unstable) return es ? 'Inestable' : 'Unstable';
    var pct = sim.overshoot.toFixed(0) + '%';
    var over = +sim.overshoot.toFixed(0) ? (es ? ' y se pasa ' + pct : ', goes past by ' + pct) : '';
    if (sim.settle !== null) {
      return (es ? 'Llega en ' + sim.settle.toFixed(1) + ' s' : 'Gets there in ' + sim.settle.toFixed(1) + ' s') + over;
    }
    if (sim.swing < 0.01 * SETPOINT) {                           // came to rest, but off target
      var off = Math.round(sim.finalErr * 100) + '%';
      return (es ? 'Se queda a ' + off + ' del objetivo' : 'Stops ' + off + ' away from the goal') + over;
    }
    return (es ? 'No llega en 8 s' : 'Not there after 8 s') + over;
  }

  function report(sims) {
    var es = root.getAttribute('data-lang') === 'es';
    Object.keys(rows).forEach(function (id) {
      var out = rows[id].querySelector('.ctl-out');
      out.textContent = describe(sims[id], es);
      out.classList.toggle('is-unstable', sims[id].unstable);
    });
  }

  /* ── Wiring ────────────────────────────────────────────────────────────── */
  var current = null, animId = null;

  function run(animate) {
    SETPOINT = +inputs.sp.value;
    var kp = +inputs.kp.value, ki = +inputs.ki.value,
        kd = +inputs.kd.value, td = +inputs.td.value;

    valueEls.sp.textContent = SETPOINT.toFixed(2);
    valueEls.kp.textContent = kp.toFixed(1);
    valueEls.ki.textContent = ki.toFixed(2).replace(/\.00$/, '.0');
    valueEls.kd.textContent = kd.toFixed(1);
    valueEls.td.textContent = td + ' ms';

    current = {
      pid: simulate(pid(kp, ki, kd), td),
      pd:  simulate(pid(kp, 0, kd), td),
      lqr: simulate(lqr(td), td)
    };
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

  /* Drag the setpoint: the grip works with touch and mouse, the line itself with a mouse. */
  var dragging = false;
  function near(ev) { return Math.abs(ev.clientY - canvas.getBoundingClientRect().top - plot.line) < 12; }
  function moveTo(ev) {
    var y = ev.clientY - canvas.getBoundingClientRect().top;
    inputs.sp.value = Y_MIN + (plot.bottom - y) / (plot.bottom - plot.top) * (Y_MAX - Y_MIN);  // the slider clamps it
    run(false);
  }
  [grip, canvas].forEach(function (el) {
    el.addEventListener('pointerdown', function (ev) {
      if (el === canvas && (ev.pointerType !== 'mouse' || !near(ev))) return;
      dragging = true; el.setPointerCapture(ev.pointerId); ev.preventDefault();
    });
    el.addEventListener('pointermove', function (ev) {
      if (dragging) moveTo(ev);
      else if (el === canvas) canvas.style.cursor = near(ev) ? 'ns-resize' : '';
    });
    ['pointerup', 'pointercancel'].forEach(function (type) {
      el.addEventListener(type, function () { dragging = false; });
    });
  });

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
    if (el) el.addEventListener('click', function () { preset.apply(null, presets[id]); markPreset(id); });
  });
  /* Light up the preset in use; tuning by hand turns it off. */
  function markPreset(chosen) {
    Object.keys(presets).forEach(function (id) {
      document.getElementById(id).setAttribute('aria-pressed', String(id === chosen));
    });
  }
  ['kp', 'ki', 'kd', 'td'].forEach(function (id) {
    inputs[id].addEventListener('input', function () { markPreset(null); });
  });

  Object.keys(rows).forEach(function (id) {
    rows[id].addEventListener('click', function () {
      shown[id] = !shown[id];
      rows[id].setAttribute('aria-pressed', String(shown[id]));
      if (animId) cancelAnimationFrame(animId);
      draw(current, 1);
    });
  });

  /* Follow the theme and the language without re-simulating. */
  new MutationObserver(function () {
    if (current) { draw(current, 1); report(current); }
  }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-lang'] });

  /* Redraw when the width changes, whatever the cause. */
  var drawnAt = canvas.clientWidth;
  new ResizeObserver(function () {
    if (!current || canvas.clientWidth === drawnAt) return;
    drawnAt = canvas.clientWidth;
    draw(current, 1);
  }).observe(canvas.parentNode);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { if (current) draw(current, 1); });
  }

  run(true);
})();
