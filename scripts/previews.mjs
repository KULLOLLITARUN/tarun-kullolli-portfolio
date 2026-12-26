// Makes the link-preview picture of each case study (public/previews/<slug>.jpg, 1200x630), shown when its
// address is shared on LinkedIn, WhatsApp or Slack: its name, its one line and its screenshot, or its steps
// when it has none. Run `npm run previews` after changing those in data.js, and commit the pictures. Uses
// your installed Chrome; set CHROME_PATH to use another browser.
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { esc, previewPath } from '../server/seoPages.js'
import { experiments, profile } from '../src/data.js'

const inline = async (file, type) => `data:${type};base64,${(await readFile(file)).toString('base64')}`
const wide = await inline('src/fonts/archivo-wide-600.woff2', 'font/woff2')
const text = await inline('src/fonts/geist-latin-wght-normal.woff2', 'font/woff2')

const style = `
@font-face { font-family: Wide; font-weight: 600; src: url(${wide}) }
@font-face { font-family: Text; font-weight: 100 900; src: url(${text}) }
* { box-sizing: border-box; margin: 0 }
body { width: 1200px; height: 630px; overflow: hidden; padding: 52px 64px; color: #fff; font: 400 31px/1.35 Text;
  background: radial-gradient(900px 480px at 88% 0, #12284a, transparent 70%),
    radial-gradient(700px 380px at 0 100%, #2b1a05, transparent 70%), #000 }
h1 { font: 600 76px/1 Wide; letter-spacing: -0.01em }
.line { margin-top: 20px; max-width: 1000px; color: #e0f2fe; text-wrap: balance }
.by { position: absolute; top: 60px; right: 64px; font-size: 24px; font-weight: 500; color: #f6b443 }
img { position: absolute; left: 64px; top: 272px; width: 1072px; border: 1px solid #ffffff40; border-radius: 14px;
  box-shadow: 0 0 80px #3a8bff40 }
ol { position: absolute; left: 64px; right: 64px; bottom: 64px; display: flex; gap: 16px; padding: 0; list-style: none }
li { flex: 1; padding: 22px 20px 26px; border: 1px solid #ffffff30; border-radius: 12px;
  background: #ffffff0f; font-size: 27px; font-weight: 500 }
li b { display: block; margin-bottom: 34px; font-size: 22px; font-weight: 500; color: #9d9da6 }
.result { position: absolute; left: 64px; bottom: 262px; font-size: 27px; color: #9d9da6 }`

async function html(p) {
  const shot = p.shots?.[0]
  const picture = shot
    ? `<img src="${await inline(`public${shot.src}`, 'image/webp')}">`
    : `<p class="result">${esc(p.result)}</p>` +
      `<ol>${p.architecture.map((s, i) => `<li><b>${i + 1}</b>${esc(s)}</li>`).join('')}</ol>`
  return (
    `<!doctype html><meta charset="utf-8"><style>${style}</style>` +
    `<h1>${esc(p.title)}</h1><p class="line">${esc(p.card)}</p>` +
    `<p class="by">${esc(profile.name)}, ${esc(profile.role)}</p>${picture}`
  )
}

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
try {
  await mkdir('public/previews', { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  for (const p of experiments) {
    await page.setContent(await html(p))
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `public/${previewPath(p)}`, type: 'jpeg', quality: 86 })
    console.log(`wrote public/${previewPath(p)}`)
  }
} finally {
  await browser.close()
}
