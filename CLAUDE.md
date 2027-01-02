# lrodriguez15.github.io — teaching site

## Project Overview

Static course website for the classes Leopoldo Rodriguez teaches at Tec de Monterrey and IDEA.
One landing page (`index.html`), a hub page per course, and `lectures/` + `labs/` underneath.
Hosted on GitHub Pages. No build step, no framework, no npm — plain HTML/CSS/JS.

## Structure

```
lrodriguez15.github.io/
├── index.html              # Personal home page: about, career map, controller demo
├── about.html              # Forwards to index.html#about, keeps old links working
├── projects.html           # Helgen engineering work
├── publications.html       # Research record
├── writing.html            # Talks and essays (empty state for now)
├── teaching/
│   └── index.html          # The courses landing page
├── <course>.html           # Course hubs: oop-cpp, algorithmic-thinking, …
├── lectures/NN-slug.html   # Individual lectures
├── labs/                   # Lab handouts
├── files/                  # Downloadable course files
├── css/style.css           # The whole stylesheet
└── js/
    ├── main.js             # Theme + language toggles, every page
    ├── hero-code.js        # "Code" in the headline types the T-shirt in the photo
    ├── submenu.js          # Marks the part of the home page in view
    ├── playground.js       # Tabs that switch between the home-page demos
    ├── nn-demo.js          # The home-page neural network
    ├── pid-demo.js         # The home-page controller comparison (PID, PD, LQR)
    ├── path-demo.js        # The home-page drone that picks the best route
    ├── burger.js           # The home-page hamburger maker
    ├── career-map.js       # The home-page career map
    └── career-map-geo.js   # Map outlines (generated, do not edit)
```

The course hubs and `lectures/` stay at the repo root on purpose: moving them under
`teaching/` would break the relative links inside twenty-eight lecture pages for no gain.
Only the courses *index* moved.

### The nav

Every page carries the same section nav, with each label in both languages
(`.lang-en` / `.lang-es`), and so do Home and Teaching in the breadcrumb. It is plain markup, repeated per page —
there is no include step. If you change it, change it everywhere; the pages were patched
with a script once and can be again.

### The home-page submenu

The row under the nav bar (`.sub-nav`, home page only) links to each part of the page. A new part needs an `id`,
a link there and its `id` in the `scroll-margin-top` rule of `css/style.css`. `--stick` is the height that stays on top.

### The home-page playground

The texts are for the general public: an everyday example first (a shower, avocados), no jargon, tú in Spanish,
and a short "Try this" list whose results must match what the demo really does.
Buttons and sliders carry the correct technical name with the everyday one below it in `<small>`.

Three demos share one section of `index.html`. `js/playground.js` shows the panel of the selected
tab; to add a demo, add a `role="tab"` button and its `role="tabpanel"`.

**Neural network** (`js/nn-demo.js`): two inputs, 0 to 8 tanh neurons, one output, trained in the
page. The data sets are in the `makers` object, and `islands` places the random areas of the "Random" button. 0 neurons is the perceptron. It stops while its tab is hidden.

**Control:** `js/pid-demo.js` runs one second-order plant with transport delay under three controllers and
draws the step responses to a canvas. The setpoint can be dragged on the plot or set with its slider. The other sliders tune the PID, the PD shares its Kp and Kd,
and the LQR (observer + predictor) has fixed gains and a model that is 15% wrong on purpose.
No libraries. It reads its colours from the stylesheet at draw time and redraws on theme or
language change. Presets live in the `presets` object near the bottom of the file.

**Trajectories** (`js/path-demo.js`): a drone tries many smooth curves between islands and keeps the one with the lowest cost
(length, bending, closeness to the islands; the sliders are the weights). "Lattice" searches a grid with dynamic programming, "Curve family"
compares whole curves. Places are in `scenes`, weights in `presets`. The islands were placed so that each preset gives a
different route and resolution 3 a longer one; if you move them, check the "Try this" list again.

### The hamburger maker

Each press of a `data-add` button puts one more layer on top, in click order; `data-set` buttons choose the bun, the toast
and the beef. To add an ingredient, add its button in `index.html`, its drawing in `art` and a line in `reasons.layer`; a bun
also needs its lid in `tops`. Named hamburgers are in `recipes` (`perfect` is Leo's), bottom layer first.
"Send this burger" shares a link like `/#burger=potato.yes.80.smash-american`, so do not rename the values once links are out.
The `--food-*` colours sit on `.burger-view` and do not change with the theme.

### The career map

The stops are the `<li class="stop">` items in `index.html`. Edit dates and texts there;
`js/career-map.js` builds the pins, route and timeline from them and draws the
globe on a canvas (orthographic, colours from the `--map-*` variables on `.cmap-view`). `data-year`,
`data-label` and `data-org` are the short texts on the timeline.

## Adding a New Lecture

1. Copy an existing lecture file, e.g.:
   ```
   cp lectures/03-polymorphism.html lectures/04-my-topic.html
   ```
2. Update the `<title>`, breadcrumb text, `lecture-num`, `<h1>`, and chip tags at the top.
3. Fill in the four sections: **Overview**, **Notes**, **Code Examples**, **Slides**, **Exercises**.
4. Add a new card to `index.html` inside `.card-grid`:
   ```html
   <div class="card">
     <span class="card-num">Lecture 04</span>
     <span class="card-title">Your Topic Title</span>
     <span class="card-desc">One-line description of the lecture.</span>
     <div class="chips">
       <span class="chip chip-blue">keyword</span>
     </div>
     <a class="card-link" href="lectures/04-my-topic.html">View lecture →</a>
   </div>
   ```
5. Naming convention: `lectures/NN-slug.html` where `NN` is zero-padded (01, 02, …).

## Syntax Highlighting

Prism.js (v1.29.0, okaidia theme) is loaded from CDN on each lecture page.
Wrap every code block like this — no extra config needed:

```html
<pre><code class="language-cpp">
// your C++ code here
</code></pre>
```

Prism autoloader handles the C++ grammar automatically.

## Theme and CSS variables (css/style.css)

The site is **dark navy, orange and white by default, with a light theme** on the sun/moon button.
Every colour comes from a CSS variable, so nothing hard-codes a hex value outside the two
palette blocks at the top of `css/style.css`.

- Dark palette lives on `:root`.
- Light palette lives on `html[data-theme="light"]`.
- The footer stays navy in light: it reuses the dark values, so change both. The nav bar follows the theme.
- Orange marks what you can click plus the short labels; teal green marks highlights (title
  rules, list markers, card edges, code).
- The operating system's setting is ignored on purpose: everyone starts in dark.
- `js/main.js` writes the choice to `localStorage` under `lr-theme`. The short script in each
  page's `<head>` applies it before the first paint.

| Variable       | Light     | Dark      | Usage                         |
|----------------|-----------|-----------|-------------------------------|
| `--bg`         | `#f7f5f0` | `#0e1524` | Page background               |
| `--bg-alt`     | `#e8ecf4` | `#151f35` | About block, table heads      |
| `--surface`    | `#fffefb` | `#16203a` | Cards, step panels            |
| `--border`     | `#d3d9e5` | `#283350` | Borders, dividers             |
| `--accent`     | `#b0461a` | `#f0885f` | Links, rules, eyebrows, chips |
| `--text`       | `#1f2c48` | `#e6eaf2` | Body text                     |
| `--heading`    | `#151f35` | `#ffffff` | Headings                      |
| `--muted`      | `#4f5d78` | `#a7b3c7` | Secondary text, labels        |
| `--max-w`      | `1080px`             || Page width, nav, main, footer |
| `--measure`    | `44rem`              || Width of every text column    |
| `--inset`      | `1.5rem`             || Left edge inside every panel  |

## Type: one font, five sizes

League Spartan, Helgen's title font (Guía de Estilos v1.5), is the only font on the site.
It is served from `css/fonts/` in 400, 600 and 700. Helgen's body font, MADE Evolve Sans,
is not used because the copy we have is licensed for personal use only. Code blocks keep
the system monospace (`--font-code`).

| Token        | Size         | Used for                                    |
|--------------|--------------|---------------------------------------------|
| `--fs-h1`    | 2.5–3.75rem  | Page title                                  |
| `--fs-h2`    | 2rem         | Section title                               |
| `--fs-h3`    | 1.5rem       | Card, entry and stop titles                 |
| `--fs-body`  | 1.25rem      | All reading text                            |
| `--fs-small` | 1.0625rem    | Labels, buttons, chips, dates, chart text   |

Do not write a raw `font-size`, a second font, uppercase labels or letter-spacing. Text is
left-aligned everywhere; only numbers in table columns go right.

## House style

- **Eyebrow** above a title: `<p class="hero-eyebrow">` or `<span class="card-num">` —
  small, semibold, accent colour.
- `h1` and `h2` grow a short teal rule underneath automatically. Suppress it with
  `class="no-rule"`.
- **Call to action**: `<a class="card-link">` — small, semibold, accent, arrow at the end.
- Card status flag: `<span class="card-status status-live|status-done|status-upcoming">`.

## Bilingual content (EN / ES)

Wrap each language in `.lang-en` / `.lang-es`. `js/main.js` sets `data-lang` on `<html>`,
and the stylesheet hides the other language. The choice persists under `lr-lang` and
defaults to the browser's language.

```html
<p><span class="lang-en">Exams and rubrics</span><span class="lang-es">Exámenes y rúbricas</span></p>
```

Pages with no `.lang-*` blocks are left alone.

## Chips / Tags

Three colour variants available:

```html
<span class="chip chip-blue">keyword</span>
<span class="chip chip-green">keyword</span>
<span class="chip chip-orange">keyword</span>
```

## Adding Slides

Replace the placeholder in the slides section with a real link:

```html
<!-- Before (placeholder) -->
<span class="slide-placeholder">Slides not yet uploaded</span>

<!-- After (real link) -->
<a class="slide-btn" href="https://..." target="_blank" rel="noopener">Open slides ↗</a>
```

## Dependencies (CDN — no install required)

| Library          | CDN URL pattern                                      |
|------------------|------------------------------------------------------|
| Prism CSS        | `cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/themes/prism-okaidia.min.css` |
| Prism core JS    | `cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/components/prism-core.min.js` |
| Prism autoloader | `cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/plugins/autoloader/prism-autoloader.min.js` |

## Deployment

Push to the `main` branch — GitHub Pages serves the site automatically from the repo root.
No build action required.

Browsers keep the old CSS and JS for ten minutes, so new HTML can show up with old styles. `index.html` loads them
as `style.css?v=9`: raise that number everywhere in the file whenever a change to the home page touches `css/` or `js/`.
