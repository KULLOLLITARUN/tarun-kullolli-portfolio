// Builds public/resume.pdf from the printed résumé (PrintResume.jsx, generated from data.js), so the
// download buttons serve exactly what "Print / Save as PDF" gives, and public/resume.docx (the same
// résumé as a Word file, resumeDocx.mjs). After editing data.js, run `npm run build`, then
// `npm run resume`, and commit both files. Uses your installed Chrome; set CHROME_PATH to use
// another browser.
import { spawn } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { profile } from '../src/data.js'
import { resumeContent } from '../src/resumeContent.js'
import { buildResumeDocx } from './resumeDocx.mjs'

// Chrome's PDF has a Title (the page title) but no Author, and page.pdf() can't set one. Adds it
// with a standard PDF incremental update: a new copy of the document-info object, a one-entry
// cross-reference section and a trailer pointing back to the original. The bytes Chrome wrote stay
// as they are; readers use the newest copy of the object.
function withAuthor(pdf, author) {
  const s = pdf.toString('latin1')
  const info = s.match(/\/Info (\d+) 0 R/)
  const prev = s.match(/startxref\s+(\d+)\s+%%EOF\s*$/)
  const size = s.match(/trailer\s*<<[^>]*\/Size (\d+)/)
  const root = s.match(/trailer\s*<<[^>]*\/Root (\d+ \d+ R)/)
  if (!info || !prev || !size || !root) throw new Error('unexpected PDF layout: Author not added')
  const obj = s.match(new RegExp(`(?:^|\\n)${info[1]} 0 obj\\s*<<([\\s\\S]*?)>>\\s*endobj`))
  if (!obj) throw new Error('document info object not found: Author not added')
  const escaped = author.replace(/[\\()]/g, '\\$&')
  const body = `${obj[1].replace(/\/Author \([^)]*\)/, '')}\n/Author (${escaped})`
  let out = pdf.length
  const object = `\n${info[1]} 0 obj\n<<${body}>>\nendobj\n`
  const objAt = out + 1 // after the leading newline
  out += Buffer.byteLength(object, 'latin1')
  const xref =
    `xref\n${info[1]} 1\n${String(objAt).padStart(10, '0')} 00000 n \n` +
    `trailer\n<</Size ${size[1]}\n/Root ${root[1]}\n/Info ${info[1]} 0 R\n/Prev ${prev[1]}>>\n` +
    `startxref\n${out}\n%%EOF\n`
  return Buffer.concat([pdf, Buffer.from(object + xref, 'latin1')])
}

const PORT = 4189
const URL = `http://localhost:${PORT}/?recruiter`
const OUT = 'public/resume.pdf'
const DOCX = 'public/resume.docx'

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
  const pdf = withAuthor(
    await page.pdf({ preferCSSPageSize: true, printBackground: false, tagged: true }),
    profile.name,
  )
  await browser.close()

  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length
  if (pages !== 1) throw new Error(`the résumé runs to ${pages} pages; it must fit on one`)
  await writeFile(OUT, pdf)
  console.log(`wrote ${OUT} (1 page, ${Math.round(pdf.length / 1024)} KB)`)
  const docx = buildResumeDocx(resumeContent())
  await writeFile(DOCX, docx)
  console.log(`wrote ${DOCX} (${Math.round(docx.length / 1024)} KB)`)
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  stop()
}
