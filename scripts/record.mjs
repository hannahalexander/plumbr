// Records each contractor turn once through the dev-server proxy. Turns already recorded are kept.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const DIR = 'data/fixtures/05_the_hard_one'
const server = await createServer({ server: { port: 5190 } })
try {
  await server.listen()
  const endpoint = new URL('api/gemini', server.resolvedUrls.local[0]).href
  const load = (path) => server.ssrLoadModule(path)
  const { turns } = await load('/src/transcript.ts')
  const { extractTurn } = await load('/src/extraction/call.ts')
  const { applyTurn } = await load('/src/extraction/apply.ts')
  const { parseModelOutput } = await load('/src/extraction/output.ts')
  const { fixtureName } = await load('/src/fixtures.ts')

  mkdirSync(DIR, { recursive: true })
  let current = { items: [], notes: [] }
  for (const turn of turns.filter((t) => t.speaker === 'contractor')) {
    const path = `${DIR}/${fixtureName(turn)}`
    let output
    if (existsSync(path)) {
      const fixture = JSON.parse(readFileSync(path, 'utf8'))
      if (fixture.text !== turn.text) throw new Error(`${path} is of different words. Delete it and later turns.`)
      output = parseModelOutput(fixture.output)
    } else {
      // Retries are only for calls that returned nothing (busy or rate limited).
      for (let attempt = 1; !output; attempt++) {
        const t0 = performance.now()
        try {
          output = await extractTurn(endpoint, current, turns.slice(0, turn.number - 1), turn)
        } catch (error) {
          if (attempt === 8 || ![429, 503].includes(error.status)) throw error
          console.log(`turn ${turn.number}: ${error.message} Retrying.`)
          await new Promise((resolve) => setTimeout(resolve, attempt * 15000))
          continue
        }
        console.log(`turn ${turn.number}: recorded in ${((performance.now() - t0) / 1000).toFixed(1)} s`)
      }
      writeFileSync(path, JSON.stringify({ turn: turn.number, text: turn.text, output }, null, 2) + '\n')
    }
    current = applyTurn(current, turn, output)
  }
} finally {
  await server.close()
}
