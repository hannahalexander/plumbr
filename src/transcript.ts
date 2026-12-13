import source from '../data/messy_lists/05_the_hard_one.transcript.json?raw'

export interface Turn {
  number: number // 1-based position in the call
  speaker: 'counter' | 'contractor'
  text: string
}

function parseTurns(json: string): Turn[] {
  const { turns } = JSON.parse(json) as { turns: { speaker: unknown; text: unknown }[] }
  return turns.map(({ speaker, text }, index) => {
    if ((speaker !== 'counter' && speaker !== 'contractor') || typeof text !== 'string' || !text) {
      throw new Error(`Transcript turn ${index + 1} is malformed.`)
    }
    return { number: index + 1, speaker, text }
  })
}

export const turns = parseTurns(source)
