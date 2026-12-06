// public/resume.docx (scripts/resumeDocx.mjs): a valid Word file with the same résumé as the PDF.
import { crc32, inflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { buildResumeDocx } from '../scripts/resumeDocx.mjs'
import { resumeContent } from '../src/resumeContent.js'

// Reads a zip through its central directory: { name: text }, checking each file's CRC.
function unzip(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  const count = buf.readUInt16LE(end + 10)
  let at = buf.readUInt32LE(end + 16)
  const files = {}
  for (let k = 0; k < count; k++) {
    const crc = buf.readUInt32LE(at + 16)
    const size = buf.readUInt32LE(at + 20)
    const nameLen = buf.readUInt16LE(at + 28)
    const local = buf.readUInt32LE(at + 42)
    const name = buf.toString('utf8', at + 46, at + 46 + nameLen)
    const dataAt = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
    const data = inflateRawSync(buf.subarray(dataAt, dataAt + size))
    expect(crc32(data), `CRC of ${name}`).toBe(crc)
    files[name] = data.toString('utf8')
    at += 46 + nameLen + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32)
  }
  return files
}

const r = resumeContent()
const files = unzip(buildResumeDocx(r, { when: '2026-01-01T00:00:00Z' }))
const doc = files['word/document.xml']
// Paragraphs as plain text, in order.
const paras = [...doc.matchAll(/<w:p>([\s\S]*?)<\/w:p>/g)].map((m) => ({
  text: [...m[1].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join(''),
  heading: m[1].includes('w:val="Heading1"'),
}))
const textOf = (s) => s.replace(/&amp;/g, '&')

describe('resume.docx', () => {
  it('has every part a Word document needs, with valid checksums', () => {
    for (const f of [
      '[Content_Types].xml',
      '_rels/.rels',
      'word/document.xml',
      'word/_rels/document.xml.rels',
      'word/styles.xml',
      'word/numbering.xml',
      'docProps/core.xml',
    ])
      expect(files[f], f).toBeTruthy()
  })

  it('uses real headings, in the printed résumé’s order', () => {
    expect(paras.filter((p) => p.heading).map((p) => p.text)).toEqual([
      'Summary',
      'Skills',
      'Experience',
      'Projects',
      'Education',
      'Certifications',
    ])
  })

  it('puts each job title and its company on separate lines, newest job first', () => {
    // Looked up after the Experience heading (the role under the name is also "AI Engineer").
    const from = paras.findIndex((p) => p.heading && p.text === 'Experience')
    const at = (t) => paras.findIndex((p, i) => i > from && p.text.startsWith(t))
    for (const j of r.jobs) {
      expect(paras[at(j.title)].text).not.toContain(j.org)
      expect(paras[at(j.title) + 1].text).toBe(j.org)
    }
    expect(at(r.jobs[0].title)).toBeLessThan(at(r.jobs[1].title))
  })

  it('writes every link out as text, each backed by its address', () => {
    const all = textOf(paras.map((p) => p.text).join('\n'))
    const rels = files['word/_rels/document.xml.rels']
    for (const c of r.contact) {
      expect(all).toContain(c.text)
      expect(rels).toContain(`Target="${c.href}"`)
    }
    for (const p of r.projects) for (const l of p.links) expect(all).toContain(`${l.label}: ${l.text}`)
  })

  it('has the name as title and author', () => {
    expect(files['docProps/core.xml']).toContain(`<dc:creator>${r.name}</dc:creator>`)
    expect(files['docProps/core.xml']).toContain(`<dc:title>${r.name}, ${r.role}</dc:title>`)
  })
})
