// The quote and its Ask-now cards, derived from the call and the counter person's taps.
import type { Extraction, Field, Item, SourceRef } from '../types'
import { catalog, product, type Product } from './catalog'
import { candidates, knownPart, needsSize, reason, units } from './match'

export interface Choice {
  label: string
  heard: boolean // pre-filled from the customer's words
  answer: Answer
}

export interface Card {
  id: string // changes when the words behind it change, so an old tap never answers new words
  words: string[]
  why: string
  ask: string
  itemIds: string[] // quote lines that wait on this card
  choices: Choice[]
}

// "follow-up" closes the card without resolving it: the question goes in the confirmation text.
export type Answer =
  | { kind: 'follow-up' }
  | { kind: 'done' }
  | { kind: 'product'; sku: string }
  | { kind: 'material'; value: string }
  | { kind: 'add'; sku: string } // a fitting the counter person adds; its quantity is still asked

export type Answers = Readonly<Record<string, Answer>>

export interface Line {
  key: string
  words: string
  name: string
  sku: string | null // null: not stocked, or not recognized
  quantity: number | null
  cents: number | null
  flagged: boolean
  reason: string
}

export interface Quote {
  lines: Line[]
  cards: Card[] // still open
  totalCents: number
  followUps: string[]
  openCount: number
}

const MOVE: Choice = { label: 'Move to text', heard: false, answer: { kind: 'follow-up' } }

const quotes = (sources: SourceRef[]) => sources.map((s) => s.quote)

const signature = (item: Item) =>
  [item.id, item.part.raw, item.size.raw, item.material.raw, item.quantity.raw].join('|')

const describe = (item: Item) =>
  [item.size.raw, item.part.raw ?? quotes(item.sources).join(' / ')].filter((w) => w !== null).join(' ')

const confirm = <T>(field: Field<T>, value: T): Field<T> => ({ ...field, value, status: 'confirmed' })

function matchCard(item: Item): Card | null {
  if (!knownPart(item)) {
    return {
      id: `unknown:${signature(item)}`,
      words: quotes(item.sources),
      why: 'I could not match this to anything in the catalog.',
      ask: `What did you need with "${describe(item)}"?`,
      itemIds: [item.id],
      choices: [{ label: 'Checked by hand', heard: false, answer: { kind: 'done' } }, MOVE],
    }
  }
  const found = candidates(item)
  if (found.length === 0 || (found.length === 1 && !needsSize(item))) return null
  const elbows = found.map((p) => p.sku).join() === 'CU-90-050,SB-U248LF'
  return {
    id: `match:${signature(item)}`,
    words: quotes(item.sources),
    why: `We carry ${found.length === 1 ? 'one' : found.length} that could be "${describe(item)}".`,
    ask: elbows
      ? 'Those half-inch 90s, copper sweat or SharkBite?'
      : `Which ${item.part.raw ?? item.part.value} do you need?`,
    itemIds: [item.id],
    choices: [
      ...found.map((p): Choice => ({
        label: `${p.description} (${p.sku})`,
        heard: false,
        answer: { kind: 'product', sku: p.sku },
      })),
      MOVE,
    ],
  }
}

// Rule 1: the customer named a material that none of the matched parts are made of.
function materialCards(items: Item[]): Card[] {
  const parts = items.flatMap((item) => candidates(item).filter((p) => p.category !== 'Chemicals'))
  const named = new Set(
    items.flatMap((i) => (i.material.status === 'heard' && i.material.value !== null ? [i.material.value] : [])),
  )
  return [...named]
    .filter((material) => !parts.some((p) => p.materials.includes(material)))
    .map((material) => {
      const drain = material === 'ABS'
      const affected = items.filter(
        (i) => i.material.value === material || (drain && candidates(i).some((p) => p.category === 'PVC Fittings')),
      )
      const white = affected.some((i) => i.material.value === 'PVC')
      return {
        id: `material:${material}:${affected.map(signature).join('/')}`,
        // Items changed by one answer share its words, so each quote is shown once.
        words: [...new Set(affected.flatMap((i) => quotes(i.sources)))],
        why: `You mentioned ${material}, but none of the matched parts are ${material}.`,
        ask: drain ? 'That drain white or black?' : `Is this job ${material}?`,
        itemIds: affected.map((i) => i.id),
        choices: drain
          ? [
              { label: 'White (PVC)', heard: white, answer: { kind: 'material', value: 'PVC' } },
              { label: 'Black (ABS)', heard: false, answer: { kind: 'material', value: 'ABS' } },
              MOVE,
            ]
          : [{ label: 'Checked, parts are right', heard: false, answer: { kind: 'done' } }, MOVE],
      }
    })
}

// Part type comes from the category too: a toilet wax ring is not a PEX ring.
const isPexRing = (p: Product) => p.category === 'PEX' && /\bRING\b/.test(p.description)

// Rule 2: PEX tubing with no rings or push fittings in the same size.
function pexCards(items: Item[]): Card[] {
  const matched = items.flatMap((item) => {
    const found = candidates(item)
    return found.length === 1 ? [{ item, match: found[0] }] : []
  })
  const connects = (p: Product) => p.category === 'Push Fittings' || isPexRing(p)
  return matched
    .filter(({ match }) => /\bPEX-A TUBING\b/.test(match.description))
    .filter(({ match }) => !matched.some((other) => connects(other.match) && other.match.size === match.size))
    .map(({ item, match }) => {
      const rings = catalog.filter(isPexRing).map((p) => `${p.size}"`)
      const coil = match.feet === null ? '' : `That PEX comes in a ${match.feet}-foot coil. `
      return {
        id: `pex:${signature(item)}`,
        words: quotes(item.sources),
        why: `No ${match.size}" rings or push fittings are on this order. Our rings: ${rings.join(', ') || 'none'}.`,
        ask: `${coil}How are you connecting the ${match.size}?`,
        itemIds: [item.id],
        choices: [
          ...catalog
            .filter((p) => p.category === 'Push Fittings' && p.size === match.size)
            .map((p): Choice => ({
              label: `Add the ${p.size}" SharkBite fitting: ${p.description} (${p.sku})`,
              heard: false,
              answer: { kind: 'add', sku: p.sku },
            })),
          { label: 'They have connectors', heard: false, answer: { kind: 'done' } },
          MOVE,
        ],
      }
    })
}

function noteCards(extraction: Extraction): Card[] {
  return extraction.notes.map((note) => ({
    id: `note:${note.source.turn}:${note.source.quote}`,
    words: [note.source.quote],
    why: 'This needs order history, which is not in this demo.',
    ask: 'Check by hand: what was on that order?',
    itemIds: [],
    choices: [{ label: 'Checked by hand', heard: false, answer: { kind: 'done' } }, MOVE],
  }))
}

function applyAnswer(item: Item, card: Card, answer: Answer): Item {
  if (!card.itemIds.includes(item.id)) return item
  if (answer.kind === 'material') return { ...item, material: confirm(item.material, answer.value) }
  if (answer.kind !== 'product') return item
  const picked = product(answer.sku)
  return {
    ...item,
    size: confirm(item.size, picked.size),
    material: picked.materials.length === 1 ? confirm(item.material, picked.materials[0]) : item.material,
  }
}

function lineFor(item: Item, picked: string | null, waiting: boolean): Line {
  const found = picked === null ? candidates(item) : [product(picked)]
  const words = quotes(item.sources).join(' / ')
  const match = found.length === 1 ? found[0] : null
  const base = { key: item.id, words, flagged: waiting }
  if (!match) {
    const open = found.length > 1
    return {
      ...base,
      name: describe(item),
      sku: null,
      quantity: item.quantity.value,
      cents: null,
      flagged: waiting || open || !knownPart(item),
      reason: open ? '' : knownPart(item) ? `Not stocked: we carry no "${describe(item)}".` : 'Not recognized.',
    }
  }
  const quantity = units(item, match)
  return {
    ...base,
    name: match.description,
    sku: match.sku,
    quantity,
    cents: quantity === null || waiting ? null : quantity * match.cents,
    reason: reason(item, match),
  }
}

// The primer that goes with PVC cement, once the counter person has confirmed PVC.
function primerFor(item: Item, items: Item[], line: Line): Line[] {
  const confirmedPvc = item.part.value === 'cement' && item.material.status === 'confirmed' && item.material.value === 'PVC'
  if (!confirmedPvc || items.some((i) => i.part.value === 'primer')) return []
  const primer: Item = { ...item, part: { raw: null, value: 'primer', status: 'confirmed' }, material: { raw: null, value: null, status: 'unclear' } }
  const [match] = candidates(primer)
  if (!match) return []
  const quantity = units(primer, match)
  return [{
    key: `${item.id}-primer`,
    words: line.words,
    name: match.description,
    sku: match.sku,
    quantity,
    cents: quantity === null || line.flagged ? null : quantity * match.cents,
    flagged: line.flagged,
    reason: 'PVC cement needs primer.',
  }]
}

// The customer gave no count for an added fitting, so it shows as qty?.
function addedFitting(line: Line, answer: Answer | undefined): Line[] {
  if (answer?.kind !== 'add') return []
  const fitting = product(answer.sku)
  return [{
    key: `${line.key}-fitting`,
    words: line.words,
    name: fitting.description,
    sku: fitting.sku,
    quantity: null,
    cents: null,
    flagged: false,
    reason: 'Added on the PEX card.',
  }]
}

export function buildQuote(extraction: Extraction, answers: Answers): Quote {
  const raised = [...extraction.items.flatMap((i) => matchCard(i) ?? []), ...materialCards(extraction.items)]
  const items = extraction.items.map((item) =>
    raised.reduce((current, card) => (answers[card.id] ? applyAnswer(current, card, answers[card.id]) : current), item),
  )
  const pex = pexCards(items)
  const all = [...raised, ...pex, ...noteCards(extraction)]
  const cards = all.filter((card) => !answers[card.id])
  const moved = all.filter((card) => answers[card.id]?.kind === 'follow-up')
  const unresolved = [...cards, ...moved]

  const lines = items.flatMap((item) => {
    const pick = raised
      .map((card) => (card.itemIds.includes(item.id) ? answers[card.id] : undefined))
      .find((a) => a?.kind === 'product')
    const waiting = unresolved.some((card) => card.itemIds.includes(item.id))
    const line = lineFor(item, pick?.kind === 'product' ? pick.sku : null, waiting)
    const fittings = pex.filter((card) => card.itemIds.includes(item.id)).flatMap((card) => addedFitting(line, answers[card.id]))
    return [line, ...primerFor(item, items, line), ...fittings]
  })

  const unsold = lines.filter((l) => l.sku === null && !l.flagged)
  const noQuantity = lines.filter((l) => l.quantity === null && !unsold.includes(l))
  // A past-order note is always listed below, so its card adds no second line.
  const asked = moved.filter((card) => !card.id.startsWith('note:'))
  const unknown = lines.filter(
    (l) =>
      l.sku === null &&
      l.flagged &&
      !items.some((i) => i.id === l.key && candidates(i).length > 0) &&
      !asked.some((card) => card.itemIds.includes(l.key)),
  )
  const followUps = [
    ...asked.map((card) => `${card.ask} (you said "${card.words.join('" / "')}")`),
    ...noQuantity.map((l) => `How many of ${l.name}? (you said "${l.words}")`),
    ...unsold.map((l) => `We don't stock this: "${l.words}".`),
    ...unknown.map((l) => `Still checking: "${l.words}".`),
    ...extraction.notes.map((n) => `Not on this quote: "${n.source.quote}". We will confirm it with you.`),
  ]
  return {
    lines,
    cards,
    totalCents: lines.reduce((sum, l) => sum + (l.cents ?? 0), 0),
    followUps,
    openCount: unresolved.length + noQuantity.length + unsold.length,
  }
}

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`

export function confirmationText(quote: Quote): string {
  const priced = quote.lines.filter((l) => l.cents !== null)
  return [
    'Here is what we have. Reply if anything is missing or wrong.',
    ...priced.map((l) => `${l.quantity} x ${l.name} (${l.sku}) ${money(l.cents ?? 0)}`),
    `Total: ${money(quote.totalCents)}`,
    ...(quote.followUps.length > 0 ? ['', 'Still open, not in the total:', ...quote.followUps.map((f) => `- ${f}`)] : []),
  ].join('\n')
}
