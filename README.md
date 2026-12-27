# Tarun Kullolli — Portfolio

[![CI](https://github.com/KULLOLLITARUN/tarun-kullolli-portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/KULLOLLITARUN/tarun-kullolli-portfolio/actions/workflows/ci.yml)

Personal portfolio of **Tarun Kullolli, AI Engineer**: projects, career and skills, with **Kairo**, an AI resume assistant that answers questions about them.

**Live:** https://tarun-kullolli-portfolio.vercel.app

## Quality at a glance

Measured on the live site on 2026-12-05 (median of three runs) with Lighthouse 12.8 (headless Chrome, software WebGL, so real devices will differ):

| Lighthouse | Performance | Accessibility | Best practices | SEO |
| ---------- | :---------: | :-----------: | :------------: | :-: |
| Desktop    |     90      |      100      |      100       | 100 |
| Mobile     |     97      |      100      |      100       | 100 |

| Check            | Result                                                                                                                                                                                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tests            | 221 Vitest tests pass on every push                                                                                                                                                                                                                                                                                                   |
| Accessibility    | Automated axe checks pass on the main view, a case study, recruiter mode, the Day theme and the colour picker; `eslint-plugin-jsx-a11y` runs in lint                                                                                                                                                                                  |
| Quality gates    | Every push and pull request runs lint (no warnings allowed), a check for unused code, a formatting check, the tests, a build, the browser smoke test and Lighthouse CI, and any of them failing turns the run red. Lighthouse requires accessibility and SEO at 95 or above and best practices at 90 or above; performance only warns |
| Initial load     | About 143 kB of JavaScript and 14 kB of CSS (gzipped), plus 48 kB of web fonts preloaded with the HTML; the 3D scene loads separately and is skipped on phones                                                                                                                                                                        |
| Layout stability | Cumulative Layout Shift 0 on mobile and desktop                                                                                                                                                                                                                                                                                       |
| Dependencies     | `npm audit` reports 0 known vulnerabilities; Dependabot and a gitleaks secret scan run on GitHub                                                                                                                                                                                                                                      |
| Security headers | Strict Content-Security-Policy (no inline scripts), `X-Frame-Options: DENY`, `nosniff`, referrer and permissions policies                                                                                                                                                                                                             |
| Chat protection  | Per-visitor and daily limits shared across serverless instances; the visitor's IP is only kept as an expiring hash                                                                                                                                                                                                                    |

## Features

- **Particle hero.** A particle field draws the name, then hands over to the solid text. Phones and low-power devices skip it and get the solid name straight away.
- **Kairo, the resume assistant.** A chat with a face: a glowing orb on a computer, an alarm-clock mascot on phones and tablets.
  - Answers stream in from an LLM on Groq. The system prompt is generated from the site's own data, so it can't drift from the page.
  - If the live model is unavailable, an offline intent engine answers from the same data.
  - It says when something isn't on the resume instead of inventing an answer, and declines off-topic questions (on a phone the clock gets grumpy).
  - It also explains how to use the site.
- **Project case studies.** Problem, approach, results, an architecture diagram and a real screenshot for each project. Each has its own page and shareable link (`/work/<name>`; old `#project/<name>` links still work) and an "Ask Kairo about this" button. A card grows into its case study and shrinks back when closed (View Transitions; browsers without them, and reduced motion, just open it). On a phone, a tap opens the screenshot full screen to zoom.
- **Recruiter mode.** A plain one-page version of the resume with no animations. Open it with the switch in the top bar or with `?recruiter` in the URL.
- **Printable resume.** Printing (Ctrl+P) produces a conventional one-page resume, whichever view is open.
- **Command menu.** Ctrl+K (Cmd+K on a Mac) to jump to sections, copy the email, download the resume, start the tour or change colours.
- **Time-of-day themes.** Click Kairo to pick Night, Dawn, Aurora, Solar, Dusk or Mocha. On phones there is also a light Day theme.
- **Guided tour.** "Take the 60-second tour" scrolls through every section.
- **Optional question log.** Visitors' questions to Kairo can be logged (question and time only, no IP, with email addresses, phone numbers and links removed) to see what people ask. The chat shows a notice only when logging is switched on.

## Running locally

Requires Node.js 22.12+ or 24+ (the `engines` range in `package.json`).

```bash
npm install
cp .env.example .env   # then add your GROQ_API_KEY
npm run dev            # http://localhost:5173
```

The dev server also serves `/api/chat`, mirroring the Vercel function, so the assistant works locally. Without a `GROQ_API_KEY` the chat still works with the offline engine.

| Command               | What it does                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run dev`         | Start the dev server                                                                                 |
| `npm run build`       | Production build into `dist/`                                                                        |
| `npm run preview`     | Serve the production build locally                                                                   |
| `npm test`            | Run the test suite (Vitest)                                                                          |
| `npm run test:watch`  | Re-run tests on every change                                                                         |
| `npm run lint`        | Lint with ESLint (includes the accessibility rules); any warning fails                               |
| `npm run unused`      | Find unused files, exports and packages (Knip)                                                       |
| `npm run format`      | Format the code with Prettier (`format:check` only checks)                                           |
| `npm run smoke`       | Browser smoke test of the production build (run `npm run build` first; uses your installed Chrome)   |
| `npm run previews`    | Make the link-preview picture of each case study (uses your installed Chrome)                        |
| `npm run questions`   | Print the latest questions visitors asked Kairo (needs the Upstash variables)                        |
| `npm run check-kairo` | Ask the live model 12 fixed questions and check each answer (uses the Groq allowance; a few minutes) |

## Environment variables

| Variable                   | Required               | Purpose                                                                                                                                          |
| -------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GROQ_API_KEY`             | For the live assistant | Groq API key ([console.groq.com/keys](https://console.groq.com/keys))                                                                            |
| `GROQ_MODEL`               | No                     | Override the model (default `openai/gpt-oss-120b`)                                                                                               |
| `GROQ_DAILY_CAP`           | No                     | Most questions all visitors together may ask per UTC day (default 1000). Needs the Upstash variables; over the cap Kairo answers from the resume |
| `UPSTASH_REDIS_REST_URL`   | No                     | Turns on the anonymous question log and the shared rate limits, together with the token                                                          |
| `UPSTASH_REDIS_REST_TOKEN` | No                     | Upstash Redis REST token                                                                                                                         |

Locally they go in `.env` (git-ignored). On Vercel, set them under Project Settings → Environment Variables.

## Testing

`npm test` runs the [Vitest](https://vitest.dev) suite in `tests/`:

- **Offline engine:** correct answers about projects and skills, honest "not on his resume" for unlisted skills, no guessing about salary or notice period, and off-topic questions flagged.
- **System prompt:** built from `data.js`, keeps its guardrails, and mentions the question log only when logging is on.
- **Chat server:** input checks, the per-visitor and daily limits (shared through Upstash, with an in-memory fallback), history trimming, streaming (including split and malformed events), Groq errors, and the question log (no IP stored; the chat still answers if logging fails). `fetch` is faked, so no API keys are needed and nothing is sent to Groq or Upstash.
- **Printed resume:** section order, newest-first entries, and no placeholder links.
- **Shared helpers:** maths, text, links, the WebGL check and the adaptive resolution.
- **Content checks:** every project is complete, share links are unique, and screenshots and the resume PDF exist.

GitHub Actions runs lint, the unused-code check, a formatting check, the tests, a production build, the browser smoke test and Lighthouse on every push to `main` and on every pull request (see the badge above).

## Editing the content

All site content lives in [`src/data.js`](src/data.js): profile, projects, career, skills, education and certifications. The page, recruiter mode, the printed resume and Kairo's knowledge are all generated from it, so one edit updates everything.

- **Project screenshots** go in `public/projects/` and are listed in each project's `shots` field.
- **The resume PDF** behind the download buttons is `public/resume.pdf`, generated from the printed resume. After editing `data.js`, run `npm run build` then `npm run resume`, and commit the PDF.
- **Link-preview pictures** of the case studies are in `public/previews/`. After changing a project's name, card line or screenshot, run `npm run previews` and commit them.
- **Kairo's guide to the site** is in [`src/chat/siteGuide.js`](src/chat/siteGuide.js). Update it when a section or feature changes.

## Project structure

```
api/chat.js            Vercel function: POST streams Kairo's answer, GET reports whether logging is on
server/chatCore.js     Input checks, Groq call (shared by Vercel and the dev server)
server/rateLimit.js    Per-visitor and daily limits (Upstash, in-memory fallback)
server/questionLog.js  Optional anonymous question log (Upstash Redis)
server/seoPages.js     Case study pages, sitemap and robots.txt, written by the build
scripts/questions.mjs  Reads the question log (npm run questions)
scripts/checkKairo.mjs Checks the live answers (npm run check-kairo); the questions and rules are in kairoChecks.mjs
tests/                 Vitest tests: offline engine, prompt, chat server, printed resume, data checks
.github/workflows/     CI (lint, tests, build, smoke test, Lighthouse) and a secret scan; dependabot.yml sits beside it
src/data.js            All site content
src/chat/              Chat UI, system prompt, offline engine, site guide
src/components/        Hero, orb, sections, case studies, tour, recruiter view, printable resume
src/components/mascot/     Kairo: the drawing, poses, speech, colour picker and its place on the tour
src/components/particles/  Particle name, stars, shaders and the scroll journey between sections
src/morph.js           A project card growing into its case study, and back
src/zoom.js            Full-screen screenshots (PhotoSwipe, loaded on the first tap)
src/math.js, text.js, links.js, device.js, hooks.js   Shared helpers
src/orb/               The orb's shared clock and events, its look, and the adaptive resolution
src/theme.js           Time-of-day colour themes
PERF.md                Ledger of performance experiments, kept and reverted
public/                Resume PDF, project screenshots, icons, link-preview image
```

## Deployment

Pushing to `main` deploys to Vercel automatically. CI (`.github/workflows/ci.yml`) and the secret scan (`.github/workflows/gitleaks.yml`) run on the same push.

### Search pages and the site address

The build writes one page per case study (`/work/<slug>`), plus `sitemap.xml` and `robots.txt`, from `src/data.js` (`server/seoPages.js`, run by `vite.config.js`). The site's address is written once, in `server/site.js`; the canonical and share tags in `index.html` use a `__SITE__` placeholder that the build fills in.

Moving to a custom domain: change `SITE` in `server/site.js`, add the domain in Vercel and redirect the old `vercel.app` address to it, add the new address as a property in Google Search Console and resubmit `sitemap.xml`. Keep `public/google*.html` (Search Console verification) in place.

## Performance

[`PERF.md`](PERF.md) logs every performance experiment on the site, kept and reverted, with how it was measured and what is still open, so a dead end is not tried twice.
