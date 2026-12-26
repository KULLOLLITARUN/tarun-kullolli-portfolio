# Performance ledger

Every performance experiment on the site, kept or reverted, so a dead idea is not tried twice.
Rule: a change stays only if it beats the baseline by more than run-to-run noise and the tests
stay green. A neutral change is reverted.

## Orb draw audit (branch `perf-orb-draw`, December 2026)

How it was measured: headless Chrome (`channel: 'chrome'`), 1440x900 at 2x DPR, the production
build served with `vite preview`. The page's `CanvasRenderingContext2D` methods are wrapped to
count calls per redraw. The numbers below are exact call counts. Headless Chrome has no GPU
(software rendering, the orb only manages 3-5 redraws a second), so millisecond figures are only
indicative; check frame time in a real browser's Performance panel.

Strokes per redraw (the hero orb at full resolution; `scrolled` is the page resting at 300px):

| Idea                                                                                                    | Commit        | Before                        | After                                            | Verdict  | Why                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------- | ------------- | ----------------------------- | ------------------------------------------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Batch the falling shell streaks into shared strokes (colour, lift, opacity, width)                      | `86335da`     | scrolled: ~2,195              | ~945                                             | kept     | Streaks peeling off while the page scrolls were stroked one by one. First try with finer lift and width steps only reached ~1,210; coarser steps (4 lift levels, half-pixel widths) got to ~945.                            |
| Batch the rim loops' segments by rim and brightness (8 levels)                                          | `434de5d`     | idle: ~490                    | ~326                                             | kept     | 2 rims x 96 single-segment strokes became ~16. Scrolled: ~945 to ~777.                                                                                                                                                      |
| Batch the circuit arcs by colour class, opacity and width; inline the projection                        | `2c90c33`     | idle: ~326                    | ~227                                             | kept     | About 160 strokes with an `hsla()` string each, and about 2,000 array allocations a frame, replaced by ~20 shared strokes. Scrolled: ~777 to ~677.                                                                          |
| Remove per-point allocations in the glass sheets, build each sheet's outline once, hoist the dash array | not committed | median 5.0 ms per draw        | median 4.9 ms                                    | reverted | Inside noise (three interleaved runs of ~225 draws each: 5.0/5.1/4.9 vs 4.7/5.0/4.9 ms). Allocation was not the bottleneck: a draw is only about 5 ms of JavaScript.                                                        |
| Let the adaptive resolution step back up after a slow stretch (`src/orb/adaptiveQuality.js`)            | `4e9ec4d`     | never recovered after a hitch | recovers after ~6 s of fast frames, with backoff | kept     | A correctness fix, not a speed one. Covered by `tests/adaptiveQuality.test.js` (2 of its 5 tests fail if recovery is removed). Not verified on the real page: headless Chrome is too slow for frames to ever count as fast. |

JavaScript time per orb animation callback, original build against the build after the three
batching commits (three interleaved runs): medians 5.4 / 6.1 / 5.5 ms before and 5.0 / 4.5 / 4.9 ms
after, about 10-20% less. The stroke batching paid off; allocation churn did not.

## Load stalls in the first ~1.4 s (December 2026)

Reported in dev mode: short stalls of 66-100 ms at ~0.4 s (React work), ~0.9 s (a React render burst)
and ~1.3 s (the three.js first frame). They reproduce in the production build (headless Chrome,
software rendering: long tasks at ~0.1 s, ~0.65-0.8 s when the particle-scene chunk arrives, and
~1.0-1.4 s), so they are not only dev-mode overhead.

| Idea                                                                                                                                                                                                                                 | Commit                      | Before                                                                                                                                                                                                                                             | After                                                                                                                                                                                                                | Verdict  | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cache `window.scrollY` in one shared `pageScroll.y` (passive scroll listener) instead of reading it in every frame loop                                                                                                              | not committed               | `scrollY` getter 66-208 ms in the first 2.6 s; layouts 90-98 (187-210 ms); task 1,804-1,884 ms                                                                                                                                                     | `scrollY` ~0 ms; layouts 92-95 (196-215 ms); task 1,803-1,903 ms                                                                                                                                                     | reverted | The cost moved, it did not go away: `getBoundingClientRect` rose from 7-19 ms to 97-248 ms because it now pays the same forced layout. Layout count, layout time and total task time were unchanged (five interleaved runs), and the long-task sum before 2 s overlapped (798-1,102 vs 925-1,049 ms over six loads). Frames over 25 ms before 1.5 s dropped slightly (mean 5.3 to 4.2), inside noise.                                                                                                                                                  |
| Read the orb's accent from `themeState.colors.accent` instead of `getComputedStyle` in `readAccent` (`KairoOrb.jsx`)                                                                                                                 | not committed               | 3 forced style recalcs from `readAccent`, 46-50 ms; layouts 67-71 (124-156 ms); style recalcs 79-82 (107-112 ms) (three dev traces)                                                                                                                | `readAccent` gone, but `Hero.jsx` `measure` gained 2 forced style recalcs of 37-44 ms; layouts 69-73 (126-134 ms); style recalcs 79-83 (104-108 ms) (three dev traces)                                               | reverted | The cost moved again. About 940 elements restyle when the web fonts finish loading ("Fonts changed" invalidations, 939 both before and after); that work is paid by whichever code first forces a style flush, which was `readAccent` and is now `measure`. Totals did not move beyond run-to-run variation.                                                                                                                                                                                                                                           |
| Preload the three font files the first screen uses (Geist latin, Geist Mono 400 and 500) from `index.html`                                                                                                                           | branch `perf-font-preload`  | fonts requested at 190-430 ms (dev) and 55-380 ms (prod), only once `main.jsx` imports `fonts.css`; a 940-element "Fonts changed" burst at 400-750 ms in every run; layout in the first 1.5 s 148-196 ms (dev), 131-212 ms (prod)                  | fonts requested with the HTML (~25 ms); no "Fonts changed" burst in any run; layout in the first 1.5 s 109-135 ms (dev), 107-152 ms (prod); by 2.6 s 177-222 ms to 144-174 ms (dev), 185-225 ms to 156-170 ms (prod) | kept     | The restyle went away rather than moving: the fonts are ready before the first style pass. Layout time was lower in every interleaved pair (three dev, three prod). Style recalc totals, long tasks and FCP stayed inside run-to-run variation. Each file is downloaded once (checked over CDP, no "preloaded but not used" warning). Latin-ext is not preloaded; nothing on the first screen uses it. Measured on localhost, so the bandwidth the preloads take from the JS bundle on a slow link is not shown: check LCP in Lighthouse after deploy. |
| Mascot frame loop: write an SVG attribute only when its value changed (rounded to 0.01, 0.001 for scales), and leave the children of hidden groups (thought dots, steam, `zzz`) alone while the group is at opacity 0 (`Mascot.jsx`) | branch `perf-mascot-writes` | 78 SVG `setAttribute` calls a frame, idle or not; "SVG resource invalidated" in the first 1.5 s 1,291-1,493 (dev), 1,315-1,545 (prod); layout in the first 1.5 s 109-131 ms (dev), 110-121 ms (prod); by 2.6 s 143-170 ms (dev), 165-170 ms (prod) | 9 a frame idle, ~10.5 with the pointer moving; invalidations 810-882 (dev), 728-888 (prod); layout in the first 1.5 s 82-111 ms (dev), 74-103 ms (prod); by 2.6 s 104-129 ms (dev), 109-141 ms (prod)                | kept     | Layout time was lower in every interleaved pair, and the 2.6 s ranges do not overlap. Style recalc, long tasks and FCP stayed inside run-to-run variation. What still writes every frame is real motion: the body bob, legs, eyes and the left glove. The steam puffs alone had been 24 writes a frame while invisible. Not tried: a 30 fps loop or starting after the intro, which would change how Kairo moves.                                                                                                                                      |
| `Hero.jsx` `measure`: drop the synchronous call at mount and read `entry.contentRect.height` from the `ResizeObserver` instead of `el.clientHeight`                                                                                  | not committed               | 1 forced layout from `measure`, 0.3 ms; layout in the first 1.5 s 71-101 ms (three dev traces, with the font and mascot changes in)                                                                                                                | no forced layout from `Hero.jsx`; layout in the first 1.5 s 62-120 ms                                                                                                                                                | reverted | The forced read is gone, but it only cost 0.3 ms. Its earlier 13 ms (and the 37-44 ms in the `readAccent` attempt) was the font restyle and the mascot invalidations being paid at that point; with those fixed there was nothing left to save, and the totals stayed inside run-to-run variation.                                                                                                                                                                                                                                                     |

What the `scrollY` attempt showed: about 92 layouts in 2.6 s is roughly one per frame, so the page is
not flushing layout repeatedly within a frame. The ~200 ms of layout comes from something changing the
DOM or styles on every frame during the intro, and reading `scrollY` was only where that bill was paid.

What a Chrome trace of the first 1.5 s showed (dev build, invalidation tracking on, headless; 68
layouts, 124 ms, and 79 style recalcs, 107 ms). Counts are inflated by tracing, so read them as
relative:

- The mascot rewrites SVG attributes every frame, and each write is logged as an "SVG resource
  invalidated" layout invalidation. In `Mascot.jsx`: `setArm` (666-668), the eyes, brows and cheeks
  block (768-782), the floating hearts loop (810-813), the legs and `zzz` (912-923). About 114 frames
  each wrote these attributes, and the three hearts wrote `cx`, `cy`, `r` and `opacity` (about 342
  writes each). This is the main source of per-frame invalidation. Not yet tried: skip writes whose
  value did not change, run the mascot's loop at 30 fps like the orb, or start it after the intro.
- `readAccent` forced 3 style recalcs costing 46-50 ms, but only because fonts were still loading
  (see the table). The same restyle would still happen at the next style flush.
  entry's size would avoid that.
- The starfield's `window.scrollY` read (`ParticleScene.jsx`) forced 29 layouts (22 ms) and 29 style
  recalcs (27 ms), but it is only the first reader after the mascot's writes. Not the cause.
- About 1,000 "Added to layout" invalidations had no JavaScript stack (probably React inserting DOM
  during the intro); not attributed.

Where the load time goes (CPU profile of the dev build, first 2.6 s, self time): the starfield's
`useFrame` 195 ms (which is where the `scrollY` reads sit), three's first use of its programs 65 ms,
the mascot's frame loop 48 ms, the main particle scene's `useFrame` 36 ms, `Hero.jsx` `measure`
34 ms, the orb's `readAccent` (`getComputedStyle`) 17 ms. Shader compilation is already done
off-thread with `compileAsync`.

## Lighthouse after the load work (December 2026)

Lighthouse 12.8 (simulated throttling, headless Chrome, software WebGL), median of three runs, both
builds served locally with `vite preview`. "Before" is `main` at `76bf3eb` (before the font preload,
the mascot write cache and the site review changes), "after" is `main` at `2285ea2`.

| Form    | Build  | Performance | FCP    | LCP         | TBT    | CLS   |
| ------- | ------ | ----------- | ------ | ----------- | ------ | ----- |
| Mobile  | before | 93          | 2.11 s | 2.45 s      | 177 ms | 0.001 |
| Mobile  | after  | 95          | 1.81 s | 2.43 s      | 151 ms | 0     |
| Desktop | before | 92          | 0.50 s | 0.62 s      | 230 ms | 0     |
| Desktop | after  | 91          | 0.48 s | 0.74-0.80 s | 231 ms | 0     |

- Mobile got faster: first paint about 0.3 s earlier and the small layout shift is gone.
- Desktop LCP (the nav wordmark, which is text) rose by about 0.15 s, still well under 2.5 s. Keeping
  only the Geist preload (dropping the two Geist Mono ones) did not bring it back: median 0.74 s
  against 0.74-0.80 s with all three, inside noise, so all three preloads stay.
- Desktop TBT (about 230 ms) is the same before and after: it is the 3D scene's start-up under
  software WebGL, not something this work added. It is why desktop scores 90-93 while mobile, which
  skips the scene, scores 95-97. The live site measured 97 (mobile) and 90 (desktop) on 2026-12-05.

## Case-study screenshot slab (branch `ui-experiments`, December 2026)

The case study's screenshot drawn as a lit 3D slab (`ShotStage.jsx`: drei `RoundedBox`, `Image`, and
`Environment` with `Lightformer` panels instead of an HDRI file). Desktop screens (at least 900px wide)
with WebGL only, loaded when a case study opens. The first load grows only by the `Shot` wrapper and
the three.js chunk split below.

| What                              | Before (main `7eb11e0`)                       | After                                                                          |
| --------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------ |
| Main chunk (first load)           | 420.4 KB, 139.1 KB gzip                       | 421.4 KB, 139.5 KB gzip (the `Shot` wrapper)                                   |
| three.js + R3F                    | inside the ParticleScene chunk: 255.1 KB gzip | a shared chunk (243.6 KB gzip) + ParticleScene 13.0 KB gzip: 256.6 KB together |
| Desktop first load, all JS        | 410.5 KB (gzip -9 of the deployed files)      | 412.7 KB (+2.1 KB: the main chunk and the split above)                         |
| New, only when a case study opens | none                                          | ShotStage 22.9 KB gzip                                                         |
| Dev tools (leva, r3f-perf)        | none                                          | not in the production build (behind `import.meta.env.DEV`)                     |
| Frames                            | none                                          | on demand: drawn only during the entrance and while the slab leans             |

The lean's damping is a copy of maath's `easing.damp` inside `ShotStage.jsx`. Importing maath made the
bundler put a shared chunk (3.4 KB gzip) that the Glow chunk also imported, so every desktop visit
downloaded it, case study or not.

Not measured yet: frame time in a real browser (headless Chrome renders WebGL in software). Open a
case study with `npm run dev` and read the r3f-perf panel, or record a DevTools trace.

## Kairo acting on the page (branch `kairo-agent`, December 2026)

Kairo opens case studies (also at their results or their walk-through), goes to sections, starts the
tour, switches to recruiter mode, copies the email or changes the colours when a visitor asks
(`src/chat/commands.js`). No new dependencies, no new requests, nothing runs at load.

| What                    | Before                  | After                                             |
| ----------------------- | ----------------------- | ------------------------------------------------- |
| Main chunk (first load) | 421.6 KB, 139.5 KB gzip | 426.7 KB, 141.3 KB gzip (commands + the handlers) |
| Live model prompt       | résumé + site guide     | + the action list (about 150 tokens per question) |

## Polish build (branch `polish-and-cleanup`, December 2026)

Measured in Chrome with the GPU on (Intel Iris Xe), production builds, old against new.

| Change                                                                                                | Before                 | After                                                           | Verdict                                                                              |
| ----------------------------------------------------------------------------------------------------- | ---------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Particle streams follow flow noise (`particles/flowNoise.js`) instead of sine waves                   | 3.2 ms per frame       | 3.7 ms (single runs range 2.7 to 10.4 in both)                  | kept for the look: the difference is inside the noise, and scrolling stays at 60 fps |
| Particle resolution steps back up after a slow stretch (shared `orb/adaptiveQuality.js`, 24 ms limit) | 1.5x, then 1x for good | 1.5x, 1.05x while slow, 1.5x again                              | kept: a correctness fix. A laptop that really cannot hold 1.5x still settles near 1x |
| Card grows into its case study (`morph.js`, View Transitions)                                         | none                   | main chunk 141.9 to 143.2 KB gzip, with the other small motions | kept: no library                                                                     |
| Screenshot zoom (PhotoSwipe)                                                                          | none                   | 17.0 KB + 1.4 KB CSS gzip, only on the first tap                | kept: nothing at load                                                                |
| Accent colour read from the theme state in the particle code                                          | -                      | speed-neutral                                                   | first reverted as a speed change; now in as part of the cleanup                      |
| Remove the blur on forming cards                                                                      | -                      | no clear gain                                                   | not done                                                                             |

Frame cost was measured with the frame cap off, alternating between two browsers so heat affects both
alike. Two separate runs one after the other are useless on a laptop: the later one is always slower.

## Still open

- The mascot loop now writes ~9 SVG attributes a frame (see the table). If it still shows up, the options left change the motion: run it at 30 fps like the orb, or start it after the intro.
- `Hero.jsx` `measure`: use the `ResizeObserver` entry's size instead of `el.clientHeight`.
- Dashed edge strokes run on all 18 glass sheets (36 dashed strokes a redraw at full detail). Dashing
  is expensive in the rasteriser. Limiting it to the 6 big sheets would change the look, so it is
  the owner's call.
- The orb canvas is `size + tail` tall (420x735) and the whole 315 px tail is cleared and rasterised
  every redraw, though it is only used while the pieces drift away on scroll.
- The adaptive resolution (orb and particles) counts a 30 Hz display (or battery-saver capped `requestAnimationFrame`)
  as slow, and always has.

## Ideas not worth doing

- Pausing the chat avatar (the 30 px orb in the chat header). The open item said it redrew "with the
  chat never opened", but the chat is not a pop-up: it sits in the hero and is shown once the intro
  splits (`Chat visible={split}`), so the avatar animating at the orb's 30 fps cap is by design. It
  already stops when the hero scrolls away or the tab is hidden. Measured (headless, software canvas):
  about 0.6 ms of canvas calls per redraw against about 4 ms for the hero orb, and hiding it changed
  total script time by less than run-to-run noise. Nearly all of it is the gold shell's 340 streaks
  (about 56 batched strokes) and the circuit arcs (about 20 strokes).
- Fewer points per circuit-arc piece on the avatar (3-5 instead of 6-18, under 0.1 px from the curve
  at 30 px): line segments per redraw fell from about 735 to 480 but the time stayed at 0.52-0.82 ms
  against 0.58-0.71 ms before. Reverted as neutral; the cost is in the strokes, not the points.
  Cutting it further would change the look (fewer streaks, or a 15 fps avatar).
- Stopping the `tour-particles` canvas "when no tour is running" (it is now `OrbGather.jsx` and only runs for
  the intro; the tour flights are gone). It already stopped: it only runs for
  the tour flights and for the intro, where the name's particles gather into the orb, and then hides
  itself (`display: none`, no animation frame). The dots seen without a tour (about 450 a redraw) were
  that intro gather, slowed down by headless Chrome: the orb clock advances at most 50 ms a frame, so
  its 2.8 s takes about 30 s at 2-4 fps. Watched over 60 s: dots from about 10 s, the canvas hidden
  at about 40 s, nothing drawn after. In a real browser the gather lasts about 3 s. Headless timings
  of anything on the orb clock are stretched the same way.
- Replacing the five radial gradients per redraw with sprites: five calls, not the bottleneck.
- Lowering the 30 fps redraw cap further: already decided in `aa29009`.

## The opening, and the glow's shaders (branch `welcome-opening`, December 2026)

How it was measured: headless Chrome with the graphics card on (`--use-angle=d3d11`), 1920x950, production
builds, a new browser for each run, old and new build in turn, two runs each. The old build is `087f914`.

| Idea                                                                                                                                 | Commit      | Before                                                                                                                             | After                                                                                                                                                 | Verdict | Why                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Load the glow before the first frame and compile the scene's shaders for the surface it draws on (`Precompile`, `ParticleScene.jsx`) | this branch | longest frame of the intro 1,382-1,399 ms; Lighthouse desktop blocking time 1,590-1,610 ms, score 70 (with no opening in the page) | longest frame 416-433 ms; blocking time 640-740 ms, score 72-74, speed index 1.3-1.5 s against 1.2 s (with the opening); phone unchanged (90, 400 ms) | kept    | three.js keeps a separate program per kind of surface. The shaders were compiled for the screen, then again, on the main thread, when the glow arrived. The opening put that stall in the middle of the tunnel, where it was easy to see. |

These two builds also differ by the opening itself, so the figures are for the branch as a whole. In a
single pair of runs of the opening with and without this change, its longest frame was 566-718 ms and then 200 ms.
Both sets were taken while the name animation ran at twice its speed on laptops; it has since gone back to its
normal speed. One run after that: longest frame 200 ms.

"Welcome" then lagged: the scene loads while it shows, and each long task froze the ring and the letters. It
was drawn on a canvas by the main thread. Now each piece is painted once and the browser animates it on its
compositor (`src/opening/welcome.js`), and the scene starts loading only once it is moving. Longest gap
between pictures shown on screen in the first 4.8 s (Chrome trace, `Display::DrawAndSwap`, two runs each):
production build 176-205 ms before, 33-49 ms after; dev server 251-268 ms before, 39-46 ms after. Kept.
