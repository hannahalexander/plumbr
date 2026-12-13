// Prints each contractor turn next to what was extracted from it, from the recordings.
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false } })
try {
  const load = (path) => server.ssrLoadModule(path)
  const { turns } = await load('/src/transcript.ts')
  const { applyTurn, backstopNote, modelNotes } = await load('/src/extraction/apply.ts')
  const { readFixture } = await load('/src/fixtures.ts')

  const show = (field) => `${field.value ?? 'unclear'}${field.raw === null ? '' : ` ("${field.raw}")`}`
  let current = { items: [], notes: [] }
  console.log('| Turn | Customer said | Item | Part | Size | Material | Quantity |\n|---|---|---|---|---|---|---|')
  for (const turn of turns.filter((t) => t.speaker === 'contractor')) {
    const output = readFixture(turn)
    current = applyTurn(current, turn, output)
    const rows = current.items
      .filter((item) => item.sources.some((s) => s.turn === turn.number))
      .map((item) => [item.id, show(item.part), show(item.size), show(item.material), show(item.quantity) + (item.quantityUnit ? ` ${item.quantityUnit}` : '')])
    const byModel = modelNotes(turn, output).length > 0
    const byCode = backstopNote(turn) !== null
    if (byModel || byCode) {
      const who = byModel && byCode ? 'model and backstop' : byModel ? 'model only' : 'backstop only'
      rows.push(['note', `past order, caught by ${who}`, '', '', ''])
    }
    if (rows.length === 0) rows.push(['(nothing)', '', '', '', ''])
    rows.forEach((row, i) => console.log(`| ${i ? '' : turn.number} | ${i ? '' : turn.text} | ${row.join(' | ')} |`))
  }
} finally {
  await server.close()
}
