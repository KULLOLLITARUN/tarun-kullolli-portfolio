// public/resume.docx: the résumé as a Word file, for job portals that ask for Word or parse it better
// than PDF. Same content and order as the printed résumé (src/resumeContent.js), laid out the way
// applicant tracking systems read best: one column, real Word headings ("Heading 1") for the
// sections, real bullet lists, the date on the same line as each title (a right tab stop, not a
// table), job title and company on separate lines, and links written out as text. Calibri, A4.
// A .docx is a zip of XML files; this writes them with Node's zlib, no extra package.
import { crc32, deflateRawSync } from 'node:zlib'

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// A4 with 15 mm side and 8 mm top/bottom margins (as the printed résumé); the right tab stop sits on
// the right margin.
const PAGE = { w: 11906, h: 16838, side: 850, top: 454 }
const RIGHT = PAGE.w - 2 * PAGE.side

// ── Word XML pieces ──────────────────────────────────────────────────────────────────────────
const run = (text, { b, i, caps, sz } = {}) => {
  // Word expects these in schema order: b, i, caps, sz.
  const props = `${b ? '<w:b/>' : ''}${i ? '<w:i/>' : ''}${caps ? '<w:caps/>' : ''}${sz ? `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>` : ''}`
  return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`
}
const tab = '<w:r><w:tab/></w:r>'
const para = (runs, pPr = '') => `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${runs}</w:p>`
const heading = (text) => para(run(text), '<w:pStyle w:val="Heading1"/>')
const bullet = (runs) =>
  para(runs, '<w:pStyle w:val="ListBullet"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>')
// Title (bold) and optional detail on the left, the date against the right margin.
const entryHead = (title, detail, date) =>
  para(
    run(title, { b: true }) + (detail ? run(` ${detail}`, { i: true }) : '') + (date ? tab + run(date) : ''),
    `<w:keepNext/><w:tabs><w:tab w:val="right" w:pos="${RIGHT}"/></w:tabs><w:spacing w:before="70"/>`,
  )

function documentXml(r, link) {
  const body = []
  body.push(para(run(r.name, { b: true, caps: true, sz: 40 }), '<w:jc w:val="center"/>'))
  body.push(para(run(r.location ? `${r.role}  |  ${r.location}` : r.role, { sz: 22 }), '<w:jc w:val="center"/>'))
  body.push(
    para(
      r.contact.map((c, i) => (i ? run('  |  ', { sz: 19 }) : '') + link(c.href, c.text, 19)).join(''),
      '<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="4" w:color="000000"/></w:pBdr><w:spacing w:after="60"/><w:jc w:val="center"/>',
    ),
  )

  body.push(heading('Summary'), para(run(r.summary)))

  body.push(heading('Skills'))
  for (const g of r.skills) body.push(bullet(run(`${g.group}: `, { b: true }) + run(g.items)))

  body.push(heading('Experience'))
  for (const j of r.jobs) {
    body.push(entryHead(j.title, '', j.period))
    body.push(para(run(j.org, { i: true }), '<w:keepNext/>'))
    for (const p of j.points) body.push(bullet(run(p)))
  }

  body.push(heading('Projects'))
  for (const p of r.projects) {
    body.push(entryHead(p.title, p.stack, ''))
    if (p.links.length)
      body.push(
        para(
          p.links
            .map(
              (l, i) => (i ? run(' · ', { sz: 18 }) : '') + run(`${l.label}: `, { sz: 18 }) + link(l.href, l.text, 18),
            )
            .join(''),
          '<w:keepNext/>',
        ),
      )
    for (const t of p.points) body.push(bullet(run(t)))
  }

  body.push(heading('Education'))
  for (const e of r.education) {
    body.push(entryHead(e.school, '', e.period))
    body.push(bullet(run(e.detail)))
  }

  if (r.certifications) body.push(heading('Certifications'), para(run(r.certifications)))

  const sect = `<w:sectPr><w:pgSz w:w="${PAGE.w}" w:h="${PAGE.h}"/><w:pgMar w:top="${PAGE.top}" w:right="${PAGE.side}" w:bottom="${PAGE.top}" w:left="${PAGE.side}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `<w:body>${body.join('')}${sect}</w:body></w:document>`
  )
}

const STYLES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault>' +
  '<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="245" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
  '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
  '<w:pPr><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="000000"/></w:pBdr><w:spacing w:before="160" w:after="60"/><w:outlineLvl w:val="0"/></w:pPr>' +
  '<w:rPr><w:b/><w:caps/><w:color w:val="000000"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="10"/></w:pPr></w:style>' +
  '<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="000000"/></w:rPr></w:style>' +
  '</w:styles>'

const NUMBERING =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/>' +
  '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/>' +
  '<w:pPr><w:ind w:left="280" w:hanging="200"/></w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr></w:lvl></w:abstractNum>' +
  '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'

const CONTENT_TYPES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
  '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
  '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>' +
  '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
  '</Types>'

const ROOT_RELS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
  '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
  '</Relationships>'

const core = (title, author, when) =>
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
  `<dc:title>${esc(title)}</dc:title><dc:creator>${esc(author)}</dc:creator>` +
  `<dcterms:created xsi:type="dcterms:W3CDTF">${when}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${when}</dcterms:modified>` +
  '</cp:coreProperties>'

// ── A minimal zip writer (deflate, no extra fields) ──────────────────────────────────────────
function zip(files) {
  const locals = []
  const centrals = []
  let offset = 0
  const DOS_TIME = 0
  const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1 // a fixed date keeps rebuilds identical
  for (const [name, text] of files) {
    const data = Buffer.from(text, 'utf8')
    const packed = deflateRawSync(data)
    const crc = crc32(data)
    const nameBuf = Buffer.from(name, 'utf8')
    const head = Buffer.alloc(30)
    head.writeUInt32LE(0x04034b50, 0)
    head.writeUInt16LE(20, 4)
    head.writeUInt16LE(0x0800, 6) // UTF-8 names
    head.writeUInt16LE(8, 8) // deflate
    head.writeUInt16LE(DOS_TIME, 10)
    head.writeUInt16LE(DOS_DATE, 12)
    head.writeUInt32LE(crc, 14)
    head.writeUInt32LE(packed.length, 18)
    head.writeUInt32LE(data.length, 22)
    head.writeUInt16LE(nameBuf.length, 26)
    head.writeUInt16LE(0, 28)
    locals.push(head, nameBuf, packed)
    const c = Buffer.alloc(46)
    c.writeUInt32LE(0x02014b50, 0)
    c.writeUInt16LE(20, 4)
    c.writeUInt16LE(20, 6)
    c.writeUInt16LE(0x0800, 8)
    c.writeUInt16LE(8, 10)
    c.writeUInt16LE(DOS_TIME, 12)
    c.writeUInt16LE(DOS_DATE, 14)
    c.writeUInt32LE(crc, 16)
    c.writeUInt32LE(packed.length, 20)
    c.writeUInt32LE(data.length, 24)
    c.writeUInt16LE(nameBuf.length, 28)
    c.writeUInt32LE(offset, 42)
    centrals.push(c, nameBuf)
    offset += 30 + nameBuf.length + packed.length
  }
  const cd = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(cd.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cd, end])
}

// The résumé (resumeContent() from src/resumeContent.js) as a .docx file.
export function buildResumeDocx(r, { title, when = new Date().toISOString().replace(/\.\d+Z$/, 'Z') } = {}) {
  const rels = []
  const link = (href, text, sz) => {
    let id = rels.find((x) => x.href === href)?.id
    if (!id) {
      id = `rId${rels.length + 10}`
      rels.push({ id, href })
    }
    return `<w:hyperlink r:id="${id}"><w:r><w:rPr><w:rStyle w:val="Hyperlink"/>${sz ? `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>` : ''}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:hyperlink>`
  }
  const doc = documentXml(r, link)
  const docRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>' +
    rels
      .map(
        (x) =>
          `<Relationship Id="${x.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(x.href)}" TargetMode="External"/>`,
      )
      .join('') +
    '</Relationships>'
  return zip([
    ['[Content_Types].xml', CONTENT_TYPES],
    ['_rels/.rels', ROOT_RELS],
    ['word/document.xml', doc],
    ['word/_rels/document.xml.rels', docRels],
    ['word/styles.xml', STYLES],
    ['word/numbering.xml', NUMBERING],
    ['docProps/core.xml', core(title || `${r.name}, ${r.role}`, r.name, when)],
  ])
}
