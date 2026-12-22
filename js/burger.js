/* ───────────────────────────────────────────────────────────────────────────
   The hamburger maker on the home page.

   Buttons with data-set choose the bun, the toast and the beef. Buttons with
   data-add put one more layer on the stack, in the order they are pressed.
   From that this file draws the hamburger, says why it works and makes the link
   that sends it to somebody. Colours are the --food-* variables in style.css.
   ─────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var svg = document.getElementById('burgerArt');
  if (!svg) return;

  var setters = [].slice.call(document.querySelectorAll('[data-set]'));
  var adders = [].slice.call(document.querySelectorAll('[data-add]'));
  var why = document.getElementById('burgerWhy');
  var verdict = document.getElementById('burgerVerdict');
  var linkRow = document.getElementById('burgerLinkRow'), linkBox = document.getElementById('burgerLink');
  var note = document.getElementById('burgerNote');

  var HOME = 'https://lrodriguez15.github.io/';
  var MOST = 14;                                // layers between the buns

  /* Layers go from the bottom up. */
  var recipes = {
    perfect: { bun: 'potato', toast: 'yes', beef: '80', stack: ['mayo', 'smash', 'american', 'smash', 'american', 'bacon', 'pickles', 'relish', 'ketchup', 'mustard'] },
    fieri: { bun: 'brioche', toast: 'yes', beef: '80', stack: ['donkey', 'smash', 'american', 'pickles', 'onion', 'tomato', 'lettuce'] },
    slater: { bun: 'sesame', toast: 'no', beef: '50', stack: ['thick', 'jack', 'avocado', 'egg', 'chipotle'] }
  };

  var burger, sent = false, count = 0;
  function layer(name) { return { name: name, id: name + count++ }; }
  function load(r) { burger = { bun: r.bun, toast: r.toast, beef: r.beef, stack: r.stack.map(layer) }; }
  function names() { return burger.stack.map(function (l) { return l.name; }); }
  function has(name) { return names().indexOf(name) >= 0; }

  /* ── The link: #burger=bun.toast.beef.layer-layer-layer ─────────────────── */
  function code(b, stack) { return [b.bun, b.toast, b.beef, stack.join('-')].join('.'); }
  function mine() { return code(burger, names()); }
  function known(list, attr, value) { return list.some(function (b) { return b.getAttribute(attr) === value; }); }
  function fromLink() {
    var m = /^#burger=(\w+)\.(\w+)\.(\w+)\.([\w-]*)$/.exec(location.hash);
    if (!m) return null;
    var stack = m[4].split('-').filter(function (n) { return known(adders, 'data-add', n); }).slice(0, MOST);
    var ok = known(setters, 'data-set', 'bun:' + m[1]) && known(setters, 'data-set', 'toast:' + m[2]) && known(setters, 'data-set', 'beef:' + m[3]);
    return ok ? { bun: m[1], toast: m[2], beef: m[3], stack: stack } : null;
  }

  /* ── The drawing: every layer is centred on x = 0 and sits on y = 0 ───────── */
  function repeat(n, f) { var out = ''; for (var i = 0; i < n; i++) out += f(i); return out; }
  function wave(half, step, top, depth) {        // a strip with a wavy lower edge
    var d = 'M' + -half + ' ' + top + 'H' + half + 'V0';
    for (var x = half, i = 0; x > -half; x -= step, i++) {
      d += 'Q' + (x - step / 2) + ' ' + (i % 2 ? -depth : depth) + ' ' + Math.max(-half, x - step) + ' 0';
    }
    return d + 'Z';
  }

  function dots(cls, list, rx, ry) {
    return list.map(function (s) {
      return '<ellipse class="' + cls + '" cx="' + s[0] + '" cy="' + s[1] + '" rx="' + rx + '" ry="' + ry + '" transform="rotate(' + s[2] + ' ' + s[0] + ' ' + s[1] + ')"/>';
    }).join('');
  }
  function melted(cls) { return '<path class="' + cls + '" d="M-114 -5H114Q119 -4 116 1L104 4Q96 5 92 12Q86 19 80 11Q76 4 60 4H22Q12 5 6 15Q-1 22 -8 13Q-12 4 -24 4H-62Q-74 4 -78 10Q-85 18 -92 9Q-97 3 -112 2Q-119 -2 -114 -5Z"/>'; }
  function drips(cls) { return '<path class="' + cls + '" d="M-102 -6H102Q108 -3 98 0Q90 1 86 7Q80 13 75 6Q70 0 40 0H-44Q-54 1 -58 8Q-64 14 -69 6Q-73 0 -98 0Q-108 -2 -102 -6Z"/>'; }

  var art = {
    lettuce: { h: 11, svg: '<path class="f-lettuce" d="' + wave(122, 20.4, -11, 9) + '"/>' },
    tomato:  { h: 12, svg: '<rect class="f-tomato" x="-104" y="-12" width="98" height="12" rx="5"/><rect class="f-tomato" x="4" y="-12" width="98" height="12" rx="5"/>' },
    smash:   { h: 14, svg: '<path class="f-beef" d="M-112 -13L-60 -14L0 -13L64 -14L112 -13Q128 -10 123 -5L128 -2L112 0L98 -1L70 1L30 0L-24 1L-70 0L-102 1L-116 -1L-127 -3L-121 -7Q-124 -11 -112 -13Z"/>' +
                       '<path class="f-crust" d="M-121 -4L-104 -2L-60 -3L0 -2L56 -3L104 -2L122 -4L112 0L70 1L-24 1L-102 1Z"/>' },
    thick:   { h: 32, svg: '<rect class="f-beef" x="-110" y="-32" width="220" height="32" rx="15"/><path class="f-crust" d="M-104 -10Q0 -3 104 -10Q100 0 92 0H-92Q-100 0 -104 -10Z"/>' },
    bacon:   { h: 11, svg: '<path class="f-bacon" d="M-120 -6Q-100 -14 -80 -6T-40 -6T0 -6T40 -6T80 -6T120 -6"/><path class="f-fat" d="M-120 -6Q-100 -14 -80 -6T-40 -6T0 -6T40 -6T80 -6T120 -6"/>' },
    onions:  { h: 9,  svg: '<path class="f-onion" d="M-104 -3Q-92 -11 -80 -3T-56 -4T-30 -3T-6 -5T18 -3T44 -4T70 -3T102 -4"/><path class="f-onion" d="M-92 -6Q-76 0 -62 -6T-34 -6T-4 -7T28 -6T58 -7T92 -6"/>' },
    pickles: { h: 9,  svg: repeat(4, function (i) { return '<rect class="f-pickle" x="' + (-103 + i * 52) + '" y="' + (-9 + i % 2) + '" width="48" height="8" rx="4"/>'; }) },
    relish:  { h: 9,  svg: repeat(22, function (i) { return '<circle class="' + (i % 5 === 2 ? 'f-tomato' : 'f-relish') + '" cx="' + (-98 + i * 9.3) + '" cy="' + (-4.5 - (i * 7 % 4)) + '" r="' + (4 + i % 3 * .7) + '"/>'; }) },
    sauce:   { h: 6,  svg: '<path class="f-sauce" d="M-102 -6H102Q108 -3 98 0Q90 1 86 7Q80 13 75 6Q70 0 40 0H-44Q-54 1 -58 8Q-64 14 -69 6Q-73 0 -98 0Q-108 -2 -102 -6Z"/>' },
    american: { h: 5, svg: melted('f-american') },
    cheddar: { h: 5, svg: melted('f-cheddar') },
    jack:    { h: 5, svg: melted('f-jack') + dots('f-tomato', [[-70, -1, 0], [-20, 0, 0], [34, -1, 0], [88, 2, 0]], 2.4, 1.6) + dots('f-lettuce', [[-46, 0, 0], [8, 2, 0], [62, 0, 0]], 2.4, 1.6) },
    onion:   { h: 8,  svg: repeat(4, function (i) { return '<ellipse class="f-ring" cx="' + (-78 + i * 52) + '" cy="-4" rx="28" ry="4"/>'; }) },
    avocado: { h: 11, svg: repeat(5, function (i) { var x = -100 + i * 40; return '<path class="f-avocado" d="M' + x + ' -3Q' + (x + 20) + ' -20 ' + (x + 42) + ' -3Q' + (x + 21) + ' 3 ' + x + ' -3Z"/>'; }) },
    jalapeno: { h: 8, svg: repeat(5, function (i) { var x = -84 + i * 42; return '<ellipse class="f-chile" cx="' + x + '" cy="-4" rx="17" ry="4.5"/><ellipse class="f-crumb" cx="' + x + '" cy="-4" rx="7" ry="1.8"/>'; }) },
    egg:     { h: 9,  svg: '<path class="f-white" d="M-116 -4Q-100 -10 -60 -9H70Q108 -10 118 -3Q122 5 104 4Q92 3 82 8Q70 11 60 4H-50Q-62 3 -70 9Q-82 12 -90 4Q-122 5 -116 -4Z"/><path class="f-yolk" d="M-30 -8H34Q38 -4 30 0Q24 2 22 9Q18 16 13 9Q10 3 0 3Q-26 3 -30 -8Z"/>' },
    pineapple: { h: 11, svg: repeat(2, function (i) { var x = -104 + i * 106; return '<rect class="f-pineapple" x="' + x + '" y="-11" width="100" height="11" rx="5"/><path class="f-char" d="M' + (x + 18) + ' -10L' + (x + 24) + ' -1M' + (x + 46) + ' -10L' + (x + 52) + ' -1M' + (x + 74) + ' -10L' + (x + 80) + ' -1"/>'; }) },
    rings:   { h: 15, svg: repeat(3, function (i) { var x = -72 + i * 72; return '<rect class="f-fried" x="' + (x - 34) + '" y="-15" width="68" height="15" rx="7.5"/><rect class="f-crumb" x="' + (x - 18) + '" y="-9.5" width="36" height="4" rx="2"/>'; }) },
    ketchup: { h: 6, svg: drips('f-ketchup') },
    mustard: { h: 6, svg: drips('f-mustard') },
    mayo:    { h: 6, svg: drips('f-mayo') },
    donkey:  { h: 6, svg: drips('f-donkey') + dots('f-char-dot', [[-80, -3, 0], [-36, -2, 20], [2, -3, 0], [44, -3, 30], [82, 2, 0]], 2, 1.4) },
    chipotle: { h: 6, svg: drips('f-chipotle') }
  };

  /* ── Buns: a base and a lid, cut faces darker when toasted ──────────────── */
  var DOME = 'M-110 -6Q-112 -62 0 -62Q112 -62 110 -6Q110 0 102 0H-102Q-110 0 -110 -6Z';
  var SHINE = '<path class="f-shine" d="M-78 -36Q-54 -54 -16 -55"/>';
  var tops = {
    potato: '<path class="f-bun" d="M-112 -8V-24Q-112 -56 -70 -56H70Q112 -56 112 -24V-8Q112 0 102 0H-102Q-112 0 -112 -8Z"/><path class="f-shine" d="M-88 -36Q-82 -46 -62 -47H-20"/>',
    sesame: '<path class="f-bun" d="' + DOME + '"/>' + dots('f-crumb', [[-62, -38, -20], [-34, -50, 15], [-4, -42, -10], [28, -51, 25], [58, -39, 10], [-84, -22, 30], [84, -23, -25], [-24, -30, 40], [30, -32, -30]], 5, 2.7),
    brioche: '<path class="f-bun" d="M-108 -6Q-120 -72 0 -72Q120 -72 108 -6Q108 0 100 0H-100Q-108 0 -108 -6Z"/><path class="f-shine" d="M-80 -42Q-54 -63 -12 -64"/>',
    pretzel: '<path class="f-bun" d="' + DOME + '"/><path class="f-cut" d="M-44 -50L-26 -24M-10 -56L4 -28M28 -54L38 -27"/>' + dots('f-salt', [[-72, -30, 20], [-54, -40, 0], [-20, -44, 30], [16, -46, 10], [54, -40, 45], [74, -28, 0], [60, -20, 20], [-60, -18, 10], [16, -18, 0]], 2.6, 2),
    concha: '<path class="f-bun" d="' + DOME + '"/><path class="f-sugar" d="M-98 -24Q-88 -60 0 -60Q88 -60 98 -24Q84 -14 70 -24Q54 -12 36 -22Q18 -10 0 -21Q-18 -10 -36 -22Q-54 -12 -70 -24Q-84 -14 -98 -24Z"/><path class="f-shell" d="M0 -60V-22M-14 -59Q-34 -44 -36 -23M14 -59Q34 -44 36 -23M-34 -56Q-66 -44 -70 -25M34 -56Q66 -44 70 -25"/>',
    lettuce: '<g transform="translate(0,-8)"><path class="f-leaf" d="M-118 0Q-122 -34 -80 -34Q-52 -50 -16 -40Q20 -52 56 -38Q118 -42 118 0Z"/><path class="f-lettuce" d="WAVE"/><path class="f-vein" d="M-84 -14Q-40 -30 0 -20Q46 -34 88 -14"/></g>'
  };
  var heights = { potato: 56, brioche: 72 };
  function bun(end) {
    var kind = burger.bun, toasted = burger.toast === 'yes', leaf = kind === 'lettuce';
    var face = toasted ? 'f-toast' : 'f-crumb';
    if (end === 'top') return { h: heights[kind] || 62, svg: '<g class="is-' + kind + '">' + tops[kind].replace('WAVE', wave(118, 19.7, -4, 12)) + (leaf ? '' : '<path class="' + face + '" d="M-106 -5H106Q106 0 100 0H-100Q-106 0 -106 -5Z"/>') + '</g>' };
    if (leaf) return { h: 16, svg: '<path class="f-leaf" d="M-118 -16H118Q112 2 74 0Q40 8 0 1Q-40 8 -74 0Q-112 2 -118 -16Z"/><path class="f-vein" d="M-80 -9Q-40 -2 0 -8Q40 -2 80 -9"/>' };
    return { h: 26, svg: '<g class="is-' + kind + '"><path class="f-bun" d="M-108 -26H108V-14Q108 0 90 0H-90Q-108 0 -108 -14Z"/><path class="' + face + '" d="M-108 -26H108V-21H-108Z"/></g>' };
  }

  var shown = {};
  function place(el, y) { el.style.transform = 'translate(180px,' + y + 'px)'; }

  function draw() {
    var look = burger.bun + burger.toast;
    var stack = [{ key: 'bottom' + look, piece: bun('bottom') }].concat(burger.stack.map(function (l) {
      return { key: l.id, piece: art[l.name], id: l.id };
    }), { key: 'top' + look, piece: bun('top') });
    var height = stack.reduce(function (sum, l) { return sum + l.piece.h; }, 0);
    var room = Math.max(330, height + 44), next = {};   // a tall one is seen from further away
    svg.setAttribute('viewBox', [180 - room * 6 / 11, 165 - room / 2, room * 12 / 11, room].join(' '));
    var y = 165 + height / 2;                    // the hamburger stays centred as it grows
    stack.forEach(function (l) {
      var el = shown[l.key];
      if (!el) {
        el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        el.innerHTML = l.piece.svg;
        el.setAttribute('class', 'layer');
        if (l.id) el.setAttribute('data-layer', l.id);
        el.style.opacity = 0;
        place(el, y - 70);                       // it drops in from above
      }
      svg.appendChild(el);                       // keeps the paint order bottom to top
      el.getBoundingClientRect();                // so the browser animates from here
      el.style.opacity = 1;
      place(el, y);
      next[l.key] = el;
      y -= l.piece.h;
    });
    Object.keys(shown).forEach(function (key) { if (!next[key]) shown[key].remove(); });
    shown = next;
    svg.setAttribute('data-beef', burger.beef);
  }

  /* ── Why it works ──────────────────────────────────────────────────────── */
  function both(en, es) { return '<span class="lang-en">' + en + '</span><span class="lang-es">' + es + '</span>'; }

  var reasons = {
    perfect: both('<b>Mine:</b> a toasted potato bun, two smashed patties, and the three classics: ketchup, mustard and mayo.', '<b>La mía:</b> pan de papa tostado, dos carnes aplastadas y las tres clásicas: cátsup, mostaza y mayonesa.'),
    fieri: both('<b>Guy Fieri style:</b> he smashes a ball of beef very thin, then adds a splash of water and covers it so the steam melts the cheese.', '<b>Al estilo Guy Fieri:</b> aplasta una bola de carne hasta dejarla muy delgada, le echa un chorrito de agua y la tapa para que el vapor derrita el queso.'),
    slater: both('<b>Slater’s 50/50 style:</b> Scott Slater’s idea was to grind the bacon into the patty, half and half with the beef.', '<b>Al estilo Slater’s 50/50:</b> la idea de Scott Slater fue moler el tocino junto con la carne, mitad y mitad.'),
    bun: {
      potato: both('<b>Potato bun:</b> soft and a little sweet. The potato starch holds on to water, so it stays tender.', '<b>Pan de papa:</b> suave y un poco dulce. El almidón de la papa retiene agua, por eso no se reseca.'),
      sesame: both('<b>Sesame bun:</b> the regular one. It stays out of the way and lets the beef talk.', '<b>Pan con ajonjolí:</b> el de siempre. No estorba y deja hablar a la carne.'),
      brioche: both('<b>Brioche:</b> butter and egg in the dough make it rich and shiny.', '<b>Brioche:</b> lleva mantequilla y huevo, por eso es brillante y con más sabor.'),
      pretzel: both('<b>Pretzel bun:</b> chewy and salty, strong enough for a heavy burger.', '<b>Pan pretzel:</b> correoso y salado, aguanta una hamburguesa pesada.'),
      concha: both('<b>Concha:</b> Mexican sweet bread. Sweet, salty and a bit crazy.', '<b>Concha:</b> dulce, salado y un poco de locura.'),
      lettuce: both('<b>No bread:</b> wrapped in lettuce. Fresh, and very messy.', '<b>Sin pan:</b> envuelta en lechuga. Fresca y muy batida.')
    },
    toast: both('<b>Toasted:</b> the golden side soaks up less juice, so the bun holds until the last bite.', '<b>Tostado:</b> el lado dorado absorbe menos jugo y el pan aguanta hasta la última mordida.'),
    beef: {
      50: both('<b>50/50:</b> half beef, half ground bacon. Smoky and salty all the way through.', '<b>50/50:</b> mitad res y mitad tocino molido. Sabe a humo en cada mordida.'),
      70: both('<b>70/30:</b> plenty of flavour, but it drips and shrinks a lot on the grill.', '<b>70/30:</b> mucho sabor, pero escurre y se encoge bastante al cocinarse.'),
      80: both('<b>80/20:</b> 80% lean, 20% fat. Just enough fat to keep it juicy.', '<b>80/20:</b> 80% carne magra y 20% grasa. La grasa justa para que quede jugosa.'),
      90: both('<b>90/10:</b> very lean, so it tends to come out dry.', '<b>90/10:</b> muy magra, por eso tiende a quedar seca.')
    },
    layer: {
      smash: both('<b>Smash:</b> pressed thin on a very hot griddle, it gets a brown, crispy crust. That browning is the Maillard reaction.', '<b>Smash:</b> aplastada sobre una plancha muy caliente, se le hace una costra dorada y crujiente. Ese dorado es la reacción de Maillard.'),
      thick: both('<b>Thick:</b> less crust and more juicy centre. It takes longer to cook through.', '<b>Gruesa:</b> menos costra y más centro jugoso. Tarda más en cocerse por completo.'),
      american: both('<b>American cheese:</b> it melts without separating, so it hugs the meat.', '<b>Queso americano:</b> se derrite sin separarse, por eso abraza la carne.'),
      cheddar: both('<b>Cheddar:</b> more flavour, but it lets out some fat when it melts.', '<b>Cheddar:</b> más sabor, pero suelta algo de grasa al derretirse.'),
      jack: both('<b>Pepper jack:</b> a mild cheese with bits of chile.', '<b>Pepper jack:</b> queso suave con trocitos de chile.'),
      pickles: both('<b>Pickles:</b> the acid cuts through the fat.', '<b>Pepinillos:</b> lo ácido equilibra la grasa.'),
      bacon: both('<b>Bacon:</b> salt, smoke and crunch.', '<b>Tocino:</b> sal, humo y algo crujiente.'),
      relish: both('<b>Relish:</b> sweet and sour in the same bite.', '<b>Relish:</b> dulce y ácido en la misma mordida.'),
      onion: both('<b>Raw onion:</b> sliced very thin, so it crunches without taking over.', '<b>Cebolla cruda:</b> en rebanadas muy delgadas, truena sin robarse el sabor.'),
      onions: both('<b>Grilled onions:</b> cooked slowly, they turn sweet.', '<b>Cebolla asada:</b> con fuego lento se pone dulce.'),
      avocado: both('<b>Avocado:</b> creamy, and I’m Mexican, so of course.', '<b>Aguacate:</b> cremoso, y soy mexicano, así que claro que va.'),
      jalapeno: both('<b>Jalapeños:</b> heat, and some acid too.', '<b>Jalapeños:</b> pican y además dan acidez.'),
      egg: both('<b>Fried egg:</b> the yolk becomes the sauce.', '<b>Huevo estrellado:</b> la yema se vuelve la salsa.'),
      pineapple: both('<b>Grilled pineapple:</b> if it works on tacos al pastor, it works here.', '<b>Piña asada:</b> si funciona en los tacos al pastor, funciona aquí.'),
      rings: both('<b>Onion rings:</b> crunch in the middle of all the soft layers.', '<b>Aros de cebolla:</b> crujen entre tantas capas suaves.'),
      sauce: both('<b>Burger sauce:</b> mayo, ketchup, mustard and chopped pickle. A bit of everything in one spoonful.', '<b>Salsa para hamburguesa:</b> mayonesa, cátsup, mostaza y pepinillo picado. Un poco de todo en una cucharada.'),
      donkey: both('<b>Donkey Sauce:</b> Guy Fieri’s own. Mayo with roasted garlic, mustard and Worcestershire sauce.', '<b>Donkey Sauce:</b> la de Guy Fieri. Mayonesa con ajo rostizado, mostaza y salsa inglesa.'),
      ketchup: both('<b>Ketchup:</b> sweet and sour, the one everybody reaches for.', '<b>Cátsup:</b> dulce y ácida, la que todos buscan primero.'),
      mustard: both('<b>Mustard:</b> sharp, it wakes up the beef.', '<b>Mostaza:</b> picosita y ácida, despierta a la carne.'),
      mayo: both('<b>Mayo:</b> it’s mostly oil, so on the bun it also slows the juice down.', '<b>Mayonesa:</b> es casi puro aceite, por eso en el pan también frena el jugo.'),
      chipotle: both('<b>Chipotle mayo:</b> creamy, smoky and a little hot.', '<b>Mayonesa de chipotle:</b> cremosa, ahumada y un poco picante.')
    },
    empty: both('<b>Empty bun:</b> press the buttons and each layer lands on top of the last one.', '<b>Pan vacío:</b> presiona los botones y cada capa cae sobre la anterior.'),
    shield: both('<b>Your order:</b> that first layer helps keep the juice away from the bottom bun.', '<b>Tu orden:</b> esa primera capa ayuda a proteger el pan de abajo del jugo.'),
    soggy: both('<b>Your order:</b> something wet right on the bottom bun. Eat it fast before it falls apart.', '<b>Tu orden:</b> algo jugoso directo sobre el pan de abajo. Cómetela rápido antes de que se deshaga.'),
    melts: both('<b>Your order:</b> cheese right on the hot patty, so it melts.', '<b>Tu orden:</b> el queso va justo sobre la carne caliente, así se derrite.'),
    cold: both('<b>Your order:</b> the cheese isn’t touching the meat, so it won’t melt much.', '<b>Tu orden:</b> el queso no toca la carne, así que casi no se va a derretir.')
  };

  function any(list) { return list.some(has); }
  function isMeat(n) { return n === 'smash' || n === 'thick'; }
  function isCheese(n) { return n === 'american' || n === 'cheddar' || n === 'jack'; }

  function order(list) {                         // what the order of the clicks does
    var out = [];
    if (!list.length) return [reasons.empty];
    if (/^(lettuce|onion|american|cheddar|jack|mayo|donkey|chipotle)$/.test(list[0])) out.push(reasons.shield);
    if (/^(tomato|sauce|ketchup|mustard|relish|pineapple|egg|avocado)$/.test(list[0])) out.push(reasons.soggy);
    if (any(['american', 'cheddar', 'jack']) && list.some(isMeat)) {
      var hot = list.some(function (n, i) { return isCheese(n) && (isMeat(list[i - 1]) || isMeat(list[i + 1])); });
      out.push(hot ? reasons.melts : reasons.cold);
    }
    return out;
  }

  function title(list) {
    var meat = list.filter(isMeat).length;
    if (mine() === code(recipes.perfect, recipes.perfect.stack)) return both('This is <b>my perfect one</b>', 'Esta es <b>mi hamburguesa perfecta</b>');
    if (!list.length) return both('Just bread, for now', 'Puro pan, por ahora');
    if (!meat) return both('Where’s the beef?', '¿Y la carne?');
    if (list.length >= MOST) return both('That’s as tall as it gets', 'Más alta ya no se puede');
    if (meat > 2) return both('You’re going to need napkins', 'Vas a necesitar servilletas');
    if (burger.bun === 'concha') return both('The Chilanga', 'La Chilanga');
    if (has('pineapple')) return both('Al pastor’s cousin', 'La prima del pastor');
    if (has('avocado') && has('jalapeno')) return both('The Mexican', 'La Mexicana');
    if (has('egg')) return both('Breakfast counts too', 'También cuenta como desayuno');
    if (burger.bun === 'lettuce') return both('The one for January', 'La de enero');
    if (burger.bun === 'pretzel') return both('The Oktoberfest', 'La Oktoberfest');
    return both('That one’s yours', 'Esta es la tuya');
  }

  function render() {
    var list = names(), lines = [], seen = {};
    setters.forEach(function (b) {
      var part = b.getAttribute('data-set').split(':');
      b.setAttribute('aria-pressed', String(burger[part[0]] === part[1]));
    });
    adders.forEach(function (b) {
      b.classList.toggle('is-in', has(b.getAttribute('data-add')));
      b.disabled = list.length >= MOST;
    });
    document.getElementById('burgerUndo').disabled = document.getElementById('burgerClear').disabled = !list.length;

    Object.keys(recipes).forEach(function (r) { if (mine() === code(recipes[r], recipes[r].stack)) lines.push(reasons[r]); });
    lines = lines.concat(order(list));
    lines.push(reasons.bun[burger.bun]);
    if (burger.toast === 'yes' && burger.bun !== 'lettuce') lines.push(reasons.toast);
    if (list.some(isMeat)) lines.push(reasons.beef[burger.beef]);
    list.forEach(function (n) { if (!seen[n] && reasons.layer[n]) { seen[n] = 1; lines.push(reasons.layer[n]); } });
    why.innerHTML = lines.map(function (l) { return '<li>' + l + '</li>'; }).join('');
    verdict.innerHTML = sent ? both('Somebody sent you <b>this one</b>', 'Alguien te mandó <b>esta</b>') : title(list);
    linkRow.hidden = true; note.innerHTML = '';
    draw();
  }
  function change(f) { return function (ev) { sent = false; f(ev); render(); }; }

  setters.forEach(function (b) {
    b.addEventListener('click', change(function () {
      var part = b.getAttribute('data-set').split(':');
      burger[part[0]] = part[1];
    }));
  });
  adders.forEach(function (b) {
    b.addEventListener('click', change(function () {
      if (burger.stack.length < MOST) burger.stack.push(layer(b.getAttribute('data-add')));
    }));
  });
  svg.addEventListener('click', function (ev) {  // clicking a layer takes it out
    var el = ev.target.closest('[data-layer]');
    if (el) change(function () {
      burger.stack = burger.stack.filter(function (l) { return l.id !== el.getAttribute('data-layer'); });
    })();
  });
  document.getElementById('burgerUndo').addEventListener('click', change(function () { burger.stack.pop(); }));
  document.getElementById('burgerClear').addEventListener('click', change(function () { burger.stack = []; }));
  [].forEach.call(document.querySelectorAll('[data-recipe]'), function (b) {
    b.addEventListener('click', change(function () { load(recipes[b.getAttribute('data-recipe')]); }));
  });

  function one(list) { return list[Math.floor(Math.random() * list.length)]; }
  document.getElementById('burgerRandom').addEventListener('click', change(function () {
    ['bun', 'toast', 'beef'].forEach(function (group) {
      burger[group] = one(setters.map(function (b) { return b.getAttribute('data-set').split(':'); })
        .filter(function (p) { return p[0] === group; }))[1];
    });
    var patty = one(['smash', 'smash', 'thick']), cheese = one(['american', 'cheddar', 'jack']);
    var rest = adders.map(function (b) { return b.getAttribute('data-add'); })
      .filter(function (n) { return !isMeat(n) && !isCheese(n); }).sort(function () { return Math.random() - 0.5; });
    var under = Math.random() < 0.5 ? rest.splice(0, 1) : [];
    var meat = Math.random() < 0.5 ? [patty, cheese] : [patty, cheese, patty, cheese];
    burger.stack = under.concat(meat, rest.slice(0, 2 + Math.floor(Math.random() * 3))).map(layer);
  }));

  /* ── Send it ───────────────────────────────────────────────────────────── */
  document.getElementById('burgerSend').addEventListener('click', function () {
    var es = document.documentElement.getAttribute('data-lang') === 'es';
    var url = HOME + '#burger=' + mine();
    function show(copied) {
      linkBox.value = url; linkRow.hidden = false;
      note.innerHTML = copied ? both('Link copied. Paste it to whoever is buying.', 'Enlace copiado. Pégaselo a quien vaya a invitar.')
        : both('Copy this link and send it.', 'Copia este enlace y mándalo.');
      if (!copied) linkBox.select();
    }
    function copy() {
      if (!navigator.clipboard) return show(false);
      navigator.clipboard.writeText(url).then(function () { show(true); }, function () { show(false); });
    }
    if (!navigator.share) return copy();
    navigator.share({ title: es ? 'Te mando una hamburguesa' : 'I’m sending you a hamburger', text: es ? 'Mira la hamburguesa que armé:' : 'Look at the hamburger I built:', url: url })
      .catch(function (e) { if (e.name !== 'AbortError') copy(); });
  });

  function open() {                              // a hamburger that came in the address
    var r = fromLink();
    if (!r) return false;
    load(r); sent = true; render();
    var show = function () { document.getElementById('burger').scrollIntoView(); };
    if (document.readyState === 'complete') show(); else window.addEventListener('load', show);   // the maps above change the height
    return true;
  }
  window.addEventListener('hashchange', open);
  if (!open()) { load(recipes.perfect); render(); }
})();
