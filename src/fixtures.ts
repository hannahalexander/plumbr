import { parseModelOutput, type ModelOutput } from './extraction/output'
import type { Turn } from './transcript'

const files = import.meta.glob<string>('../data/fixtures/05_the_hard_one/*.json', { eager: true, query: '?raw', import: 'default' })

export const fixtureName = (turn: Turn) => `turn-${String(turn.number).padStart(2, '0')}.json`

export function readFixture(turn: Turn): ModelOutput {
  const json = files[`../data/fixtures/05_the_hard_one/${fixtureName(turn)}`]
  if (!json) throw new Error(`No recording for turn ${turn.number}. Run: npm run record`)
  const fixture = JSON.parse(json) as { text: unknown; output: unknown }
  if (fixture.text !== turn.text) throw new Error(`The recording for turn ${turn.number} is of different words.`)
  return parseModelOutput(fixture.output)
}
