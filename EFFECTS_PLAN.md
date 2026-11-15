# Kerivo site: visual effects implementation plan

Hand-off plan for the implementing model. Project root: `C:\Users\dell\Downloads\fr-complete\fr`
(Vite + React 18, GSAP 3 + ScrollTrigger, Lenis, cobe globe). Dev server is already
running at http://localhost:5173/ — do not start a second one.

## Goal

The owner supplied a list of ten effect ideas and asked for "the best of these, used
moderately, fitting the site's type and look". The site is a warm editorial B2B page:
cream paper (`--bg #f8f4ec`), navy ink, orange + teal accents, Manrope / Instrument
Serif headings, navy "feature" panels. It is already richly animated (dotted globe,
GSAP reveals, pinned scroll scenes, waveforms, custom cursor).

So: **three additions, no more.** Each one upgrades something that already exists
rather than adding a new attraction.

| # | Effect | Covers from the list | Where |
|---|--------|----------------------|-------|
| 1 | Living voice orb | Voice/AI orb, blob morphing, simplex noise, audio-reactive | Home `ConsoleTeaser` + real console `VoiceCore` |
| 2 | Halftone flow field | Dot-matrix/halftone, noise flow field, generative art | `PageHero` backdrop (inner pages) + footer |
| 3 | Aurora drift | Aurora / mesh gradient | Home hero `.hero__aurora` (CSS only) |

**Deliberately not built:** ASCII shader, glitch/CRT/scanlines, boids/particles. They
read as hacker/retro/gaming and fight the paper-and-serif brand. A separate
audio-visualizer is also unnecessary: the hero call card and bar rings already do it,
and effect 1 makes the console orb react to real audio.

## Ground rules

- **No new npm dependencies.** Canvas 2D only (no WebGL, no three.js).
- Drive animation from `gsap.ticker` (as `Globe.jsx` and `BarRing.jsx` do), never a
  bare `requestAnimationFrame` loop.
- Every canvas must: cap DPR at 2, resize via `ResizeObserver`, stop ticking while
  off screen (`IntersectionObserver`), and under `reducedMotion()` (from `src/lib/gsap.js`)
  draw exactly one static frame and never tick.
- All canvases are decorative: `aria-hidden="true"`, `pointer-events: none`.
- Colours come from the existing CSS tokens so the dark panels (which re-scope
  `--w`, `--violet`, `--cyan`, see `base.css` ~line 323) work automatically.
- The working tree has the owner's **uncommitted edits** (`index.html`, `Footer.jsx`,
  `Header.jsx`, `Loader.jsx`, `MenuOverlay.jsx`, possibly more). Never revert or
  reformat them; make minimal, surgical edits. Do not touch `dist/`. Do not commit.
- Match the code style: small components, a short doc comment on top explaining
  the "why", 2-space indent, double quotes.

## Step 0 — `src/lib/noise.js` (new)

A self-contained 3D simplex noise (Gustavson's public-domain algorithm, ~50 lines,
fixed permutation table so output is deterministic).

```js
export function noise3(x, y, z) // returns roughly -1..1
```

Used by both canvases, with `z` as time.

## Step 1 — Living voice orb

### 1a. `src/components/VoiceOrb.jsx` (new)

Props: `level = 0` (0..1), `active = true`, `className`.

- Renders `<canvas className={"voice-orb " + className} aria-hidden="true" />`.
- **Colour:** the canvas has CSS `color: var(--orb-color)`. Read
  `getComputedStyle(canvas).color` (always resolves to `rgb(...)`), parse to r,g,b.
  Re-read whenever a `tone` prop changes (pass `tone` purely as an effect dependency)
  and lerp the drawn colour toward the new target each frame (~0.08) so state
  changes cross-fade.
- **Geometry:** the canvas is larger than the visible orb so the blob can bulge and
  glow without clipping: base radius `R = canvasCssSize / 2 / 1.45`.
- **Per frame** (keep `level`/`active` in refs like `BarRing` does; smooth level
  internally with `s += (target - s) * 0.12`, since the live level only updates ~20 fps):
  - `t += dt * (0.25 + 0.9 * s)`; amplitude `a = 0.035 + 0.11 * s`.
  - Build a closed path of 96 points:
    `r(θ) = R * scale * (1 + a * k * (noise3(cosθ*1.1 + seed, sinθ*1.1, t) + 0.5 * noise3(cosθ*2.3, sinθ*2.3 + seed, t*1.6)))`
    and connect with quadratic curves through midpoints (smooth, no corners).
  - Draw order:
    1. Glow: radial gradient of the orb colour, alpha 0.35 → 0, radius `R*1.45`.
    2. Back blob: `scale 1.07`, `k 1.6`, seed 11, colour alpha 0.28.
    3. Mid blob: `scale 1.03`, `k 1.25`, seed 37, colour alpha 0.5.
    4. Front blob: `scale 1`, `k 1`, seed 0, solid colour; then, clipped to this
       path, a white radial highlight at (35%, 30%) alpha 0.45 → 0 and a black
       linear shade from 55% down to the bottom, alpha 0 → 0.32. (Overlaying
       white/black avoids any colour-mixing maths.)
  - The offset semi-transparent layers are what give the liquid/metaball feel.
- When `active` is false and the smoothed level has settled, keep ticking at the
  idle amplitude (a slow breathing blob is the point) — but still stop entirely
  when off screen.

### 1b. Home teaser — `src/sections/home/ConsoleTeaser.jsx`, `src/styles/home.css` (~line 1425)

- Inside `.teaser__core` add `<VoiceOrb className="teaser__blob" level={...} />`
  behind the `<Mic />` icon. `.teaser__core` loses its `background`, `box-shadow`
  and round clip (the canvas now draws them); set `--orb-color: #3bae9e`. Position
  the canvas absolutely, centred, at 145% of the core's size; keep the icon above it
  (`position: relative; z-index: 1`).
- **Simulated speech level:** no React state. Keep a `levelRef` object and give
  `VoiceOrb` an optional `levelRef` prop it reads in preference to `level`. In the
  existing `useGSAP` block add a paused, repeating tween that every ~0.28 s eases
  `levelRef.current` to a random 0.15–0.85 value with an occasional ~0.6 s pause
  near 0.05 (speech cadence), and add it to the existing `[wave, pulse]`
  play/pause list in the `ScrollTrigger.onToggle`. On `pointerenter` of
  `.teaser__visual` bias the random range up (0.5–1), restore on leave (hook into
  the existing `fast`/`calm` handlers).
- Reduce the existing `pulse` scale tween from 1.06 to 1.03 — the blob now carries
  the life. Keep the bar ring, timer, and intro `gsap.from(".teaser__orb")` as is.

### 1c. Real console — `src/components/VoiceCore.jsx`, `src/styles/console.css` (~lines 185–215)

- In `.core`, replace the gradient background with
  `<VoiceOrb className="core__orb" tone={tone} level={speaking ? level : 0} />`
  and delete the `core__sheen` span (the canvas draws the highlight). `.core`:
  remove `background`, `box-shadow`, `overflow: hidden`; canvas absolutely
  positioned and centred at 145%, `--orb-color: var(--state-color)`.
  First confirm where `--state-color` is set per `data-tone` (grep `console.css`)
  and that it is inherited by the canvas.
- This is the genuine audio-reactive piece: `level` here is the live analyser
  level from `lib/audioLevel.js` for whichever side is speaking.
- Lower the existing GSAP scale swell from `0.12` to `0.05` so it does not double
  up with the blob. Leave `BarRing`, `.core-ripples` and the mic badge untouched.
- The console must still look right in every state: idle, connecting, on-hold,
  agent-speaking, user-speaking, error.

## Step 2 — Halftone flow field

### 2a. `src/components/HalftoneField.jsx` (new)

Props: `className`, `spacing = 14` (CSS px), `maxRadius = 2.6`, `alpha = 0.14`,
`interactive = true`.

- A grid of dots whose radius follows a slowly drifting noise field, so soft
  "ink tides" move across the paper — it rhymes with the dotted cobe globe.
  `v = noise3(x * 0.0035, y * 0.0035, t * 0.06)`; `r = maxRadius * smoothstep(-0.35, 0.75, v)`;
  skip dots with `r < 0.35`.
- **Pointer bloom** (only when `interactive` and `(hover: hover) and (pointer: fine)`):
  dots within 150 px of the pointer grow by up to `+1.6px * falloff²`. Listen on
  `window` (`pointermove`, passive) and convert to canvas coords, since the canvas
  has `pointer-events: none`. Ease the pointer position (lerp 0.12) and fade the
  bloom out when the pointer leaves the host's bounds.
- **Drawing:** one colour, `rgba(var(--w), alpha)` — read `--w` from computed
  style once per resize. One `beginPath()`, `moveTo` + `arc` per dot, a single
  `fill()` per frame.
- **Budget:** throttle to ~30 fps (skip alternate ticker frames). If
  `cols * rows > 4500`, raise the spacing until it fits. Static single frame under
  reduced motion.
- Edge fade is done in CSS with a `mask-image`, not in canvas.

### 2b. Inner-page heroes — `src/components/ui.jsx` (`PageHero`, ~line 180), `src/styles/components.css` (~line 1070)

- Replace `<div className="phero__grid" />` with
  `<HalftoneField className="phero__dots" />`.
- `.phero__dots`: `position: absolute; inset: 0; width/height 100%`, and reuse the
  radial mask currently on `.phero__grid`
  (`radial-gradient(ellipse 70% 60% at 50% 35%, #000 20%, transparent 75%)`).
  Remove the now-unused `.phero__grid` rule after grepping that nothing else uses it.
- The text must stay comfortably readable: if dots feel busy behind the title,
  lower `alpha` (try 0.10) before touching anything else.

### 2c. Footer — `src/components/Footer.jsx`, footer styles (grep `.footer__glow`)

- Add `<HalftoneField className="footer__dots" alpha={0.09} interactive={false} />`
  directly after the existing `<div className="footer__glow" />`. One line plus an
  import — the file has the owner's uncommitted edits, so change nothing else.
- `.footer__dots`: absolute, covering the footer, `z-index` below content, masked
  to fade toward the top-right (`radial-gradient(ellipse 80% 70% at 85% 0%, #000, transparent 70%)`).
  The footer re-scopes `--w` to white, so the dots come out pale on navy.
- Skip it for the compact console footer (`compact` prop) — the console is a tool.

## Step 3 — Aurora drift (`src/styles/home.css`, `.hero__aurora` ~line 43)

CSS only. The aurora is currently a static blurred conic gradient.

```css
@media (prefers-reduced-motion: no-preference) {
  .hero__aurora {
    animation: aurora-drift 32s ease-in-out infinite alternate;
    will-change: transform;
  }
}
@keyframes aurora-drift {
  0%   { transform: translate3d(-3%, -2%, 0) rotate(-4deg) scale(1); }
  50%  { transform: translate3d(4%, 3%, 0) rotate(5deg) scale(1.08); }
  100% { transform: translate3d(-1%, 5%, 0) rotate(-2deg) scale(1.03); }
}
```

Only `transform` animates, so the 90 px blur is rasterised once. GSAP does not
animate `.hero__aurora` (it animates the globe/content/calls/watermark wrappers),
so there is no transform conflict. Do **not** apply this to `.phero__glow` — GSAP
already scrubs its transform.

## Verification (in the browser at localhost:5173)

1. Home: aurora visibly but slowly drifts; hero text contrast unchanged.
2. Home → "console teaser" card: orb is an organic morphing blob, pulses like
   speech, intensifies on hover, pauses when scrolled away.
3. `/console`: orb renders in idle state with the right colour; if a call can be
   placed, it reacts to voice and changes colour per state. No clipping at the
   blob's edges.
4. `/solutions`, `/about`, `/walkthrough`: dot field drifts behind the hero,
   blooms subtly near the cursor, title stays readable.
5. Footer on a marketing page shows faint dots; console footer does not.
6. Mobile width (375 px): everything renders, no horizontal scroll, dots stay light.
7. Emulate `prefers-reduced-motion: reduce`: every effect is a still frame.
8. Console has no errors or warnings; navigating between routes several times
   leaves no ticker callbacks running (canvases clean up on unmount).
9. `npm run build` succeeds.

## Files touched

New: `src/lib/noise.js`, `src/components/VoiceOrb.jsx`, `src/components/HalftoneField.jsx`
Edited: `src/sections/home/ConsoleTeaser.jsx`, `src/components/VoiceCore.jsx`,
`src/components/ui.jsx`, `src/components/Footer.jsx`, `src/styles/home.css`,
`src/styles/console.css`, `src/styles/components.css` (+ the footer's stylesheet).
