import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'

// gemini-2.5-flash returns 404 for new API users. Compared on 2026-12-12, same two-turn extraction,
// median of 3 successful calls:
//   gemini-3.8-flash, thinkingBudget 0      25.8 s, no guesses (pinned)
//   gemini-3.8-flash, thinkingLevel low     25.9 s, no guesses, plus one 503 (minimal is rejected)
//   gemini-3.5-flash-lite, default           0.9 s, gave "some 90s" the quantity "couple" in 1 of 3
// The proxy pins only the model. Requests must send generationConfig.thinkingConfig.thinkingBudget = 0.
const GEMINI_MODEL = 'gemini-3.8-flash'

// The browser POSTs a generateContent body here. The dev server picks the model and adds the key,
// so the browser never sees the key and cannot call any other Gemini endpoint.
function geminiProxy(apiKey: string | undefined): ProxyOptions {
  return {
    target: 'https://generativelanguage.googleapis.com',
    changeOrigin: true,
    rewrite: () => `/v1beta/models/${GEMINI_MODEL}:generateContent`,
    // A missing key fails the request, not the server, so fixture replay still runs without one.
    bypass(req, res) {
      if (apiKey || !res) return undefined
      res.statusCode = 503
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: { message: 'GEMINI_API_KEY is not set. Add it to .env.' } }))
      return req.url
    },
    configure(proxy) {
      proxy.on('proxyReq', (proxyReq) => {
        // Browser headers that Google has no use for. Cookies on localhost can belong to other apps.
        proxyReq.removeHeader('cookie')
        proxyReq.removeHeader('origin')
        proxyReq.removeHeader('referer')
        if (apiKey) proxyReq.setHeader('x-goog-api-key', apiKey)
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  // The empty prefix loads unprefixed names. Only VITE_ names are ever exposed to client code.
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    server: {
      proxy: { '^/api/gemini$': geminiProxy(env.GEMINI_API_KEY) },
    },
  }
})
