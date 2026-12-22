/* ───────────────────────────────────────────────────────────────────────────
   The hamburger maker on the home page.

   The buttons hold the choices (data-burger names the group, data-value the
   option). From them this file stacks the drawing, bottom bun first, and lists
   why each choice works. Colours are the --food-* variables in style.css.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var svg = document.getElementById('burgerArt');
  if (!svg) return;

  var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-burger]'));
  var why = document.getElementById('burgerWhy');
  var verdict = document.getElementById('burgerVerdict');

  var PERFECT = { beef: '80', style: 'smash', count: '2', cheese: 'american', extras: ['pickles', 'bacon', 'relish'] };
  var burger = JSON.parse(JSON.stringify(PERFECT));

  /* ── The drawing: every layer is centred on x = 0 and sits on y = 0 ───────── */
  function repeat(n, f) { var out = ''; for (var i = 0; i < n; i++) out += f(i); return out; }
  function wave(half, step, top, depth) {        // a strip with a wavy lower edge
    var d = 'M' + -half + ' ' + top + 'H' + half + 'V0';
    for (var x = half, i = 0; x > -half; x -= step, i++) {
      d += 'Q' + (x - step / 2) + ' ' + (i % 2 ? -depth : depth) + ' ' + Math.max(-half, x - step) + ' 0';
    }
    return d + 'Z';
  }

  var art = {
    bottom:  { h: 26, svg: '<path class="f-bun" d="M-108 -26H108V-14Q108 0 90 0H-90Q-108 0 -108 -14Z"/><path class="f-crumb" d="M-108 -26H108V-21H-108Z"/>' },
    lettuce: { h: 11, svg: '<path class="f-lettuce" d="' + wave(122, 20.4, -11, 9) + '"/>' },
    tomato:  { h: 12, svg: '<rect class="f-tomato" x="-104" y="-12" width="98" height="12" rx="5"/><rect class="f-tomato" x="4" y="-12" width="98" height="12" rx="5"/>' },
    smash:   { h: 14, svg: '<path class="f-beef" d="M-112 -13L-60 -14L0 -13L64 -14L112 -13Q128 -10 123 -5L128 -2L112 0L98 -1L70 1L30 0L-24 1L-70 0L-102 1L-116 -1L-127 -3L-121 -7Q-124 -11 -112 -13Z"/>' +
                       '<path class="f-crust" d="M-121 -4L-104 -2L-60 -3L0 -2L56 -3L104 -2L122 -4L112 0L70 1L-24 1L-102 1Z"/>' },
    thick:   { h: 32, svg: '<rect class="f-beef" x="-110" y="-32" width="220" height="32" rx="15"/><path class="f-crust" d="M-104 -10Q0 -3 104 -10Q100 0 92 0H-92Q-100 0 -104 -10Z"/>' },
    cheese:  { h: 5,  svg: '<path class="f-cheese" d="M-114 -5H114Q119 -4 116 1L104 4Q96 5 92 12Q86 19 80 11Q76 4 60 4H22Q12 5 6 15Q-1 22 -8 13Q-12 4 -24 4H-62Q-74 4 -78 10Q-85 18 -92 9Q-97 3 -112 2Q-119 -2 -114 -5Z"/>' },
    bacon:   { h: 11, svg: '<path class="f-bacon" d="M-120 -6Q-100 -14 -80 -6T-40 -6T0 -6T40 -6T80 -6T120 -6"/><path class="f-fat" d="M-120 -6Q-100 -14 -80 -6T-40 -6T0 -6T40 -6T80 -6T120 -6"/>' },
    onions:  { h: 9,  svg: '<path class="f-onion" d="M-104 -3Q-92 -11 -80 -3T-56 -4T-30 -3T-6 -5T18 -3T44 -4T70 -3T102 -4"/><path class="f-onion" d="M-92 -6Q-76 0 -62 -6T-34 -6T-4 -7T28 -6T58 -7T92 -6"/>' },
    pickles: { h: 9,  svg: repeat(4, function (i) { return '<rect class="f-pickle" x="' + (-103 + i * 52) + '" y="' + (-9 + i % 2) + '" width="48" height="8" rx="4"/>'; }) },
    relish:  { h: 9,  svg: repeat(22, function (i) { return '<circle class="' + (i % 5 === 2 ? 'f-tomato' : 'f-relish') + '" cx="' + (-98 + i * 9.3) + '" cy="' + (-4.5 - (i * 7 % 4)) + '" r="' + (4 + i % 3 * .7) + '"/>'; }) },
    sauce:   { h: 6,  svg: '<path class="f-sauce" d="M-102 -6H102Q108 -3 98 0Q90 1 86 7Q80 13 75 6Q70 0 40 0H-44Q-54 1 -58 8Q-64 14 -69 6Q-73 0 -98 0Q-108 -2 -102 -6Z"/>' },
    top:     { h: 62, svg: '<path class="f-bun" d="M-110 -6Q-112 -62 0 -62Q112 -62 110 -6Q110 0 102 0H-102Q-110 0 -110 -6Z"/>' +
                       [[-62, -38, -20], [-34, -50, 15], [-4, -42, -10], [28, -51, 25], [58, -39, 10], [-84, -22, 30], [84, -23, -25], [-24, -30, 40], [30, -32, -30]].map(function (s) {
                         return '<ellipse class="f-crumb" cx="' + s[0] + '" cy="' + s[1] + '" rx="5" ry="2.7" transform="rotate(' + s[2] + ' ' + s[0] + ' ' + s[1] + ')"/>';
                       }).join('') }
  };

  function has(name) { return burger.extras.indexOf(name) >= 0; }

  /* Bottom to top. The key keeps a layer the same element while others come and go. */
  function layers() {
    var out = [['bottom', 'bottom']];
    ['lettuce', 'tomato'].forEach(function (n) { if (has(n)) out.push([n, n]); });
    for (var i = 0; i < +burger.count; i++) {
      out.push([burger.style + i, burger.style]);
      if (burger.cheese !== 'none') out.push(['cheese' + i, 'cheese']);
    }
    ['bacon', 'onions', 'pickles', 'relish', 'sauce'].forEach(function (n) { if (has(n)) out.push([n, n]); });
    out.push(['top', 'top']);
    return out;
  }

  var shown = {};
  function place(el, y) { el.style.transform = 'translate(180px,' + y + 'px)'; }

  function draw() {
    var stack = layers(), next = {};
    var height = stack.reduce(function (sum, layer) { return sum + art[layer[1]].h; }, 0);
    var y = (330 + height) / 2;                 // the hamburger stays centred as it grows
    stack.forEach(function (layer) {
      var key = layer[0], piece = art[layer[1]], el = shown[key];
      if (!el) {
        el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        el.innerHTML = piece.svg;
        el.style.opacity = 0;
        place(el, y - 70);                      // it drops in from above
      }
      svg.appendChild(el);                      // keeps the paint order bottom to top
      el.getBoundingClientRect();               // so the browser animates from here
      el.style.opacity = 1;
      place(el, y);
      next[key] = el;
      y -= piece.h;
    });
    Object.keys(shown).forEach(function (key) { if (!next[key]) shown[key].remove(); });
    shown = next;
    svg.setAttribute('data-cheese', burger.cheese);
    svg.setAttribute('data-beef', burger.beef);
  }

  /* ── Why it works ──────────────────────────────────────────────────────── */
  function both(en, es) { return '<span class="lang-en">' + en + '</span><span class="lang-es">' + es + '</span>'; }

  var reasons = {
    beef: {
      70: both('<b>70/30:</b> plenty of flavour, but it drips and shrinks a lot on the grill.', '<b>70/30:</b> mucho sabor, pero escurre y se encoge bastante al cocinarse.'),
      80: both('<b>80/20:</b> 80% lean, 20% fat. Just enough fat to keep it juicy.', '<b>80/20:</b> 80% carne magra y 20% grasa. La grasa justa para que quede jugosa.'),
      90: both('<b>90/10:</b> very lean, so it tends to come out dry.', '<b>90/10:</b> muy magra, por eso tiende a quedar seca.')
    },
    style: {
      smash: both('<b>Smash:</b> pressed thin on a very hot griddle, it gets a brown, crispy crust. That browning is the Maillard reaction.', '<b>Smash:</b> aplastada sobre una plancha muy caliente, se le hace una costra dorada y crujiente. Ese dorado es la reacción de Maillard.'),
      thick: both('<b>Thick:</b> less crust and more juicy centre. It takes longer to cook through.', '<b>Gruesa:</b> menos costra y más centro jugoso. Tarda más en cocerse por completo.')
    },
    cheese: {
      american: both('<b>American cheese:</b> it melts without separating, so it hugs the meat.', '<b>Queso americano:</b> se derrite sin separarse, por eso abraza la carne.'),
      cheddar: both('<b>Cheddar:</b> more flavour, but it lets out some fat when it melts.', '<b>Cheddar:</b> más sabor, pero suelta algo de grasa al derretirse.'),
      none: both('<b>No cheese:</b> I respect it, but I don’t share it.', '<b>Sin queso:</b> lo respeto, pero no lo comparto.')
    },
    extras: {
      pickles: both('<b>Pickles:</b> the acid cuts through the fat.', '<b>Pepinillos:</b> lo ácido equilibra la grasa.'),
      bacon: both('<b>Bacon:</b> salt, smoke and crunch.', '<b>Tocino:</b> sal, humo y algo crujiente.'),
      relish: both('<b>Relish:</b> sweet and sour in the same bite.', '<b>Relish:</b> dulce y ácido en la misma mordida.')
    }
  };

  function same() {
    return ['beef', 'style', 'count', 'cheese'].every(function (g) { return burger[g] === PERFECT[g]; }) &&
           burger.extras.slice().sort().join() === PERFECT.extras.slice().sort().join();
  }

  function render() {
    buttons.forEach(function (b) {
      var group = b.getAttribute('data-burger'), value = b.getAttribute('data-value');
      b.setAttribute('aria-pressed', String(group === 'extras' ? has(value) : burger[group] === value));
    });
    var lines = [reasons.beef[burger.beef], reasons.style[burger.style], reasons.cheese[burger.cheese]];
    Object.keys(reasons.extras).forEach(function (n) { if (has(n)) lines.push(reasons.extras[n]); });
    why.innerHTML = lines.map(function (l) { return '<li>' + l + '</li>'; }).join('');
    verdict.innerHTML = same() ? both('This is <b>my perfect one</b>', 'Esta es <b>mi hamburguesa perfecta</b>')
      : +burger.count === 3 ? both('You’re going to need napkins', 'Vas a necesitar servilletas')
      : burger.extras.length > 5 ? both('It has everything. Good luck biting it', 'Trae de todo. Suerte con la mordida')
      : both('That one’s yours', 'Esta es la tuya');
    draw();
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      var group = b.getAttribute('data-burger'), value = b.getAttribute('data-value');
      if (group !== 'extras') burger[group] = value;
      else if (has(value)) burger.extras.splice(burger.extras.indexOf(value), 1);
      else burger.extras.push(value);
      render();
    });
  });

  document.getElementById('burgerPerfect').addEventListener('click', function () {
    burger = JSON.parse(JSON.stringify(PERFECT));
    render();
  });

  document.getElementById('burgerRandom').addEventListener('click', function () {
    ['beef', 'style', 'count', 'cheese'].forEach(function (group) {
      var options = buttons.filter(function (b) { return b.getAttribute('data-burger') === group; });
      burger[group] = options[Math.floor(Math.random() * options.length)].getAttribute('data-value');
    });
    burger.extras = buttons.filter(function (b) { return b.getAttribute('data-burger') === 'extras' && Math.random() < 0.5; })
      .map(function (b) { return b.getAttribute('data-value'); });
    render();
  });

  render();
})();
