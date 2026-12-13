import type { Turn } from '../transcript'
import type { Extraction } from '../types'

const nullable = (schema: object) => ({ ...schema, nullable: true })
const STRING = { type: 'STRING' }
const object = (properties: Record<string, object>) => ({ type: 'OBJECT', properties, required: Object.keys(properties) })
const FIELD = nullable(object({ raw: nullable(STRING), status: { type: 'STRING', enum: ['unclear', 'heard'] } }))

const RESPONSE_SCHEMA = object({
  items: {
    type: 'ARRAY',
    items: object({ id: nullable(STRING), quote: STRING, part: FIELD, size: FIELD, material: FIELD, quantity: FIELD }),
  },
  notes: { type: 'ARRAY', items: object({ quote: STRING }) },
})

const INSTRUCTIONS = `You turn a plumbing supply phone order into items. You get the call so far, the items
already on the order, and the contractor's newest turn. Report only what that newest turn adds or changes.

items: one entry per item that the newest turn adds or changes.
- id: the id of the existing item being changed, or null for a new item. A correction, or an answer to the
  counter person's question, changes existing items. Never add a second entry for something already listed.
- quote: the shortest run of words, copied exactly from the newest turn, that contains every raw value in the entry.
- part, size, material, quantity: null when this turn does not add or change that field. Otherwise raw is copied
  exactly from the newest turn. For part, raw is only the noun naming the thing. status is "heard" when the
  contractor gave a usable value, and "unclear" when the wording is vague.
- Never guess, infer, or carry a value from one item to another. Do not turn words into numbers or codes.
- When a general description covers specific parts named with it, make items only for the specific parts,
  and give each one what the description says about them.

notes: one entry, with its exact quote, for each reference in the newest turn to a past order, such as asking for
the same thing as an earlier job. Such a reference is never an item.`

export function buildRequest(current: Extraction, history: Turn[], turn: Turn) {
  const items = current.items.map(({ id, part, size, material, quantity }) => ({
    id,
    part: part.raw,
    size: size.raw,
    material: material.raw,
    quantity: quantity.raw,
  }))
  const call = history.map((t) => `${t.speaker}: ${t.text}`).join('\n')
  const text = `${INSTRUCTIONS}

Call so far:
${call}

Items on the order:
${JSON.stringify(items)}

Newest contractor turn:
${turn.text}`
  return {
    contents: [{ parts: [{ text }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      // Thinking off. The proxy pins only the model, so the request has to enforce this.
      thinkingConfig: { thinkingBudget: 0 },
    },
  }
}
