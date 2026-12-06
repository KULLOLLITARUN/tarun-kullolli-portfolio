import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { abortOnClose, chatInfo, handleChat, sendChat } from './server/chatCore.js'
import { structuredDataJson } from './server/structuredData.js'

// Adds the schema.org ProfilePage (server/structuredData.js, from data.js) to index.html.
function structuredDataTag() {
  return {
    name: 'structured-data',
    transformIndexHtml: () => [
      { tag: 'script', attrs: { type: 'application/ld+json' }, children: structuredDataJson(), injectTo: 'head' },
    ],
  }
}

// Serves /api/chat during `npm run dev` / `npm run preview`, mirroring the
// Vercel function in api/.
function localApi(env) {
  const chat = (req, res) => {
    if (req.method === 'GET') {
      res.setHeader('Content-Type', 'application/json')
      return res.end(JSON.stringify(chatInfo(env)))
    }
    if (req.method !== 'POST') {
      res.statusCode = 405
      return res.end()
    }
    let raw = ''
    req.on('data', (c) => {
      raw += c
      if (raw.length > 20000) req.destroy()
    })
    req.on('end', async () => {
      let body = null
      try {
        body = JSON.parse(raw)
      } catch {
        /* handled as bad_request */
      }
      const signal = abortOnClose(res)
      await sendChat(res, await handleChat({ body, ip: req.socket.remoteAddress, env, signal }))
    })
  }
  const middleware = (req, res, next) => {
    if (req.url === '/api/chat') return chat(req, res)
    next()
  }
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

export default defineConfig(({ mode }) => {
  // Load ALL vars from .env files (no VITE_ prefix), so API keys stay server-only.
  const env = { ...process.env, ...loadEnv(mode, process.cwd(), '') }
  return { plugins: [react(), localApi(env), structuredDataTag()] }
})
