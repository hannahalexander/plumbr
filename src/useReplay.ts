import { useRef, useState } from 'react'
import { applyTurn } from './extraction/apply'
import { extractTurn } from './extraction/call'
import { readFixture } from './fixtures'
import { turns, type Turn } from './transcript'
import type { Extraction } from './types'

const WORD_MS = 180
const PAUSE_MS = 700
const FIXTURE_DELAY_MS = 700

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export interface Caption {
  turn: Turn
  text: string
}

// Replays the call word by word. Extraction runs beside the captions, one turn at a time in call order.
export function useReplay(live: boolean) {
  const [captions, setCaptions] = useState<Caption[]>([])
  const [extraction, setExtraction] = useState<Extraction>({ items: [], notes: [] })
  const [phase, setPhase] = useState<'ready' | 'on-call' | 'ended'>('ready')
  const [error, setError] = useState<string | null>(null)
  const [run, setRun] = useState(0)
  const onCall = useRef(false)

  async function start() {
    if (onCall.current) return
    onCall.current = true
    // Each run starts clean. The new run number also clears the taps and the confirmation held by the quote.
    setRun((n) => n + 1)
    setCaptions([])
    setExtraction({ items: [], notes: [] })
    setError(null)
    setPhase('on-call')
    let current: Extraction = { items: [], notes: [] }
    let queue = Promise.resolve()
    let failed = false

    const extract = async (turn: Turn) => {
      if (failed) return // Later turns build on this one, so stop rather than show a wrong order.
      try {
        if (!live) await sleep(FIXTURE_DELAY_MS)
        const output = live ? await extractTurn('/api/gemini', current, turns.slice(0, turn.number - 1), turn) : readFixture(turn)
        current = applyTurn(current, turn, output)
        setExtraction(current)
      } catch (cause) {
        failed = true
        console.error(cause)
        setError(cause instanceof Error ? cause.message : String(cause))
      }
    }

    for (const turn of turns) {
      const spoken = turn.text.split(' ')
      for (let count = 1; count <= spoken.length; count++) {
        await sleep(WORD_MS)
        const caption = { turn, text: spoken.slice(0, count).join(' ') }
        setCaptions((shown) => [...shown.filter((c) => c.turn.number !== turn.number), caption])
      }
      if (turn.speaker === 'contractor') queue = queue.then(() => extract(turn))
      await sleep(PAUSE_MS)
    }
    await queue
    onCall.current = false
    setPhase('ended')
  }

  return { run, captions, extraction, phase, error, start }
}
