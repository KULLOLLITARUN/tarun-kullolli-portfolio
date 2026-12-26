// Browser smoke test: serves the production build (run `npm run build` first) and checks the
// parts that unit tests can't: the burger menu, the guided tour, the project walk-throughs and
// that every theme loads without console errors. Uses your installed Chrome; set CHROME_PATH
// to use another browser. Run with `npm run smoke`.
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'
import AxeBuilder from '@axe-core/playwright'

const PORT = 4188
const URL = `http://localhost:${PORT}/`
const THEMES = ['night', 'dawn', 'aurora', 'solar', 'dusk', 'mocha']
let failed = 0
const check = (ok, name) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`)
  if (!ok) failed++
}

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

// A visitor who has already seen the opening this visit: the page starts at the name.
const seenOpening = (ctx) => ctx.addInitScript(() => sessionStorage.setItem('tk-opening', '1'))

async function open(browser, viewport, theme = 'night') {
  const ctx = await browser.newContext({ viewport })
  await seenOpening(ctx)
  await ctx.addInitScript((t) => localStorage.setItem('tk-theme', t), theme)
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(URL, { waitUntil: 'load' })
  await page.waitForSelector('.nav')
  return { ctx, page, errors }
}

try {
  await waitForServer()
  // Both résumé downloads are served (npm run resume makes them): checked by what the file starts with,
  // since the content type comes from the server (vercel.json sets the Word one on the live site).
  for (const [file, magic] of [
    ['resume.pdf', '%PDF'],
    ['resume.docx', 'PK'],
  ]) {
    const res = await fetch(URL + file)
    const head = res.ok ? Buffer.from(await res.arrayBuffer()).toString('latin1', 0, magic.length) : ''
    check(head === magic, `${file} is served (${res.status})`)
  }
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader'], // software WebGL on machines without a GPU (CI)
  })

  // Desktop: section links in the bar, no burger.
  {
    const { ctx, page, errors } = await open(browser, { width: 1280, height: 800 })
    check(await page.locator('.nav-links').isVisible(), 'desktop: section links visible')
    check((await page.locator('.mascot, .tl-tick').count()) === 0, 'desktop: Kairo is the orb, no clock')
    check(!(await page.locator('.nav-burger').isVisible()), 'desktop: burger hidden')
    await page.waitForTimeout(1500)
    await page.evaluate(() => window.dispatchEvent(new Event('start-tour')))
    await page.waitForSelector('.mascot.is-touring .mascot-svg')
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.mascot.is-touring')).opacity === '1')
    check(
      (await page.locator('.kairo-orb-hero.is-visible').count()) === 0,
      'desktop: the orb turns into the small clock for the tour',
    )
    check(
      (await page.locator('.mascot-bubble').textContent()).startsWith("I'm Kairo"),
      'desktop: the clock says the line of each stop in its bubble',
    )
    await page.click('.tour-actions button:has-text("Next")')
    await page.waitForFunction(() => !document.querySelector('.mascot-bubble')?.textContent.startsWith("I'm Kairo"))
    await page.waitForTimeout(1200)
    const clear = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect()
      const [k, b, bar] = [box('.mascot.is-touring'), box('.mascot-bubble'), box('.tour')]
      return k.bottom <= bar.top && b.bottom <= bar.top && b.left >= 0 && b.right <= innerWidth
    })
    check(clear, 'desktop: the clock and its bubble stay above the tour bar, on the screen')
    // With room beside the bar, they stand next to it, touching neither the bar nor the rocket.
    await page.setViewportSize({ width: 1520, height: 720 })
    const apart = () =>
      page.evaluate(() => {
        const box = (s) => document.querySelector(s)?.getBoundingClientRect()
        const hits = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
        const kairo = [box('.mascot.is-touring'), box('.mascot-bubble')]
        const others = [box('.tour'), box('.rocket-top.is-on')].filter(Boolean)
        return kairo.every((k) => others.every((o) => !hits(k, o)))
      })
    await page.waitForTimeout(1200)
    check(
      (await page.locator('.mascot.is-beside').count()) === 1 && (await apart()),
      'desktop, wide: the clock and its bubble stand beside the tour bar',
    )
    while (await page.locator('.tour-actions button:has-text("Next")').count())
      await page.click('.tour-actions button:has-text("Next")')
    await page.waitForTimeout(2500)
    check(await apart(), 'desktop, wide: at the last stop the clock leaves the rocket free')
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.keyboard.press('Escape')
    await page.waitForSelector('.kairo-orb-hero.is-visible')
    check((await page.locator('.mascot').count()) === 0, 'desktop: after the tour Kairo is the orb again')
    check(errors.length === 0, `desktop: no console errors ${errors[0] ?? ''}`)
    await ctx.close()
  }

  // The opening: once per visit, on laptops and tablets, and any key, click or turn of the wheel skips it.
  {
    const visit = async (path = '', options = {}) => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options })
      const page = await ctx.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      await page.goto(URL + path, { waitUntil: 'load' })
      await page.waitForSelector('.nav')
      return { ctx, page, errors }
    }
    const film = (page) => page.locator('.opening').count()
    const nav = (page, opacity) =>
      page.waitForFunction((o) => getComputedStyle(document.querySelector('.nav')).opacity === o, opacity)
    // The page is there: the crisp name, the menu, the chat, and no film left over.
    const arrived = async (page) => {
      await page.waitForSelector('.hero-name.is-resolved', { timeout: 25000 })
      await page.waitForSelector('.opening', { state: 'detached' })
      await nav(page, '1')
      await page.locator('.chat').waitFor({ state: 'visible' })
    }
    const whole = async () => {
      const { ctx, page, errors } = await visit()
      await nav(page, '0')
      check((await film(page)) === 1, 'opening: plays on the first visit, with the menu out of sight')
      await arrived(page)
      check(errors.length === 0, `opening: ends on the page, no console errors ${errors[0] ?? ''}`)
      await page.reload({ waitUntil: 'load' })
      await page.waitForSelector('.nav')
      check((await film(page)) === 0, 'opening: a refresh does not play it again')
      await ctx.close()
    }
    const skipped = async (name, act) => {
      const { ctx, page, errors } = await visit()
      await nav(page, '0')
      await act(page)
      await page.waitForSelector('.hero-name.is-resolved', { timeout: 3000 })
      await arrived(page)
      check(errors.length === 0, `opening: ${name} skips to the page ${errors[0] ?? ''}`)
      await ctx.close()
    }
    const none = async (name, path, options) => {
      const { ctx, page } = await visit(path, options)
      check((await film(page)) === 0, `opening: not ${name}`)
      await ctx.close()
    }
    // Held upright, a tablet shows the top of the next section under the hero.
    const upright = async () => {
      const options = { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }
      const { ctx, page, errors } = await visit('', options)
      const next = (o) =>
        page.waitForFunction((o) => getComputedStyle(document.querySelector('#experiments')).opacity === o, o)
      await nav(page, '0')
      await next('0')
      check((await film(page)) === 1, 'opening: plays on an upright tablet, with the next section out of sight')
      await page.touchscreen.tap(400, 400)
      await page.waitForSelector('.hero-name.is-resolved', { timeout: 3000 })
      await arrived(page)
      await next('1')
      check(errors.length === 0, `opening: a tap skips to the page on a tablet ${errors[0] ?? ''}`)
      await ctx.close()
    }
    await whole()
    await upright()
    await skipped('a key', (page) => page.keyboard.press('Tab'))
    await skipped('a click', (page) => page.mouse.click(400, 400))
    await skipped('scrolling', (page) => page.mouse.wheel(0, 200))
    await Promise.all([
      none('on phones', '', { viewport: { width: 393, height: 852 } }),
      none('with reduced motion', '', { reducedMotion: 'reduce' }),
      none('in recruiter mode', '?recruiter'),
      none('on a link to a section', '#contact'),
    ])
  }

  // Phone: burger menu and the tour.
  {
    const { ctx, page, errors } = await open(browser, { width: 393, height: 852 })
    await page.click('.nav-burger')
    check((await page.locator('.nav-sheet nav a').count()) === 4, 'phone: menu lists the four sections')
    await page.keyboard.press('Escape')
    check((await page.locator('.nav-sheet').count()) === 0, 'phone: Escape closes the menu')
    await page.click('.nav-burger')
    await page.click('.sheet-tour')
    await page.waitForSelector('.tour')
    await page.waitForSelector('.mascot.is-touring')
    check((await page.locator('.nav-sheet').count()) === 0, 'phone: tour starts and closes the menu')
    check((await page.locator('.kairo-orb-hero, .tour canvas').count()) === 0, 'phone: Kairo is the clock, no orb')
    // On phones Kairo stands in the tour bar and says its line there; the bubble stays hidden.
    await page.waitForSelector('.tour-line:not(.tour-sizer)')
    check(
      ((await page.textContent('.tour-line:not(.tour-sizer)'))?.length ?? 0) > 10,
      'phone: Kairo speaks in the tour bar',
    )
    check(!(await page.locator('.mascot-bubble').isVisible()), 'phone: no speech bubble over the page during the tour')
    const live = await page.evaluate(
      () =>
        [...document.querySelectorAll('[aria-live]:not([aria-live="off"]), [role="status"]')].filter((e) =>
          e.textContent.trim(),
        ).length,
    )
    check(live === 1, `phone: the tour has one live region (${live})`)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('.tour') && !document.querySelector('.mascot.is-touring'))
    check(true, 'phone: Escape ends the tour and Kairo returns')
    check(errors.length === 0, `phone: no console errors ${errors[0] ?? ''}`)
    await ctx.close()
  }

  // The end of the tour: Kairo waves and leaves by himself, and the page stays where it is. Side by side,
  // because each one waits for his 8 seconds.
  {
    const lastStop = async (viewport, theme, options) => {
      const ctx = await browser.newContext({ viewport, ...options })
      await seenOpening(ctx)
      await ctx.addInitScript((t) => localStorage.setItem('tk-theme', t), theme)
      const page = await ctx.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      await page.goto(URL, { waitUntil: 'load' })
      await page.waitForSelector('.mascot-key', { state: 'attached', timeout: 30000 })
      await page.evaluate(() => {
        window.waves = 0
        window.addEventListener('kairo-wave', () => window.waves++)
        window.dispatchEvent(new Event('start-tour'))
      })
      const next = page.locator('.tour-actions button:has-text("Next")')
      await next.waitFor()
      return { ctx, page, errors, next }
    }
    const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY))
    const ended = (page) => page.waitForSelector('.tour', { state: 'detached', timeout: 20000 })
    const waves = (page) => page.evaluate(() => window.waves)

    const mouse = async () => {
      const { ctx, page, errors, next } = await lastStop({ width: 1280, height: 800 }, 'night')
      while (await next.count()) await next.click()
      await page.hover('.tour-text')
      await page.waitForTimeout(11000)
      check(
        (await page.locator('.tour').count()) === 1 && !(await waves(page)),
        'goodbye: waits while the mouse is on the bar',
      )
      const y = await scrollY(page)
      await page.mouse.move(400, 100)
      await ended(page)
      await page.waitForSelector('.mascot', { state: 'detached' })
      check((await waves(page)) === 1, 'goodbye, desktop: Kairo waves, the tour ends and the clock is gone')
      const now = await scrollY(page)
      check(y > 1000 && now === y, `goodbye, desktop: the page stays on Contact (${y} -> ${now})`)
      check(errors.length === 0, `goodbye, desktop: no console errors ${errors[0] ?? ''}`)
      await ctx.close()
    }
    const phone = async () => {
      const { ctx, page, errors, next } = await lastStop({ width: 393, height: 852 }, 'day', {
        hasTouch: true,
        isMobile: true,
      })
      while (await next.count()) await next.tap()
      await page.waitForFunction(() => window.waves === 1, null, { timeout: 20000 })
      const y = await scrollY(page)
      await ended(page)
      await page.waitForSelector('.mascot:not(.is-touring)')
      const now = await scrollY(page)
      check(y > 1000 && now === y, `goodbye, phone: the clock goes home, the page stays on Contact (${y} -> ${now})`)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForFunction(() => !document.documentElement.style.getPropertyValue('--tour-room'))
      check(errors.length === 0, `goodbye, phone: no console errors ${errors[0] ?? ''}`)
      await ctx.close()
    }
    const keyboard = async () => {
      const { ctx, page, next } = await lastStop({ width: 1280, height: 800 }, 'night', { reducedMotion: 'reduce' })
      await next.focus()
      while (await next.count()) await page.keyboard.press('Enter')
      await page.waitForTimeout(9500)
      check(
        await page.evaluate(() => !!document.activeElement.closest('.tour')),
        'goodbye: waits while the keyboard is on the bar',
      )
      await page.evaluate(() => document.activeElement.blur())
      await ended(page)
      check(
        !(await waves(page)) && (await page.locator('.mascot').count()) === 0,
        'goodbye, reduced motion: the tour ends without a wave or a flight',
      )
      await ctx.close()
    }
    await Promise.all([mouse(), phone(), keyboard()])
  }

  // "Ask Kairo about this" on a case study, when the live model only says that it is opening it: Kairo
  // answers the question, and the links under the answer stay in view when the window gets shorter.
  {
    const { ctx, page, errors } = await open(browser, { width: 1440, height: 800 })
    await page.route('**/api/chat', (r) =>
      r.request().method() === 'POST'
        ? r.fulfill({ contentType: 'text/plain', body: '[do:open archiva] Opening Archiva case study.' })
        : r.fulfill({ json: { logging: false } }),
    )
    await page.waitForSelector('.chat.is-visible', { timeout: 30000 })
    await page.evaluate(() => document.querySelector('.holo-open').click())
    await page.click('.pd button:has-text("Ask Kairo about this")')
    await page.waitForSelector('.msg-bot:last-child .msg-actions', { timeout: 20000 })
    const said = await page.locator('.msg-bot:last-child .msg-text p').first().textContent()
    check(!said.startsWith('Opening') && said.length > 40, `ask about this: Kairo answers the question ("${said}")`)
    const cut = () =>
      page.evaluate(() => {
        const bottom = (s) => document.querySelector(s).getBoundingClientRect().bottom
        return Math.round(bottom('.msg-bot:last-child .msg-actions') - bottom('.chat-log'))
      })
    const before = await cut()
    await page.setViewportSize({ width: 1440, height: 720 })
    await page.waitForTimeout(400)
    const after = await cut()
    check(before <= 0 && after <= 0, `ask about this: the links are not cut off (${before}, ${after}px)`)
    // The "/" menu took the place of the suggestion buttons.
    check((await page.locator('.chat-chips').count()) === 0, 'chat menu: no suggestion buttons after the first answer')
    const rows = () => page.locator('.chat-menu li').allTextContents()
    await page.click('.chat-slash')
    check((await rows()).length === 6, 'chat menu: the / button opens three questions and three actions')
    await page.keyboard.press('Escape')
    check((await page.locator('.chat-menu').count()) === 0, 'chat menu: Escape closes it')
    await page.keyboard.type('/res')
    const left = await rows()
    check(left.length === 1 && left[0].startsWith('Download resume'), 'chat menu: /res leaves only the resume')
    const download = page.waitForEvent('download')
    await page.keyboard.press('Enter')
    check((await download).suggestedFilename().endsWith('.pdf'), 'chat menu: Enter downloads the resume')
    check((await page.inputValue('#chat-input')) === '', 'chat menu: the box is empty again')
    await page.keyboard.type('/')
    const menuAxe = await new AxeBuilder({ page }).include('.chat').analyze()
    const bad = menuAxe.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id)
    check(bad.length === 0, `chat menu: accessible while open ${bad}`)
    await page.mouse.click(300, 500)
    check((await page.locator('.chat-menu').count()) === 0, 'chat menu: a click elsewhere closes it')
    await page.click('.chat-slash')
    await page.keyboard.press('ArrowDown')
    const second = await page.locator('.chat-menu [aria-selected="true"]').textContent()
    await page.keyboard.press('Enter')
    await page.waitForFunction((q) => [...document.querySelectorAll('.msg-user')].at(-1)?.textContent === q, second)
    check(true, `chat menu: arrow keys and Enter ask a question ("${second}")`)
    check(errors.length === 0, `ask about this: no console errors ${errors[0] ?? ''}`)
    await ctx.close()
  }

  // The 3D scenes are decoration: when their files can't be loaded, the page and a case study still show.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    await seenOpening(ctx)
    await ctx.route(/(ParticleScene|ShotStage)-.*\.js/, (r) => r.abort())
    const page = await ctx.newPage()
    await page.goto(URL, { waitUntil: 'load' })
    const named = await page.waitForSelector('.hero-name.is-resolved', { timeout: 8000 }).catch(() => null)
    check(!!named && (await page.locator('.nav').isVisible()), 'without the 3D sky: the page and the name still show')
    await page.goto(`${URL}work/archiva`, { waitUntil: 'load' })
    await page.waitForTimeout(1500)
    check(await page.locator('.pd-shot img').isVisible(), 'without the 3D screenshot: the plain picture shows')
    await ctx.close()
  }

  // Project walk-throughs.
  for (const slug of ['archiva', 'pbiscan', 'markpull']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(`${URL}#project/${slug}`, { waitUntil: 'load' })
    await page.waitForSelector('.pd-demo', { timeout: 15000 })
    await page.click('.demo-controls .chip:nth-child(2)') // pause
    const at = async () => (await page.textContent('.demo-count')).trim()
    // Step back to the start, then forward once: the counter must go from 1 to 2.
    for (let i = 0; i < 12 && !(await at()).startsWith('Step 1 '); i++)
      await page.click('.demo-controls .chip:nth-child(1)')
    check((await at()).startsWith('Step 1 '), `${slug}: walk-through renders (step 1)`)
    await page.click('.demo-controls .chip:nth-child(3)')
    check((await at()).startsWith('Step 2 '), `${slug}: Next moves to step 2`)
    check(errors.length === 0, `${slug}: no errors ${errors[0] ?? ''}`)
    await ctx.close()
  }

  // The skills star chart: a line per skill and project, and picking a project lights only its own.
  {
    const { ctx, page, errors } = await open(browser, { width: 1280, height: 800 })
    await page.locator('.sky-project', { hasText: 'Markpull' }).scrollIntoViewIfNeeded()
    await page.locator('.sky-project', { hasText: 'Markpull' }).press('Enter')
    const lit = await page.locator('.sky-skill.is-lit').count()
    const note = await page.textContent('.sky-note')
    check(
      lit > 0 && note.includes(`uses ${lit} `),
      `skills: picking a project lights the skills it uses (${note.trim()})`,
    )
    check((await page.locator('.sky-lines path.is-lit').count()) === lit, 'skills: one lit line per skill')
    await page.locator('.sky-note a').click()
    await page.waitForSelector('#project-detail')
    check(page.url().endsWith('/work/markpull'), 'skills: its link opens the case study')
    check(errors.length === 0, `skills: no errors ${errors[0] ?? ''}`)
    await ctx.close()
  }

  // Scrolling during the intro: the cards wait for their particles, then form. The tall window is a
  // zoomed-out browser, where the cards are on screen early.
  {
    const { ctx, page, errors } = await open(browser, { width: 2000, height: 1300 })
    const shown = () => page.evaluate(() => +getComputedStyle(document.querySelector('.holo-card')).opacity)
    await page.waitForSelector('.can-assemble', { state: 'attached' })
    await page.waitForTimeout(1000)
    const before = await shown()
    await page.mouse.move(1000, 700)
    await page.mouse.wheel(0, 200)
    await page.waitForTimeout(300)
    const during = await shown()
    await page.mouse.wheel(0, 1000)
    const formed = await page
      .waitForFunction(() => +getComputedStyle(document.querySelector('.holo-card')).opacity > 0.99, null, {
        timeout: 8000,
      })
      .then(() => true)
      .catch(() => false)
    check(before === 0 && during < 0.1, `early scroll: the cards wait (${before}, ${during})`)
    check(formed, 'early scroll: then they form')
    check(errors.length === 0, `early scroll: no errors ${errors[0] ?? ''}`)
    await ctx.close()
  }

  // A card grows into its case study (src/morph.js) and closing it goes back to the same place.
  {
    const { ctx, page, errors } = await open(browser, { width: 1280, height: 800 })
    await page.evaluate(() => {
      const start = document.startViewTransition?.bind(document)
      window.morphs = start ? 0 : 'unsupported'
      if (start) document.startViewTransition = (update) => (window.morphs++, start(update))
      window.scrollTo(0, document.getElementById('experiments').getBoundingClientRect().top + window.scrollY - 60)
    })
    await page.waitForTimeout(500)
    const place = () => page.evaluate(() => Math.round(window.scrollY))
    const before = await place()
    // Cards float and tilt, so use the mouse itself: click() would wait for the card to be perfectly still.
    const box = await page.locator('.holo-open').first().boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(500)
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForSelector('#project-detail')
    await page.waitForFunction(() => !document.documentElement.classList.contains('is-morphing'))
    await page.click('.pd-close')
    await page.waitForSelector('#project-detail', { state: 'detached' })
    await page.waitForFunction(() => !document.documentElement.classList.contains('is-morphing'))
    const [after, morphs] = [await place(), await page.evaluate(() => window.morphs)]
    check(morphs === 2, `case study: grows out of its card and back into it (${morphs})`)
    check(Math.abs(after - before) <= 1, `case study: closing returns to the same place (${before}, ${after})`)
    check(
      await page.evaluate(() => document.activeElement?.classList.contains('holo-open')),
      'case study: closing puts focus back on its card',
    )
    check(errors.length === 0, `case study: no console errors ${errors[0] ?? ''}`)
    await ctx.close()
  }

  // What a search engine finds on a case study's own address: a page about the project, and links to the others.
  {
    const { ctx, page } = await open(browser, { width: 1280, height: 900 })
    const titles = () => page.locator('h1').allTextContents()
    check((await titles()).join().startsWith('Tarun Kullolli'), 'search: the home page is titled with the name')
    const links = await page.locator('.holo-open').evaluateAll((all) => all.map((a) => a.getAttribute('href')))
    check(
      links.length > 1 && links.every((l) => l.startsWith('/work/')),
      `search: the cards link to the case studies (${links.length})`,
    )
    // By position: the cards float, so they never hold still for click().
    await page.evaluate(() =>
      document.querySelector('.holo-open').scrollIntoView({ block: 'center', behavior: 'instant' }),
    )
    await page.waitForTimeout(300)
    const box = await page.locator('.holo-open').first().boundingBox()
    const opened = ctx.waitForEvent('page')
    await page.keyboard.down('ControlOrMeta')
    await page.mouse.click(box.x + 20, box.y + box.height / 2)
    await page.keyboard.up('ControlOrMeta')
    const tab = await opened
    await tab.waitForSelector('#project-detail')
    check((await page.locator('#project-detail').count()) === 0, 'search: Ctrl+click opens a case study in a new tab')
    check(
      (await tab.locator('h1').allTextContents()).join() === (await tab.locator('#pd-title').textContent()),
      'search: a case study is titled with its project, and nothing else is',
    )
    await tab.click('.pd-close')
    await tab.waitForSelector('#project-detail', { state: 'detached' })
    check(
      (await tab.locator('h1').textContent()).startsWith('Tarun Kullolli'),
      'search: closing it brings the name back',
    )
    await ctx.close()
  }

  // Phone: a tap on a screenshot opens it full screen, and Back closes only the screenshot.
  {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(`${URL}#project/archiva`, { waitUntil: 'load' })
    await page.tap('.pd-zoom')
    await page.waitForSelector('.pswp--open img')
    check(true, 'phone: a tap opens the screenshot full screen')
    await page.goBack()
    await page.waitForSelector('.pswp', { state: 'detached' })
    check(
      (await page.locator('#project-detail').count()) === 1,
      'phone: Back closes the screenshot, not the case study',
    )
    check(errors.length === 0, `phone screenshot: no errors ${errors[0] ?? ''}`)
    await ctx.close()
  }

  // A phone: the answer's links and next questions are in view, and the rocket stands on nothing.
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const page = await ctx.newPage()
    await page.route('**/api/chat', (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ json: { logging: true } })
        : route.fulfill({ status: 429, json: { error: 'busy', retryAfter: 120 } }),
    )
    await page.goto(URL, { waitUntil: 'load' })
    await page.waitForSelector('.chat.is-visible', { timeout: 30000 })
    const size = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#chat-input')).fontSize))
    check(size >= 16, `phone chat: the box does not make iPhones zoom in (${size}px)`)
    const fits = await page.evaluate(() => {
      const icon = document.querySelector('.reactor').getBoundingClientRect()
      const head = document.querySelector('.chat-head').getBoundingClientRect()
      return icon.width > 0 && icon.top >= head.top && icon.bottom <= head.bottom
    })
    check(fits, 'phone chat: the arc reactor fits in the header')
    await page.fill('#chat-input', 'Tell me about Archiva')
    await page.press('#chat-input', 'Enter')
    check((await page.locator('.mascot-bubble').count()) === 0, 'phone chat: his bubble goes when a question is sent')
    await page.waitForSelector('.msg-next', { timeout: 20000 })
    await page.waitForTimeout(400)
    const below = await page.evaluate(() => {
      const end = document.querySelector('.chat-log').getBoundingClientRect().bottom
      return ['.msg-from', '.msg-actions', '.msg-next'].map((s) =>
        Math.round(document.querySelector(s).getBoundingClientRect().bottom - end),
      )
    })
    check(Math.max(...below) <= 2, `phone chat: source, links and next questions are in view (${below})`)
    check(!(await page.locator('.chat-note').isVisible()), 'phone chat: the note makes room after the first question')
    // Down through Contact on a small phone: wherever the rocket shows, it covers no link or button.
    await page.setViewportSize({ width: 360, height: 640 })
    await page.evaluate(() => document.querySelector('#contact').scrollIntoView({ behavior: 'instant' }))
    const covered = []
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(450)
      const hit = await page.evaluate(() => {
        const b = document.querySelector('.rocket-top.is-on')?.getBoundingClientRect()
        const over = (r) => b && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top
        return [...document.querySelectorAll('#contact a, #contact button')]
          .filter((e) => over(e.getBoundingClientRect()))
          .map((e) => e.textContent)
      })
      covered.push(...hit)
      await page.evaluate(() => window.scrollBy({ top: 80, behavior: 'instant' }))
    }
    check(covered.length === 0, `phone: the rocket covers no contact link ${covered}`)
    await page.evaluate(() => window.scrollTo({ top: 1e6, behavior: 'instant' }))
    await page.waitForSelector('.rocket-top.is-on', { timeout: 5000 })
    check(true, 'phone: the rocket is there at the very bottom')
    await ctx.close()
  }

  // Chat fallback: Groq is mocked as out of quota (never the real API), so Kairo answers from the offline script.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    await page.route('**/api/chat', (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ status: 200, contentType: 'application/json', body: '{"logging":false}' })
        : route.fulfill({ status: 429, contentType: 'application/json', body: '{"error":"busy","retryAfter":120}' }),
    )
    await page.goto(URL, { waitUntil: 'load' })
    await page.waitForSelector('.chat.is-visible', { timeout: 30000 })
    await page.fill('#chat-input', 'Tell me about Archiva')
    await page.press('#chat-input', 'Enter')
    await page.waitForSelector('.msg-from button:has-text("Archiva")', { timeout: 20000 })
    check(
      (await page.locator('.msg-actions a:has-text("View code")').count()) === 1,
      'chat: the link to the code is there',
    )
    check((await page.locator('.msg-next button').count()) === 2, 'chat: two questions to go on with')
    await page.click('.msg-from button')
    await page.waitForSelector('#project-detail', { timeout: 8000 })
    check(
      (await page.evaluate(() => location.pathname)) === '/work/archiva',
      'chat: the source under an answer opens the case study',
    )
    await page.keyboard.press('Escape')
    await page.waitForSelector('#project-detail', { state: 'detached' })
    check((await page.locator('.msg-note').count()) === 1, 'chat: says once that the answer is offline')
    // The header's words and its arc reactor follow what Kairo is doing.
    const status = () =>
      page.evaluate(() => [
        document.querySelector('.chat-status').textContent,
        document.querySelector('.reactor').classList[1],
      ])
    check((await status()).join() === 'Offline mode,is-offline', 'chat header: offline')
    await page.fill('#chat-input', 'Hi')
    check((await status()).join() === 'Listening,is-listening', 'chat header: listening while the visitor types')
    await page.fill('#chat-input', '')
    // A long answer is read from its first line, not its last.
    await page.fill('#chat-input', 'What are his skills?')
    await page.press('#chat-input', 'Enter')
    await page.waitForFunction(() =>
      /PostgreSQL, MySQL/.test(document.querySelector('.chat-log').lastElementChild.textContent),
    )
    await page.waitForTimeout(300)
    const off = await page.evaluate(() => {
      const el = document.querySelector('.chat-log')
      return Math.round(el.lastElementChild.getBoundingClientRect().top - el.getBoundingClientRect().top)
    })
    check(off >= 0 && off <= 60, `chat: a long answer starts at its first line (${off}px down)`)
    await page.fill('#chat-input', 'Start the tour')
    await page.press('#chat-input', 'Enter')
    await page.waitForSelector('.tour', { timeout: 8000 })
    check(true, 'chat: asking Kairo to start the tour starts it')
    await page.keyboard.press('Escape')
    await page.waitForSelector('.tour', { state: 'detached' })
    // A question about the tour (not a request) is answered, with the tour offered as a button.
    await page.fill('#chat-input', 'Is there a tour?')
    await page.press('#chat-input', 'Enter')
    await page.click('.msg-actions button:has-text("Start the tour")')
    await page.waitForSelector('.tour', { timeout: 8000 })
    check(true, 'chat: the "Start the tour" button starts the tour')
    await page.keyboard.press('Escape')
    await page.waitForSelector('.tour', { state: 'detached' })
    // Asked to open a case study, Kairo opens it (Groq mocked busy: the offline engine recognises it).
    await page.fill('#chat-input', 'Open Archiva')
    await page.press('#chat-input', 'Enter')
    await page.waitForSelector('#project-detail', { timeout: 8000 })
    check(
      (await page.evaluate(() => location.pathname)) === '/work/archiva',
      'chat: "Open Archiva" opens the Archiva case study',
    )
    await ctx.close()
  }

  // Every theme loads, and has no serious or critical accessibility violations (axe), which
  // includes colour contrast.
  for (const theme of THEMES) {
    const { ctx, page, errors } = await open(browser, { width: 1280, height: 800 }, theme)
    await page.waitForTimeout(800)
    check(
      (await page.evaluate(() => document.documentElement.dataset.theme)) === theme && errors.length === 0,
      `theme ${theme} loads cleanly ${errors[0] ?? ''}`,
    )
    const { violations } = await new AxeBuilder({ page }).analyze()
    const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    check(
      bad.length === 0,
      `theme ${theme}: no serious accessibility violations ${bad.map((v) => `${v.id} (${v.nodes.length})`).join(', ')}`,
    )
    await ctx.close()
  }

  // Accessibility of the other states: the command menu, an open case study, recruiter mode and
  // the phone-only Day theme.
  const scan = async (page, name) => {
    // The hero's lines fade in from opacity 0 after the page loads; scanned mid-fade their text
    // is nearly invisible and axe reports a contrast failure that isn't real.
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('.hero-links.reveal')].every((e) => Number(getComputedStyle(e).opacity) >= 0.99),
      null,
      { timeout: 10000 },
    )
    const { violations } = await new AxeBuilder({ page }).analyze()
    const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    check(
      bad.length === 0,
      `${name}: no serious accessibility violations ${bad.map((v) => `${v.id} (${v.nodes.length})`).join(', ')}`,
    )
  }
  {
    const { ctx, page } = await open(browser, { width: 1280, height: 800 })
    await page.keyboard.press('Control+k')
    await page.waitForSelector('.palette')
    await scan(page, 'command menu')
    await ctx.close()
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    await page.goto(`${URL}#project/archiva`, { waitUntil: 'load' })
    await page.waitForSelector('.pd-demo', { timeout: 15000 })
    await scan(page, 'case study')
    await ctx.close()
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await ctx.newPage()
    await page.goto(`${URL}?recruiter`, { waitUntil: 'load' })
    await page.waitForSelector('.recruiter')
    await scan(page, 'recruiter mode')
    await ctx.close()
  }
  {
    const { ctx, page } = await open(browser, { width: 393, height: 852 }, 'day')
    await page.waitForTimeout(800)
    await scan(page, 'Day theme on a phone')
    await ctx.close()
  }

  // Kairo's colour picker works from the keyboard: the button opens it, a colour can be chosen, and
  // focus returns to the button.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    await page.goto(URL, { waitUntil: 'load' })
    await page.waitForSelector('.mascot-key', { timeout: 30000 })
    const theme = () => page.evaluate(() => document.documentElement.dataset.theme)
    const before = await theme()
    await page.focus('.mascot-key')
    await page.keyboard.press('Enter')
    await page.waitForSelector('.theme-picker')
    check(
      (await page.getAttribute('.mascot-key', 'aria-expanded')) === 'true',
      'Kairo button: Enter opens the colour picker',
    )
    await scan(page, 'Kairo colour picker')
    await page.locator('.theme-swatch[aria-pressed="false"]').first().focus()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
    check(
      (await page.locator('.theme-picker').count()) === 0 && (await theme()) !== before,
      'Kairo button: choosing a colour changes the theme and closes the picker',
    )
    check(
      await page.evaluate(() => document.activeElement?.classList.contains('mascot-key')),
      'Kairo button: focus returns to the button',
    )
    await page.keyboard.press('Enter')
    await page.waitForSelector('.theme-picker')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
    check(
      (await page.locator('.theme-picker').count()) === 0 &&
        (await page.evaluate(() => document.activeElement?.classList.contains('mascot-key'))),
      'Kairo button: Escape closes the picker and keeps focus on the button',
    )
    await ctx.close()
  }

  // On a computer the orb itself opens the colour picker.
  {
    const { ctx, page } = await open(browser, { width: 1280, height: 800 })
    await page.waitForSelector('.mascot-key', { timeout: 30000 })
    await page.click('.mascot-key')
    check((await page.locator('.theme-picker').count()) === 1, 'desktop: a click on the orb opens the colour picker')
    await page.keyboard.press('Escape')
    // The custom cursor frames what it points at and names it.
    for (const [sel, name] of [
      ['.mascot-key', 'colours'],
      ['.nav-links a', 'section'],
      ['.hero-links .tour-link', 'tour'],
    ]) {
      await page.mouse.move(640, 790)
      await page.waitForFunction(() => !document.querySelector('.cursor-box.is-locked'))
      await page.hover(sel)
      await page.waitForSelector('.cursor-box.is-locked', { timeout: 3000 })
      const look = () =>
        page.evaluate((s) => {
          const c = document.querySelector('.cursor-box').getBoundingClientRect()
          const b = document.querySelector(s).getBoundingClientRect()
          return `${document.querySelector('.cursor-label').textContent} ${Math.round(b.left - c.left)}`
        }, sel)
      // It glides there; a busy computer takes longer, so wait for it (3 s at most).
      let got = await look()
      for (let i = 0; i < 30 && got !== `${name} 6`; i++) {
        await page.waitForTimeout(100)
        got = await look()
      }
      check(got === `${name} 6`, `cursor: frames ${sel} and names it (${got})`)
    }
    // The job title opens into dots under the mouse and closes again behind it.
    await page.waitForSelector('.role-dots', { state: 'attached', timeout: 30000 })
    const holed = (want) =>
      page
        .waitForFunction((w) => !!document.querySelector('.role-text').style.maskImage === w, want, { timeout: 5000 })
        .then(
          () => true,
          () => false,
        )
    await page.waitForFunction(
      () => getComputedStyle([...document.querySelectorAll('.role-text .char')].at(-1)).opacity === '1',
    )
    await page.hover('.role-text')
    const opened = await holed(true)
    await page.mouse.move(640, 790)
    check(opened && (await holed(false)), 'job title: opens into dots under the mouse and closes again')
    await ctx.close()
  }

  // A browser short of graphics memory takes the canvas away and paints it white: the scene must go,
  // leaving the dark page with the name and the cards in place.
  {
    const { ctx, page } = await open(browser, { width: 1280, height: 800 })
    const canvas = page.locator('.hero-canvas canvas')
    await canvas.waitFor({ timeout: 30000 })
    await page.waitForTimeout(1500)
    await canvas.evaluate((c) => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
    await page.waitForTimeout(2500)
    check((await canvas.count()) === 0, 'graphics lost: the star scene is removed')
    const seen = await page.evaluate(() =>
      ['.hero-name', '.hero-links', '#experiments .holo-card'].map((s) =>
        Number(getComputedStyle(document.querySelector(s)).opacity),
      ),
    )
    check(
      seen.every((o) => o > 0.9),
      `graphics lost: the name, buttons and cards still show (${seen})`,
    )
    await ctx.close()
  }

  await browser.close()
} catch (e) {
  console.error(e)
  failed++
} finally {
  stop()
}
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed')
process.exit(failed ? 1 : 0)
