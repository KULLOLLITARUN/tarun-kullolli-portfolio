import { flowNoise } from './flowNoise.js'

// Sizes shared by the shaders and the code that feeds them.
export const MAX_CARDS = 8
export const MAX_PANELS = 8
export const STREAKS = 2 // shooting stars on screen at once
export const TRAIL = 64 // points in each one's trail

export const fragment = /* glsl */ `
uniform vec3 uAccent;
varying vec3 vColor;
varying float vAlpha;
varying float vForce;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float core = smoothstep(0.5, 0.0, d);
  float a = core * core * 0.9 + core * 0.25;
  gl_FragColor = vec4(mix(vColor, uAccent, clamp(vForce * 1.4, 0.0, 1.0)), a * vAlpha);
}
`

// The name's particles, with a scroll-driven journey: the name dissolves into them, they fly into the
// project cards, then on to the timeline, the skill panels and the Contact heading. Scrolling up
// reverses it. journey.js feeds the progress of each leg and where everything is on screen.
export const nameVertex = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform float uSplit;
uniform float uFade;
// After the opening the particles start as its globe (film.js): 1 = yes, its turn, size and colour.
uniform float uGlobe;
uniform float uTurn;
uniform float uGrow;
uniform vec3 uTint;
uniform vec2 uMouse;
uniform float uSize;
uniform float uPixelRatio;
uniform float uCount;
uniform vec4 uRects[${MAX_CARDS}];
uniform float uTravel[${MAX_CARDS}];
uniform float uLate[${MAX_CARDS}]; // 1 for cards below the first row
uniform vec3 uGroupPos;
uniform float uGroupScale;
// Theme colours (theme.js): accent (amber in Night), glass (cyan) and the outline glow.
uniform vec3 uAccent;
uniform vec3 uGlass;
uniform vec3 uIce;
uniform vec2 uView;
uniform float uScanX;
uniform float uScanGold; // 1 = golden sweep, 0 = white sweep
uniform vec4 uSpot; // hover spotlight: xy centre, z radius (name space), w strength
// Timeline station (section 3): progress, line ends (world x0,y0,x1,y1), act dots, dot radius.
uniform float uTl;
uniform vec4 uLine;
uniform vec2 uDots[4];
uniform float uDotCount;
uniform float uDotR;
uniform vec4 uActs[4]; // act glass panels (world centre x,y + size w,h)
// Skills station (section 4): progress, panel rects (world centre x,y + size w,h),
// cumulative share of the total perimeter per panel, and the panel count.
uniform float uSkT;
uniform vec4 uSk[${MAX_PANELS}];
uniform float uSkCum[${MAX_PANELS}];
uniform float uSkCount;
// Contact finale (section 5): progress, the highlighted word's box (world left, top, w, h),
// and the two buttons (world centre x,y + size w,h).
uniform float uCt;
uniform vec4 uWord;
uniform vec4 uBtn[2];
uniform float uBtnCount;
attribute vec2 aWord;
attribute vec3 aTarget;
attribute vec3 aStart;
attribute float aLand;
attribute float aRand;
attribute float aDelay;
attribute float aCardSel;
attribute vec2 aUV;
attribute vec3 aOff;
varying vec3 vColor;
varying float vAlpha;
varying float vForce;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 toLocal(vec3 w) { return (w - uGroupPos) / uGroupScale; }

${flowNoise}
// One leg of the journey (world space): a curve that bows out to one side by a random amount
// (bow = how far, as a share of the screen width), carried by slow swirls mid-flight: wide ones, and
// smaller ones inside them.
vec3 flowPath(vec3 a, vec3 b, float e, float bow, float turb) {
  float side = aOff.x < 0.0 ? -1.0 : 1.0;
  vec3 ctrl = vec3(mix(b.x, side * uView.x * bow, abs(aOff.x)), (a.y + b.y) * 0.5, aOff.z * 1.2 * bow / 0.3);
  float it = 1.0 - e;
  vec3 p = it * it * a + 2.0 * it * e * ctrl + e * e * b;
  vec2 wide;
  vec2 fine;
  flowNoise(p.xy * 0.32, uTime * 0.45, wide);
  flowNoise(p.xy * 0.85 + 17.0, -uTime * 0.7, fine);
  vec2 swirl = vec2(wide.y, -wide.x) * 0.75 + vec2(fine.y, -fine.x) * 0.22;
  p += vec3(swirl * (0.75 + 0.5 * aRand), sin(uTime * 0.5 + aRand * 9.0)) * turb * sin(e * 3.14159);
  return p;
}

// A point on the outline of a rect (world centre x,y + size w,h); u = 0…1 around it.
vec2 rectPoint(vec4 b, float u) {
  float d = u * 2.0 * (b.z + b.w);
  float l = b.x - b.z * 0.5;
  float r = b.x + b.z * 0.5;
  float t = b.y + b.w * 0.5;
  float btm = b.y - b.w * 0.5;
  if (d < b.z) return vec2(l + d, t);
  if (d < b.z + b.w) return vec2(r, t - (d - b.z));
  if (d < 2.0 * b.z + b.w) return vec2(r - (d - b.z - b.w), btm);
  return vec2(l, btm + (d - 2.0 * b.z - b.w));
}

// Where this particle lands on the timeline (h = its position along the line, 0 = start):
// half trace the act's glass card, the rest gather at the act's dot or draw the line.
vec3 timelineTarget(float h) {
  float pick = fract(aRand * 53.3 + aOff.x * 7.7);
  if (pick < 0.65 && uDotCount > 0.5) {
    float di = min(floor(h * uDotCount), uDotCount - 1.0);
    vec2 c = uDots[0];
    vec4 card = uActs[0];
    for (int i = 1; i < 4; i++) {
      if (float(i) == di) {
        c = uDots[i];
        card = uActs[i];
      }
    }
    if (pick < 0.5) return vec3(rectPoint(card, fract(aRand * 23.7 + aOff.z * 4.1)), 0.0);
    float ang = fract(aRand * 37.7) * 6.28318;
    return vec3(c + vec2(cos(ang), sin(ang)) * sqrt(fract(aRand * 17.3)) * uDotR, 0.0);
  }
  vec2 dir = normalize(uLine.zw - uLine.xy + vec2(1e-5));
  vec2 perp = vec2(-dir.y, dir.x);
  return vec3(mix(uLine.xy, uLine.zw, h) + perp * (fract(aRand * 29.1) - 0.5) * uDotR * 0.3, 0.0);
}

// A point on the outline of one skill panel. Panels get particles in proportion to their
// perimeter; bi returns which panel (for the one-after-another order).
vec3 skillTarget(out float bi) {
  float pick = fract(aRand * 61.3 + aOff.x * 2.1);
  vec4 b = uSk[0];
  bi = 0.0;
  float start = 0.0;
  for (int i = 0; i < ${MAX_PANELS}; i++) {
    if (float(i) < uSkCount && pick >= start) {
      bi = float(i);
      b = uSk[i];
    }
    start = uSkCum[i];
  }
  return vec3(rectPoint(b, fract(aRand * 17.9 + aOff.z * 5.3)), 0.0);
}
void main() {
  // Left-to-right sweep: the name is "written" as the particles land.
  float p = clamp((uProgress - aDelay * 0.55) / 0.45, 0.0, 1.0);
  p = p * p * p * (p * (p * 6.0 - 15.0) + 10.0);
  vec3 s = aStart;
  s.xz = rot(mix(uTime * 0.25, uTurn, uGlobe)) * s.xz;
  s.yz = rot(mix(0.4, -0.3, uGlobe)) * s.yz;
  // The globe's far side and its seas are dim.
  float globeLight = mix(1.0, (0.06 + 0.94 * smoothstep(-0.25, 0.9, s.z)) * mix(0.3, 1.0, aLand), uGlobe);
  s *= uGrow;
  vec3 target = mix(position, aTarget, uSplit);
  vec3 pos = mix(s, target, p);
  pos.z += sin(p * 3.14159) * (aRand - 0.5) * 3.0;
  // Mid-split particles lift off the plane, then settle again.
  pos.z += sin(uSplit * 3.14159) * (aRand - 0.5) * 1.6;
  pos.xy += vec2(sin(uTime * 0.9 + aRand * 60.0), cos(uTime * 0.7 + aRand * 45.0)) * mix(mix(0.03, 0.012 * uGrow, uGlobe), 0.005, p);

  // ── Journey: a river of particles flowing from the name to each card ──
  // Only runs once the journey is on (uCount > 0). During the intro every particle skips it, so
  // the forming animation costs just the name's own flight.
  float T = 0.0;
  float late = 0.0;
  float e = 0.0;
  float e2 = 0.0;
  float e3 = 0.0;
  float e4 = 0.0;
  float bi = 0.0;
  float h = fract(aRand * 91.7 + aOff.z * 3.1);
  float cont = step(aOff.y, 0.7);
  float cont3 = step(aOff.y, 0.55) * step(0.5, uSkCount);
  float cont4 = step(aOff.y, 0.5) * step(0.001, uWord.z);
  float kind = step(0.7, fract(aRand * 41.3 + aOff.z * 2.9)) * step(0.5, uBtnCount); // 1 = button
  if (uCount > 0.5) {
    float ci = min(floor(aCardSel * uCount), uCount - 1.0);
    vec4 r = uRects[0];
    for (int i = 0; i < ${MAX_CARDS}; i++) {
      if (float(i) == ci) {
        r = uRects[i];
        T = uTravel[i];
        late = uLate[i];
      }
    }
    // Each particle lags a little behind its card's progress, so the stream stretches like a comet tail.
    float tp = clamp((T - aRand * 0.25) / 0.75, 0.0, 1.0);
    e = tp * tp * (3.0 - 2.0 * tp);
    vec3 nameW = pos * uGroupScale + uGroupPos;
    vec3 cardW = vec3(r.x + (aUV.x - 0.5) * r.z, r.y - (aUV.y - 0.5) * r.w, 0.0);
    // Leg 1, name → card: a wide, lively river.
    vec3 pathW = flowPath(nameW, cardW, e, 0.3, 0.28);

    // Leg 2, card → timeline: ~70% of the particles continue.
    // The line is drawn left to right (particles further along the line leave a little later).
    float t2 = clamp((uTl - h * 0.3 - aRand * 0.1) / 0.55, 0.0, 1.0) * cont;
    e2 = t2 * t2 * (3.0 - 2.0 * t2);
    // Particles resting in a card leave from its bottom edge (not across its face, over the text).
    vec3 from2 = e >= 0.999 ? vec3(cardW.x, r.y - r.w * 0.5, 0.0) : pathW;
    vec3 tlW = timelineTarget(h);
    if (e2 > 0.0) pathW = flowPath(from2, tlW, e2, 0.2, 0.2);

    // Leg 3, timeline → skill panels: ~55% of all particles (a subset of the timeline ones)
    // leave the line and trace the panels' outlines, one panel after another.
    vec3 skW = skillTarget(bi);
    float t3 = clamp((uSkT - bi / max(uSkCount, 1.0) * 0.4 - aRand * 0.1) / 0.4, 0.0, 1.0) * cont3;
    e3 = t3 * t3 * (3.0 - 2.0 * t3);
    vec3 from3 = e2 >= 0.999 ? tlW : pathW;
    if (e3 > 0.0) pathW = flowPath(from3, skW, e3, 0.18, 0.18);

    // Leg 4, skill panels → Contact finale: ~50% of all particles (a subset of the skills ones).
    // 70% form the highlighted word ("intelligent"), 30% trace the two buttons, word first.
    vec3 ctW = vec3(uWord.x + aWord.x * uWord.z, uWord.y - aWord.y * uWord.w, 0.0);
    if (kind > 0.5) {
      vec4 bb = (fract(aRand * 7.1) > 0.5 && uBtnCount > 1.5) ? uBtn[1] : uBtn[0];
      ctW = vec3(rectPoint(bb, fract(aRand * 13.3 + aOff.x * 3.3)), 0.0);
    }
    float t4 = clamp((uCt - kind * 0.2 - aRand * 0.1) / 0.5, 0.0, 1.0) * cont4;
    e4 = t4 * t4 * (3.0 - 2.0 * t4);
    vec3 from4 = e3 >= 0.999 ? skW : pathW;
    if (e4 > 0.0) pathW = flowPath(from4, ctW, e4, 0.18, 0.18);

    pos = toLocal(pathW);
  }
  float dd = e;
  // Mid-flight the river is brighter and a little larger than the stars, so it reads clearly
  // against the white star field (it also turns cyan, see vColor below).
  float flight = uCount > 0.5 ? smoothstep(0.0, 0.15, e) * (1.0 - smoothstep(0.8, 1.0, e)) : 0.0;
  // Later legs get the same in-flight boost as the first river, so they read clearly.
  float flightOn = sin(e2 * 3.14159) * (1.0 - smoothstep(0.94, 1.0, e2)) + sin(e3 * 3.14159) + sin(e4 * 3.14159);
  flight = max(flight, clamp(flightOn, 0.0, 1.0) * smoothstep(0.96, 1.0, T) * step(0.5, uCount));
  // Cards below the first row: their particles stay invisible in transit and only
  // appear near the card, so the card condenses out of sparkles as it scrolls in.
  float lateVis = uCount > 0.5 ? mix(1.0, smoothstep(0.7, 0.92, e), late) : 1.0;
  // Card-outline emphasis fades once a particle moves on to the timeline.
  float cc = e * (1.0 - e2);
  float cp = T;

  // Hover spotlight: these particles show only inside the circle the crisp name is masked out of.
  float spot = (1.0 - smoothstep(uSpot.z * 0.55, uSpot.z, length(target.xy - uSpot.xy))) * uSpot.w * (1.0 - dd);

  // Cursor push only while the particles are still the name. Under the spotlight it is
  // a gentle jitter instead, so the dots keep the letter shapes.
  vec2 d = pos.xy - uMouse;
  float dist = length(d);
  float f = (1.0 - smoothstep(0.0, 1.2, dist)) * (1.0 - dd) * mix(uGrow, 1.0, p);
  pos.xy += (d / max(dist, 0.001)) * f * mix(0.5, 0.08, uSpot.w);
  pos.z += f * mix(0.8, 0.15, uSpot.w);
  pos.xy += vec2(sin(uTime * 3.0 + aRand * 40.0), cos(uTime * 2.6 + aRand * 70.0)) * 0.035 * spot;

  // Light sweep across the name (golden after forming, white after the split).
  // A wide, soft band (~1.5 letters) so it reads as light gliding over the letters.
  float scan = exp(-pow((target.x - uScanX) * 1.0, 2.0)) * p * (1.0 - dd);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float edge = step(min(min(aUV.x, 1.0 - aUV.x), min(aUV.y, 1.0 - aUV.y)), 0.001);
  gl_PointSize = uSize * uPixelRatio * (0.55 + aRand * 0.6 + edge * cc * 0.35) * (1.0 + scan * 0.6) * (1.0 + 0.3 * flight) * mix(0.45 + 0.55 * uGrow, 1.0, p) / -mv.z;
  // The name is white; once the particles leave it they turn mostly the cards' glass colour (cyan in
  // Night) with 40% accent mixed in, so the stream shares the orb's colour; about 1 in 8 is pure accent.
  float journeyT = uCount > 0.5 ? smoothstep(0.0, 0.2, dd) : 0.0;
  vec3 white = mix(uTint, vec3(0.96), mix(1.0, smoothstep(0.0, 0.7, p), uGlobe));
  vec3 col = mix(white, mix(uGlass, uAccent, 0.4), journeyT); // part glass, part accent: one colour story with the orb
  col = mix(col, uAccent, step(0.88, aRand) * smoothstep(0.0, 0.15, dd));
  // Particles forming the finale word turn its accent colour as they settle into it.
  col = mix(col, uAccent, (1.0 - kind) * smoothstep(0.5, 1.0, e4));
  // Card outlines glow icy (a pale glass tint) as they lock into place.
  vColor = mix(col, uIce, edge * cc * 0.85);
  // Particles hand over to the glass card once it has fully formed, reappear while they travel
  // on to the timeline, and hand over again to the timeline's line and dots.
  float atCard = smoothstep(0.96, 1.0, cp) * step(0.5, uCount);
  // Landed particles stay lit on the outline until their card fades in (same timing as the
  // --reveal values set in JS), then cross-fade into it, so the outline never blinks out.
  // When the next leg starts, the particles that move on light up again while the element
  // fades out (JS: 1 - smoothstep(0, 0.05, next leg)), so a station dissolves into its
  // particles, and on the way back up it re-forms from them.
  float f2 = min(0.85, 0.65 + 0.3 * floor(h * uDotCount) / max(uDotCount, 1.0));
  float keep2 = max(1.0 - smoothstep(f2 + 0.05, f2 + 0.15, uTl), cont3 * smoothstep(0.0, 0.05, uSkT));
  float pre2 = cont * smoothstep(0.0, 0.05, uTl);
  float transit2 = max(smoothstep(0.0, 0.04, e2), pre2) * mix(1.0, keep2, smoothstep(0.9, 1.0, e2));
  float f3 = min(0.85, 0.5 + 0.4 * bi / max(uSkCount, 1.0));
  float keep3 = max(1.0 - smoothstep(f3 + 0.05, f3 + 0.15, uSkT), cont4 * smoothstep(0.0, 0.05, uCt));
  float transit3 = smoothstep(0.0, 0.04, e3) * mix(1.0, keep3, smoothstep(0.9, 1.0, e3));
  float f4 = kind > 0.5 ? 0.82 : 0.62;
  float keep4 = 1.0 - smoothstep(f4 + 0.05, f4 + 0.15, uCt);
  float transit4 = smoothstep(0.0, 0.04, e4) * mix(1.0, keep4, smoothstep(0.9, 1.0, e4));
  float onward = mix(mix(transit2, transit3, step(0.0001, e3)), transit4, step(0.0001, e4));
  float handover = mix(1.0, onward, atCard);
  // Gentle per-particle shimmer, so the dotted name feels alive.
  float shimmer = 0.82 + 0.18 * sin(uTime * (1.5 + aRand * 2.0) + aRand * 80.0);
  // Particles that land on a card's face (not its outline) dim to 30% as they arrive, so the text
  // stays calm while the card is still fading in. The glowing outline and the onward legs are unchanged.
  float face = (1.0 - edge) * smoothstep(0.85, 1.0, e) * (1.0 - e2);
  vAlpha = ((0.6 + 0.4 * aRand) * shimmer + scan * 0.6 + edge * cc * 0.3) * max(uFade, spot) * handover * (1.0 + 0.35 * flight) * lateVis * mix(1.0, 0.3, face) * mix(globeLight, 1.0, smoothstep(0.0, 0.35, p));
  vForce = scan * 0.5 * uScanGold;
}
`

// Stars and lights fade out behind text: uCalm holds boxes on screen (centre x,y + half size, in -1…1).
export const MAX_CALM = 6
const calm = /* glsl */ `
uniform float uSky; // 0 = no sky yet (the opening), 1 = all of it
uniform vec4 uCalm[${MAX_CALM}];
uniform float uAspect;
float behindText(vec4 clip) {
  vec2 at = clip.xy / clip.w;
  float shown = 1.0;
  for (int i = 0; i < ${MAX_CALM}; i++) {
    if (uCalm[i].z <= 0.0) continue;
    vec2 d = max(abs(at - uCalm[i].xy) - uCalm[i].zw, 0.0) * vec2(uAspect, 1.0);
    shown = min(shown, smoothstep(0.0, 0.2, length(d)));
  }
  return mix(0.06, 1.0, shown);
}
`

export const starVertex = /* glsl */ `
uniform float uTime;
uniform float uScroll;
uniform float uSize;
uniform float uPixelRatio;
attribute vec3 aColor;
attribute float aRand;
varying vec3 vColor;
varying float vAlpha;
varying float vForce;
${calm}
void main() {
  vec3 pos = position;
  pos.y += sin(uTime * 0.12 + aRand * 20.0) * 0.12;
  pos.y = mod(pos.y + uScroll + 10.0, 20.0) - 10.0;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float big = step(0.985, aRand) * 3.5;
  gl_PointSize = uSize * uPixelRatio * (0.5 + aRand + big) / -mv.z;
  vColor = aColor;
  vAlpha = (0.4 + 0.6 * (0.5 + 0.5 * sin(uTime * (0.6 + aRand * 1.8) + aRand * 90.0))) * (0.5 + 0.5 * aRand) * behindText(gl_Position) * uSky;
  vForce = 0.0;
}
`

export const orbVertex = /* glsl */ `
uniform float uTime;
uniform float uScroll;
uniform float uSize;
uniform float uPixelRatio;
attribute vec3 aColor;
attribute float aRand;
varying vec3 vColor;
varying float vAlpha;
${calm}
void main() {
  vec3 pos = position;
  pos.x += cos(uTime * 0.06 + aRand * 17.0) * 0.2;
  pos.y += sin(uTime * 0.08 + aRand * 30.0) * 0.2;
  pos.y = mod(pos.y + uScroll + 10.0, 20.0) - 10.0;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uPixelRatio * (2.5 + aRand * aRand * 9.0) / -mv.z;
  vColor = aColor;
  vAlpha = (0.55 + 0.45 * sin(uTime * (0.3 + aRand * 0.5) + aRand * 50.0)) * (0.45 + 0.45 * aRand) * behindText(gl_Position) * uSky;
}
`

export const orbFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float glow = exp(-d * d * 18.0);
  float core = smoothstep(0.12, 0.0, d);
  gl_FragColor = vec4(vColor + core * 0.5, (glow * 0.55 + core * 0.6) * vAlpha);
}
`

export const streakVertex = /* glsl */ `
uniform float uSize;
uniform float uPixelRatio;
uniform vec3 uHead[${STREAKS}];
uniform vec3 uDir[${STREAKS}];
uniform float uLife[${STREAKS}];
attribute float aId;
attribute float aT;
varying vec3 vColor;
varying float vAlpha;
varying float vForce;
void main() {
  vec3 head = uHead[0];
  vec3 dir = uDir[0];
  float life = uLife[0];
  for (int i = 1; i < ${STREAKS}; i++) {
    if (float(i) == aId) {
      head = uHead[i];
      dir = uDir[i];
      life = uLife[i];
    }
  }
  vec3 pos = head - dir * aT * 1.8;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float k = 1.0 - aT;
  gl_PointSize = uSize * uPixelRatio * (0.4 + 1.1 * k * k) / -mv.z;
  vColor = mix(vec3(0.75, 0.85, 1.0), vec3(1.0), k);
  vAlpha = k * k * sin(clamp(life, 0.0, 1.0) * 3.14159) * 0.9;
  vForce = 0.0;
}
`
