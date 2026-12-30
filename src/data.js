// ─────────────────────────────────────────────────────────────
// ALL SITE CONTENT LIVES HERE.
// Edit this file to update the portfolio — no design changes needed.
// ─────────────────────────────────────────────────────────────

export const profile = {
  name: 'Tarun Kullolli',
  role: 'AI Engineer',
  tagline: 'I build AI tools that show their work: where an answer came from, and how to check it.',
  summary:
    'AI Engineer at Quintesys with a full-stack foundation in Django, React and Node. ' +
    'Builds LLM-powered systems (agentic RAG, self-healing extraction pipelines, developer tooling) ' +
    'and ships them inside real products.',
  email: 'kullollitarun@gmail.com',
  phone: '+91 8897083343',
  location: 'Bangalore, India',
  links: {
    linkedin: 'https://www.linkedin.com/in/tarun-kullolli-b31615282/',
    github: 'https://github.com/KULLOLLITARUN',
  },
  resume: '/resume.pdf', // file lives in /public
  resumeWord: '/resume.docx', // the same résumé as a Word file, for job portals that ask for Word
}

// PROJECTS — real projects only; every fact comes from the project's own README.
// Each one is a card in Work. Links set to '#' are hidden.
// card = what it does in plain words, on the card; subtitle = the technical version, in the case study
// and in search results. result = the one-line outcome on the card.
//
// Clicking a card opens its detailed card. These optional fields fill it
// (any you leave out are simply hidden):
//   year: '2025', role: 'solo build',
//   overview: 'What it is and who it is for (defaults to description).',
//   problem: 'What was hard or worth solving.',
//   approach: ['Key decision 1', 'Key decision 2', 'Key decision 3'],
//   results: ['Measured outcome', 'What you learned'],  (defaults to result)
//   architecture: ['Stage 1', 'Stage 2', ...],  (up to 6 short labels; defaults to stack)
//   shots: [{ src: '/projects/x.webp', width: 1600, height: 726, alt: 'What it shows', caption: 'Optional' }],
//          (real screenshots in /public/projects, shown at the top of the detailed card)
//   catch: 'One honest line, from its README: a limit, or what went wrong. Shown under the results.',
//   uses: ['A skill'], (names from `skills` that this project shows, besides those in its stack)
//   tourLine: 'The sentence Kairo says about it on the guided tour (required: one tour stop per project).'
// Each project gets a page and shareable link: /work/<title-in-lowercase-with-dashes>.
// Optional: slug: '...' overrides that, aliases: ['old-slug'] keeps links from an earlier name working.
export const experiments = [
  {
    title: 'Archiva',
    card: "Ask your own documents a question. It shows its sources, and says so when the answer isn't there.",
    subtitle: 'Self-healing agentic RAG over your own documents',
    // The description in search results and link previews: at most 155 characters, or it gets cut off.
    search:
      'Archiva answers questions strictly from your own documents and cites its sources. Hybrid retrieval, reranking and self-healing retries, with 1,272 tests.',
    year: '2026',
    role: 'solo build, AI-assisted',
    description:
      'Self-hosted document Q&A system (FastAPI + React) that answers strictly from the loaded documents, using hybrid retrieval, cross-encoder reranking and a self-healing reflection loop that retries and repairs its own failures before returning an answer.',
    problem:
      'Document Q&A has to answer strictly from the loaded documents, and say so when the answer is not there, instead of returning a weak or ungrounded answer.',
    approach: [
      'Hybrid search: keyword (BM25) and meaning-based (dense embeddings) results are merged with reciprocal rank fusion, then a cross-encoder re-ranks them',
      'When the documents don\'t hold the answer it says "Not found in the document"; when the AI service is down it says "No answer" and why',
      'Self-healing: checks that need no LLM (overlap, number grounding, contradictions) classify a failure, then a healer rewrites the query, widens retrieval or tightens the prompt and retries; a borderline first answer also goes to an LLM judge',
      'A router sends simple questions to a fast model (gpt-oss-20b) and complex ones to a strong model (gpt-oss-120b) on Groq; if one is out of requests, the other answers',
      'A passage cited from a PDF can open the real page, scrolled to the words the answer shares with it',
      'Optional second, detailed reading of PDFs with Docling, in the background, for tables the quick reading misses or breaks; you can ask about the file the whole time',
      'Also: multi-hop questions split into sub-questions, a semantic cache for repeat questions, prompt-injection screening, scanned PDFs read with OCR as crash-safe background jobs, and Postgres storage shared by several workers',
    ],
    result: 'Answers only from your documents, with self-healing retries',
    // What Kairo says about it on the guided tour.
    tourLine:
      'Archiva answers only from your own documents, and retries and repairs its own failures. 1,272 tests run in CI.',
    results: [
      '1,272 tests (1,048 backend, 224 frontend) run in CI on every push to main, with every LLM call mocked',
      'On 30 questions about the tables of a 62-page guide, the right row reached the AI for 29 with the detailed reading, against 27 with the quick one',
      'Offline retrieval evals, including 68 questions on long public documents, plus an end-to-end answer-quality eval against Groq',
      'Ingests .txt, .pdf, .docx, .md, .csv and .html; tables are kept as structured rows',
      'Answers stream over SSE with source citations',
    ],
    // The animated walk-through on the detailed card. Every line restates a README fact above.
    demo: {
      steps: [
        { stage: 'Question', line: 'Ask a question about your documents.' },
        { stage: 'Rewrite', line: 'Multi-hop questions are split into sub-questions.' },
        {
          stage: 'Retrieve',
          line: 'Keyword (BM25) and meaning-based (dense) results are merged with reciprocal rank fusion.',
        },
        { stage: 'Rerank', line: 'A cross-encoder re-ranks the merged passages.' },
        {
          stage: 'Generate',
          line: 'A router sends simple questions to gpt-oss-20b and complex ones to gpt-oss-120b, on Groq.',
        },
        {
          stage: 'Reflect',
          line: 'Checks that need no LLM (overlap, number grounding, contradictions) look for failures. A borderline first answer also goes to an LLM judge.',
        },
        {
          stage: 'Heal',
          line: 'A failure triggers a healer: rewrite the query, widen retrieval or tighten the prompt, then retry.',
          loop: 'Retrieve',
        },
        {
          stage: 'Answer',
          line: 'The answer comes with its sources, and a passage cited from a PDF can open the real page. If the documents don’t hold the answer, it says so.',
          branch: 'Not found in the document',
        },
      ],
      notes: ['Repeat questions are answered from a semantic cache', '1,272 tests in CI, LLM calls mocked'],
    },
    catch:
      'It has no login. Anyone who can reach it can read and delete every document, so it is built to run on your own machine, not in public.',
    architecture: ['Rewrite', 'Retrieve', 'Rerank', 'Generate', 'Reflect', 'Heal'],
    shots: [
      {
        src: '/projects/archiva.webp',
        width: 1600,
        height: 730,
        alt: 'Archiva: a question box over two loaded documents, questions suggested from each one, and a third PDF still uploading, drawn as a stack of pages',
        caption:
          'The workspace: questions suggested from each document. While a new PDF is read, you can already ask about the rest.',
      },
    ],
    stack: ['Python', 'FastAPI', 'PostgreSQL', 'Groq', 'sentence-transformers', 'React'],
    uses: ['RAG', 'Hybrid retrieval (BM25 + dense)', 'Cross-encoder reranking', 'LLM agents & self-healing pipelines'],
    keywords: ['archiva', 'rag', 'retrieval', 'documents', 'document q&a', 'ocr'],
    links: {
      code: 'https://github.com/KULLOLLITARUN/Archiva',
    },
  },
  {
    title: 'pbiscan',
    aliases: ['pbip-sentinel'], // its earlier name; /work/pbip-sentinel redirects here (vercel.json)
    card: 'Finds problems in Power BI projects before they ship.',
    subtitle: 'Static analysis & CI quality gate for Power BI projects',
    search:
      'pbiscan finds problems in Power BI projects before they ship: 25 rules, a health score and a CI gate. It has been run on about 940 public projects.',
    year: '2026',
    role: 'solo build, AI-assisted',
    description:
      'Static analysis engine, CI/CD quality gate and developer studio for Power BI Projects (.pbip). Audits semantic models (TMDL/TMSL), DAX and report layouts (PBIR) with evidence-backed health scoring.',
    problem:
      'Anti-patterns, orphaned measures, gateway refresh blockers and memory bloat in Power BI projects reach production unless they are caught before reports are merged or deployed.',
    approach: [
      'Canonical model with a cycle-safe, transitive DAX dependency graph that tells truly unused measures apart from internal building blocks',
      '25 rules across model architecture, DAX and report layout, each with a severity and confidence level',
      'Safe, reversible fixes (pbiscan fix) with timestamped backups and an interactive review mode',
      'SARIF v2.1.0 and JUnit XML output, so it works as a quality gate in GitHub Code Scanning, Azure DevOps and Jenkins',
      'MCP server that lets AI agents (Claude Desktop, Cursor, Claude Code) query quality scores and measure lineage and propose fixes',
    ],
    result: 'Run on about 940 public Power BI projects',
    tourLine: 'pbiscan checks Power BI projects against 25 rules, and has been run on about 940 public ones.',
    results: [
      'Run on about 940 public Power BI projects from GitHub; the false alarms that turned up are fixed and covered by tests',
      'A column broken on purpose in copies of real projects, 68 times: the missing-column rule found every one',
      'Live in-browser Studio that runs fully client-side; a parity test compares it with the Python engine on every test project',
    ],
    // The animated walk-through on the detailed card. Every line restates a README fact above.
    demo: {
      steps: [
        {
          stage: 'PBIP',
          line: 'Drop in a Power BI Project (.pbip). Nothing is uploaded: the studio runs fully in your browser.',
        },
        { stage: 'Extract', line: 'It reads the semantic model (TMDL/TMSL), the DAX and the report layout (PBIR).' },
        {
          stage: 'Canonical',
          line: 'Everything becomes one canonical model with a cycle-safe, transitive DAX dependency graph, so truly unused measures are told apart from internal building blocks.',
        },
        {
          stage: 'Rules',
          line: '25 rules across model architecture, DAX and report layout, each with a severity and a confidence level.',
        },
        { stage: 'Scoring', line: 'Findings roll up into an evidence-backed health score.' },
        {
          stage: 'Reports',
          line: 'SARIF v2.1.0 and JUnit XML output make it a quality gate in GitHub Code Scanning, Azure DevOps and Jenkins.',
        },
        { stage: 'Fix', line: 'pbiscan fix applies safe, reversible fixes, with timestamped backups.' },
      ],
      notes: [
        'Run on about 940 public Power BI projects',
        'Rules that can be wrong are labelled with their confidence',
      ],
    },
    catch:
      'Running it on about 940 public projects turned up several false alarms. I fixed those, but large company reports may still behave differently.',
    architecture: ['PBIP', 'Extract', 'Canonical', 'Rules', 'Scoring', 'Reports'],
    shots: [
      {
        src: '/projects/pbiscan.webp',
        width: 1600,
        height: 662,
        alt: 'pbiscan Studio: a box to open a .pbip project, next to a 3D map of a sample sales model that scored 82 with 5 findings',
        caption: 'The in-browser Studio: open a .pbip project and it is read in the tab, with nothing uploaded.',
      },
    ],
    stack: ['Python', 'TypeScript', 'MCP', 'SARIF', 'Jinja'],
    uses: ['MCP servers'],
    keywords: ['power bi', 'powerbi', 'pbip', 'sentinel', 'scanner'], // help the chat assistant recognise it
    links: {
      code: 'https://github.com/KULLOLLITARUN/Power-BI-Report-Quality-Performance-Scanner',
      live: 'https://pbip-sentinel.netlify.app/',
    },
  },
  {
    title: 'Markpull',
    card: 'Say what you want from a web page in plain words. Every record it finds is marked on the page.',
    slug: 'markpull',
    aliases: ['agentic-web-scraper'], // the old share link keeps working
    subtitle: 'Plain-English web extraction, with every record marked on the page',
    search:
      'Say what you want from a web page in plain words. Markpull returns clean data with every record marked on the page, and exports JSON, CSV or Excel.',
    year: '2026',
    role: 'solo build, AI-assisted',
    description:
      'Point it at a web page, say what you want in plain words, and get clean structured data back. It shows a picture of the page with every record it found marked and numbered, and exports cards, a table, JSON, CSV or Excel.',
    problem:
      'Traditional scrapers rely on rigid CSS selectors and XPath, so they break as soon as a site changes its design, obfuscates its class names or moves to a client-side React or Next.js app.',
    approach: [
      'You describe the data in plain words, or as typed fields such as price (number) or in_stock (yes/no); values of the wrong type are asked for again',
      'A Playwright Chromium browser renders the page, dismisses cookie banners, scrolls for lazy content, presses "Load more" and follows "next page" links for up to 10 pages',
      'The Distiller turns the HTML into plain text; long text is read in overlapping parts and merged, and the rest of the page is read again if a list was cut short',
      'An LLM on Groq (gpt-oss-120b, with smaller backups) extracts the records as JSON; the Validator repairs it and sends the exact problems back to the model, up to 3 attempts',
      'Locate matches each record to a repeated block on the page, so every record is marked and numbered on a screenshot with an "open ↗" link taken from the page, not guessed by the model',
    ],
    result: '30 of 30 Hacker News stories, every link matches',
    tourLine: 'Markpull turns a web page into structured data from a plain-English request.',
    results: [
      'Books to Scrape: 20 of 20 books, each with its own book link',
      'Hacker News: 30 of 30 stories, and every "open ↗" matches the story’s link',
      'A "Load more" page (scrapingcourse.com): 48 products after 3 presses, against 12 without',
      'Naukri job search, a JavaScript app with cookie banners: a full page of jobs, with a mark on each job card',
      'Honest about gaps: notes say when text was cut off, a backup model answered, or a page returned far fewer records than the others',
    ],
    // The animated walk-through on the detailed card. Every line restates a README fact above.
    demo: {
      steps: [
        {
          stage: 'Request',
          line: 'Describe the data in plain words, or as typed fields such as price (number) or in_stock (yes/no).',
        },
        {
          stage: 'Navigate',
          line: 'A Playwright Chromium browser renders the page, dismisses cookie banners, scrolls for lazy content, presses “Load more” and follows “next page” links for up to 10 pages.',
        },
        {
          stage: 'Distill',
          line: 'The Distiller turns the HTML into plain text; long text is read in overlapping parts and merged.',
        },
        { stage: 'Extract', line: 'An LLM on Groq (gpt-oss-120b, with smaller backups) extracts the records as JSON.' },
        {
          stage: 'Validate',
          line: 'The Validator repairs the JSON and sends the exact problems back to the model, up to 3 attempts.',
          loop: 'Extract',
        },
        {
          stage: 'Locate',
          line: 'Each record is matched to a repeated block on the page, then marked and numbered on a screenshot, with an “open ↗” link taken from the page, not guessed by the model.',
        },
        { stage: 'Export', line: 'Get cards, a table, JSON, CSV or Excel.' },
      ],
      notes: [
        'Hacker News: 30 of 30 stories, every “open ↗” matches',
        '“Load more” page: 48 products after 3 presses, against 12 without',
      ],
    },
    catch:
      'On one test site, reading the page as plain text got every field right in only 3 of 8 runs. Keeping the headings and tables got 8 of 8, but I’ve only measured four pages, so it’s still off by default.',
    architecture: ['Navigate', 'Distill', 'Extract', 'Validate', 'Locate'],
    shots: [
      {
        src: '/projects/markpull.webp',
        width: 1600,
        height: 722,
        alt: 'Markpull after reading books.toscrape.com: the page with each book highlighted and numbered, next to 20 records with title, price, star rating and stock',
        caption: 'One run on Books to Scrape: 20 records, each numbered on the page it came from.',
      },
    ],
    stack: ['Python', 'FastAPI', 'Playwright', 'Groq', 'React'],
    keywords: ['markpull', 'scraper', 'web scraper', 'scraping', 'agentic', 'agentic web scraper'],
    links: {
      code: 'https://github.com/KULLOLLITARUN/Agentic-Web-Scraper',
    },
  },
  {
    title: 'AegisScan',
    card: 'A security scanner that checks code with fixed rules first, then, if you choose, with an LLM.',
    subtitle: 'Hybrid security scanner: static analysis plus LLM review',
    search:
      'AegisScan checks code with Bandit, Semgrep and Gitleaks, then optionally with an LLM, and scrubs secrets first. Runs as a CLI, CI gate and web dashboard.',
    year: '2026',
    role: 'solo build, AI-assisted',
    description:
      'A security and optimization scanner that combines Bandit, Semgrep and Gitleaks with structured LLM reasoning on Groq, to find vulnerabilities, secrets and performance anti-patterns in a codebase. It runs as a CLI, a CI gate and a web dashboard.',
    problem:
      'Static tools miss context and LLMs alone are not deterministic, so a codebase needs both, with secrets kept out of what is sent to the model.',
    approach: [
      'A 9-stage pipeline: workspace crawl with .gitignore support, file classifier, and Tree-sitter chunking for seven languages',
      'Bandit, Semgrep, Gitleaks and built-in checks run concurrently in every scan, in one of three modes: normal (static tools only, no LLM), LLM-assisted (Groq also reviews chunks with a static finding or a risky pattern) or deep (Groq reviews every eligible chunk)',
      'Recognisable secrets are scrubbed before any code reaches the model, with three privacy levels (standard, redact, strict)',
      'Groq with model failover and rate limiting, then a graceful static-only fallback; high-confidence findings can get a generated git diff patch',
      'Deduplication, multi-tool confidence boosting and baseline suppression, then a score, HTML, SARIF and JSON reports, SQLite scan history, and a --fail-on gate for CI',
      'Every finding comes with a ready-made fix prompt to paste into your own coding agent, such as Claude Code, Copilot or Cursor; building it never calls a model',
      'A built-in web dashboard: a 3D floor plan with one tile per file and one pin per finding, a replay timeline, and an evidence inspector',
    ],
    result: '2,544 automated tests, plus a self-written benchmark suite',
    tourLine: 'AegisScan pairs static analysis with an LLM review, and pins each finding on a 3D floor plan.',
    results: [
      '2,544 automated tests; the few that need a live LLM provider are opt-in',
      'A self-written benchmark of 55 files: 91.7% precision; it found all 71 issues its active tools are meant to catch, and 58.6% of all 162 (Semgrep and gosec off)',
      'Hosted mode takes a folder upload or a public Git URL, behind an access token with scan limits',
      'States its limits up front: the benchmark is self-authored, so it shows that known rules still work, not how many real bugs it finds',
    ],
    // The animated walk-through on the detailed card. Every line restates a README or code fact.
    demo: {
      steps: [
        {
          stage: 'Crawl',
          line: 'Walk the folder, following .gitignore and skipping folders like node_modules; --changed-only keeps just the files Git reports as changed.',
        },
        { stage: 'Classify', line: 'Each file gets a language; binary, generated and over-1 MB files are left out.' },
        { stage: 'Chunk', line: 'Tree-sitter splits code in seven languages into functions and classes.' },
        { stage: 'Static', line: 'Bandit, Semgrep, Gitleaks and AegisScan’s own checks run at the same time.' },
        {
          stage: 'Trigger',
          line: 'A normal scan skips the LLM; an LLM-assisted scan picks chunks with a static finding or risky pattern; --deep picks every eligible chunk.',
          branch: 'No finding, no LLM call',
        },
        {
          stage: 'Redact',
          line: 'Recognisable secrets are replaced before anything is sent; stricter levels also mask emails, IP addresses and string literals.',
        },
        {
          stage: 'LLM',
          line: 'Groq returns findings as JSON, and ones that misquote the code are dropped. If it asks for a function it wasn’t shown, that function is redacted and sent, once.',
          loop: 'Redact',
          loopLabel: 'more code', // not a retry after a failure
        },
        { stage: 'Correlate', line: 'Duplicates are merged, and a finding gains confidence when another tool agrees.' },
        {
          stage: 'Report',
          line: 'Results go to the dashboard, terminal, HTML, SARIF or JSON, with a fix prompt available for each finding; --fail-on can fail a build.',
        },
      ],
      notes: ['2,544 automated tests', 'Self-written benchmark: 91.7% precision, all 71 in-scope issues found'],
    },
    catch:
      'I tested it on 75 real, already fixed bugs it was never tuned on (without the LLM). It flagged the fixed lines in 10 of them, and in only 4 without rules that flag an API just for being used.',
    architecture: ['Ingest', 'Static', 'Redact', 'LLM', 'Correlate', 'Report'],
    // A normal scan leaves the LLM out: drawn as a second path on the Architecture diagram.
    skip: { from: 'Static', to: 'Correlate', label: 'no LLM' },
    shots: [
      {
        src: '/projects/aegisscan.webp',
        width: 1600,
        height: 721,
        alt: 'AegisScan after scanning 4 files: a security score of 18.3 out of 100, a 3D floor plan with a pin for each finding, and a list of what to fix first',
        caption: 'A finished scan of 4 files: 11 findings, each a pin on the floor plan, with the worst listed first.',
      },
    ],
    stack: ['Python', 'React', 'Bandit', 'Semgrep', 'Groq'],
    keywords: ['aegisscan', 'aegis', 'security', 'security scanner', 'bandit', 'semgrep', 'vulnerability'],
    links: {
      code: 'https://github.com/KULLOLLITARUN/aegisscan',
    },
  },
]

// Career, oldest first. `chat` is what Kairo adds when asked what he does now.
export const acts = [
  {
    name: 'Foundations',
    period: '2020 – 2024',
    title: 'B.E. Computer Science',
    org: 'Don Bosco Institute of Technology',
    points: ['Core computer science: data structures, databases, software engineering.'],
  },
  {
    name: 'Training',
    period: 'Jun 2024 – Mar 2025',
    title: 'Full Stack Developer Intern',
    org: 'Besant Technologies',
    points: [
      // What he did first: recruiters skim the first bullet. The training context stays, second.
      'Led design and development of responsive front-end interfaces with HTML, CSS, Bootstrap, JavaScript and Python.',
      'Graduate training program focused on professional engineering skills.',
    ],
  },
  {
    name: 'Production',
    period: 'Jul 2025 – Present',
    title: 'AI Engineer',
    org: 'Quintesys Pvt. Ltd',
    // Client work is under NDA: keep this entry general.
    points: ['Building AI software in a production team.', 'Client work is confidential, so it isn’t detailed here.'],
    chat: 'He builds AI software in a production team. The client work is confidential.',
  },
]

// The job whose period runs to "Present".
export const currentJob = acts.find((a) => /present/i.test(a.period))

// Groups with no items are hidden automatically.
// Only list what the projects back up.
export const skills = [
  {
    group: 'AI / ML',
    items: [
      'RAG',
      'Hybrid retrieval (BM25 + dense)',
      'Cross-encoder reranking',
      'LLM agents & self-healing pipelines',
      'Groq',
      'sentence-transformers',
      'Pydantic (structured output)',
      'MCP servers',
    ],
  },
  { group: 'Languages', items: ['Python', 'TypeScript', 'JavaScript', 'HTML', 'CSS'] },
  { group: 'Frameworks', items: ['FastAPI', 'React', 'Django', 'Node.js', 'Express', 'Playwright'] },
  { group: 'Data', items: ['PostgreSQL', 'MySQL', 'MongoDB'] },
]

// The projects that show a skill: it is in their stack, or named in `uses`.
export const projectsWith = (skill) => experiments.filter((e) => e.stack.includes(skill) || e.uses?.includes(skill))

export const education = [
  { school: 'Don Bosco Institute of Technology', detail: 'B.E. Computer Science · 7 CGPA', period: '2020 – 2024' },
  { school: 'Sri Chaitanya Jr College', detail: 'Pre-University · 8.25 CGPA', period: '2018 – 2020' },
  // printOnly: kept on the printed résumé (and resume.pdf, generated from it), left off the site and Recruiter mode.
  { school: 'Sri Chaitanya High School', detail: 'High School · 8.7 CGPA', period: '2018', printOnly: true },
]
export const siteEducation = education.filter((e) => !e.printOnly)

export const certifications = [
  {
    name: 'Python Programming',
    issuer: 'DataFlair',
    link: 'https://drive.google.com/file/d/1Dbmje_b0eqottkDkYk-qbRy8EwmFgiwG/view',
  },
  {
    name: 'Web Development Bootcamp',
    issuer: 'Udemy',
    link: 'https://drive.google.com/file/d/1lpq3v2lqZQ2GLeKWE7iHcpUHdE-xzmlj/view',
  },
  { name: 'SQL Skills', issuer: 'HackerRank', link: 'https://www.hackerrank.com/certificates/4a7a0f4fec6a' },
]
