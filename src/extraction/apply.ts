import type { Turn } from '../transcript'
import type { CallNote, Extraction, Field, Item } from '../types'
import { normalizeMaterial, normalizePart, normalizeQuantity, normalizeSize, quantityUnit } from './normalize'
import type { ModelField, ModelOutput } from './output'
import { findWords, words } from './words'

const unclear = <T>(raw: string | null = null): Field<T> => ({ raw, value: null, status: 'unclear' })

function update<T>(current: Field<T>, next: ModelField | null, quote: string | null, normalize: (raw: string) => T | null): Field<T> {
  if (next === null) return current
  if (next.raw === null) return unclear()
  // The model sometimes repeats a value it was shown. That is not a change.
  if (current.raw !== null && words(current.raw).join(' ') === words(next.raw).join(' ')) return current
  // A value whose words are not in the quote was guessed.
  const raw = quote === null ? null : findWords(quote, next.raw)
  if (raw === null) return unclear()
  const value = next.status === 'heard' ? normalize(raw) : null
  return value === null ? unclear(raw) : { raw, value, status: 'heard' }
}

// Explicit phrases are caught in plain code too, so the note does not depend on the model.
const PAST_ORDER = /\b(?:same as|like) last time\b[^,.;!?]*/i

export function backstopNote(turn: Turn): CallNote | null {
  const quote = turn.text.match(PAST_ORDER)?.[0].trim()
  return quote ? { kind: 'past-order-reference', source: { turn: turn.number, quote } } : null
}

export function modelNotes(turn: Turn, output: ModelOutput): CallNote[] {
  return output.notes.map((note) => {
    let quote = findWords(turn.text, note.quote)
    if (quote === null) {
      // Keep the note so the counter person still checks, but show only words that were really said.
      console.warn(`Turn ${turn.number}: the model's note quote was never said: "${note.quote}"`)
      quote = turn.text
    }
    return { kind: 'past-order-reference', source: { turn: turn.number, quote } }
  })
}

const overlaps = (a: string, b: string) => findWords(a, b) !== null || findWords(b, a) !== null

export function applyTurn(current: Extraction, turn: Turn, output: ModelOutput): Extraction {
  const items = [...current.items]
  for (const next of output.items) {
    const index = next.id === null ? -1 : items.findIndex((item) => item.id === next.id)
    if (next.id !== null && index === -1) throw new Error(`Turn ${turn.number}: the model changed unknown item ${next.id}.`)
    const item: Item =
      index === -1
        ? { id: `item-${items.length + 1}`, part: unclear(), size: unclear(), material: unclear(), quantity: unclear(), quantityUnit: null, sources: [] }
        : items[index]

    // Without a real quote nothing can be checked, so every new value in the entry is rejected.
    const quote = findWords(turn.text, next.quote)
    if (quote === null) console.warn(`Turn ${turn.number}: the model's quote was never said: "${next.quote}"`)

    const part = update(item.part, next.part, quote, normalizePart)
    const quantity = update(item.quantity, next.quantity, quote, normalizeQuantity)
    const updated: Item = {
      id: item.id,
      part,
      size: update(item.size, next.size, quote, normalizeSize),
      material: update(item.material, next.material, quote, (raw) => normalizeMaterial(raw, part.value)),
      quantity,
      quantityUnit: quantityUnit(quantity.raw),
      sources: [...item.sources, { turn: turn.number, quote: quote ?? turn.text }],
    }
    if (index === -1) items.push(updated)
    else items[index] = updated
  }

  const found = modelNotes(turn, output)
  const backstop = backstopNote(turn)
  if (backstop && !found.some((note) => overlaps(note.source.quote, backstop.source.quote))) found.push(backstop)
  return { items, notes: [...current.notes, ...found] }
}
