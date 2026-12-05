// Builds public/resume.pdf from the printed résumé (PrintResume.jsx, generated from data.js), so the
// download buttons serve exactly what "Print / Save as PDF" gives. After editing data.js, run
// `npm run build`, then `npm run resume`, and commit the PDF. Uses your installed Chrome; set
// CHROME_PATH to use another browser.
import { spawn } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const PORT = 4189
const URL = `http://localhost:${PORT}/?recruiter`
const OUT = 'public/resume.pdf'

const server = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: 'ignore' },
)
const stop = () => server.kill()
process.on('exit', stop)

async function waitForServer() {
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(URL)).ok) return
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview server did not start (did you run `npm run build`?)')
}

try {
  await waitForServer()
  const browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
  )
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(URL, { waitUntil: 'load' })
  await page.waitForSelector('.recruiter')
  await page.evaluate(() => document.fonts.ready)
  // Same output as the browser's print dialog: print styles, A4 from the stylesheet's @page, no
  // background graphics. Chrome fires beforeprint, which mounts the résumé (App.jsx).
  await page.emulateMedia({ media: 'print' })
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: false, tagged: true })
  await browser.close()

  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length
  if (pages !== 1) throw new Error(`the résumé runs to ${pages} pages; it must fit on one`)
  await writeFile(OUT, pdf)
  console.log(`wrote ${OUT} (1 page, ${Math.round(pdf.length / 1024)} KB)`)
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  stop()
}
