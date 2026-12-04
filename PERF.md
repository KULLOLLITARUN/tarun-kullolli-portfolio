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

| Idea                                                                                                                    | Commit        | Before                                                                                         | After                                                            | Verdict  | Why                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cache `window.scrollY` in one shared `pageScroll.y` (passive scroll listener) instead of reading it in every frame loop | not committed | `scrollY` getter 66-208 ms in the first 2.6 s; layouts 90-98 (187-210 ms); task 1,804-1,884 ms | `scrollY` ~0 ms; layouts 92-95 (196-215 ms); task 1,803-1,903 ms | reverted | The cost moved, it did not go away: `getBoundingClientRect` rose from 7-19 ms to 97-248 ms because it now pays the same forced layout. Layout count, layout time and total task time were unchanged (five interleaved runs), and the long-task sum before 2 s overlapped (798-1,102 vs 925-1,049 ms over six loads). Frames over 25 ms before 1.5 s dropped slightly (mean 5.3 to 4.2), inside noise. |

What the attempt showed: about 92 layouts in 2.6 s is roughly one per frame, so the page is not
flushing layout repeatedly within a frame. The ~200 ms of layout comes from something changing the DOM
or styles on every frame during the intro, and reading `scrollY` was only where that bill was paid.

Where the load time goes (CPU profile of the dev build, first 2.6 s, self time): the starfield's
`useFrame` 195 ms (which is where the `scrollY` reads sit), three's first use of its programs 65 ms,
the mascot's frame loop 48 ms, the main particle scene's `useFrame` 36 ms, `Hero.jsx` `measure`
34 ms, the orb's `readAccent` (`getComputedStyle`) 17 ms. Shader compilation is already done
off-thread with `compileAsync`.

## Still open

- Find what dirties layout on every frame during the intro (the hero's intro animations, or the
  per-frame DOM style writes in the mascot and particle scene). Trace it with a Performance
  recording in a real browser before changing code; headless Chrome cannot show real GPU timings.
- Dashed edge strokes run on all 18 glass sheets (36 dashed strokes a redraw at full detail). Dashing
  is expensive in the rasteriser. Limiting it to the 6 big sheets would change the look, so it is
  the owner's call.
- The orb canvas is `size + tail` tall (420x735) and the whole 315 px tail is cleared and rasterised
  every redraw, though it is only used while the pieces drift away on scroll.
- The header avatar redrew 13-21 times a second in the headless runs with the chat never opened.
  Check that `paused` is meant to stop that.
- The separate full-screen `tour-particles` canvas (2880x1800 at 2x) did about 325 strokes and 190
  fills per redraw. Out of scope for the orb audit; worth its own pass.
- The adaptive resolution counts a 30 Hz display (or battery-saver capped `requestAnimationFrame`)
  as slow, and always has.

## Ideas not worth doing

- Replacing the five radial gradients per redraw with sprites: five calls, not the bottleneck.
- Lowering the 30 fps redraw cap further: already decided in `aa29009`.
