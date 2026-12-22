// The moving parts of a drawing by their data-part name, and `set`, which writes one attribute of a
// part. Setting an SVG attribute invalidates layout even when the value is the same, so `set` skips
// values that have not changed. Round them first (0.01 of a drawing unit is far below a pixel):
// otherwise a value still creeping toward its target is written every frame.
export function partsOf(svg) {
  const part = Object.fromEntries([...svg.querySelectorAll('[data-part]')].map((el) => [el.dataset.part, el]))
  const written = new WeakMap()
  const set = (el, name, value) => {
    let seen = written.get(el)
    if (!seen) written.set(el, (seen = {}))
    const v = String(value)
    if (seen[name] === v) return
    seen[name] = v
    el.setAttribute(name, v)
  }
  return { part, set }
}

export const r2 = (x) => Math.round(x * 100) / 100
export const r3 = (x) => Math.round(x * 1000) / 1000
