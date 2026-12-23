export const TEXT_W = 10 // width of the name, in its own units

// Points where `draw` painted something, on a grid `step` px apart.
function sampleCanvas(w, h, draw, step, threshold = 140) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  draw(ctx)
  const data = ctx.getImageData(0, 0, w, h).data
  const pts = []
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step) if (data[(y * w + x) * 4 + 3] > threshold) pts.push([x, y])
  return pts
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const setFont = (ctx, font, spacing) => {
  ctx.font = font
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`
}

// The name as points, in two layouts: `a` on one line (the intro), `b` stacked and left-aligned (once
// it has moved aside). `delay` runs 0…1 from left to right, so the name is written as they land.
export function namePoints(words, maxPoints) {
  const size = 220
  const font = `600 ${size}px 'Archivo Wide', system-ui, sans-serif`
  const spacing = size * 0.01
  const ruler = document.createElement('canvas').getContext('2d')
  setFont(ruler, font, spacing)
  const sampled = words.map((word) => {
    const width = Math.ceil(ruler.measureText(word).width)
    const h = Math.ceil(size * 1.3)
    const draw = (ctx) => {
      setFont(ctx, font, spacing)
      ctx.fillStyle = '#fff'
      ctx.textBaseline = 'middle'
      ctx.fillText(word, 10, h / 2)
    }
    return { width, pts: shuffle(sampleCanvas(width + 20, h, draw, 2).map(([x, y]) => [x - 10, y - h / 2])) }
  })
  const total = sampled.reduce((n, w) => n + w.pts.length, 0)
  const ratio = Math.min(1, maxPoints / total)
  sampled.forEach((w) => (w.pts = w.pts.slice(0, Math.round(w.pts.length * ratio))))

  const gap = size * 0.45
  const lineW = sampled.reduce((n, w) => n + w.width, 0) + gap * (sampled.length - 1)
  const lineH = size * 0.98
  const maxW = Math.max(...sampled.map((w) => w.width))
  const scaleA = TEXT_W / lineW
  const scaleB = TEXT_W / maxW

  const count = sampled.reduce((n, w) => n + w.pts.length, 0)
  const a = new Float32Array(count * 3)
  const b = new Float32Array(count * 3)
  const delay = new Float32Array(count)
  let k = 0
  let left = -lineW / 2
  sampled.forEach((w, row) => {
    const y = ((sampled.length - 1) / 2 - row) * lineH
    for (const [px, py] of w.pts) {
      const z = (Math.random() - 0.5) * 0.08
      a.set([(left + px) * scaleA, -py * scaleA, z], k * 3)
      b.set([(-maxW / 2 + px) * scaleB, (y - py) * scaleB, z], k * 3)
      delay[k] = Math.min(1, ((left + px + lineW / 2) / lineW) * 0.85 + Math.random() * 0.15)
      k++
    }
    left += w.width + gap
  })
  return { a, b, delay, count }
}

// Points inside a word of the Contact heading, 0…1 across its width and down its ascent + descent, so
// they map straight onto the element's box. Font settings mirror .contact-title.
export function wordPoints(text) {
  const size = 200
  const font = `600 ${size}px 'Archivo Wide', system-ui, sans-serif`
  const spacing = size * -0.01
  const ruler = document.createElement('canvas').getContext('2d')
  setFont(ruler, font, spacing)
  const m = ruler.measureText(text)
  const ascent = m.fontBoundingBoxAscent || size * 0.95
  const descent = m.fontBoundingBoxDescent || size * 0.25
  const w = Math.max(1, Math.ceil(m.width))
  const h = Math.ceil(ascent + descent)
  const draw = (ctx) => {
    setFont(ctx, font, spacing)
    ctx.fillStyle = '#fff'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(text, 0, ascent)
  }
  return shuffle(sampleCanvas(w + 8, h, draw, 2).map(([x, y]) => [x / w, y / h]))
}
