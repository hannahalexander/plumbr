// Plain code turns the customer's words into values. Anything not recognized stays null, never guessed.
import { words } from './words'

const PARTS: [RegExp, string][] = [
  [/\bball valves?\b/, 'ball valve'],
  [/\btees?\b/, 'tee'],
  [/\b(90s?|elbows?|ninety|nineties)\b/, '90 elbow'],
  [/\b(glue|cement)\b/, 'cement'],
  [/\bprimer\b/, 'primer'],
  [/\bpex\b/, 'PEX tubing'],
]

export function normalizePart(raw: string): string | null {
  const text = words(raw).join(' ')
  return PARTS.find(([pattern]) => pattern.test(text))?.[1] ?? null
}

export function normalizeSize(raw: string): string | null {
  const text = words(raw)
    .join(' ')
    .replace(/\binch and a (quarter|half)\b/, (_, part) => (part === 'quarter' ? '1 1/4' : '1 1/2'))
    .replace(/\bthree quarters?\b/, '3/4')
    .replace(/\bhalf\b/, '1/2')
    .replace(/\b(inch|inches|in)\b/g, '')
    .trim()
  return /^(\d+ \d\/\d|\d\/\d|\d+)$/.test(text) ? text : null
}

// "couple" and "some" are left out on purpose: they become a question.
const QUANTITIES: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, twenty: 20, fifty: 50, hundred: 100,
  'half dozen': 6, 'a half dozen': 6, 'half a dozen': 6, dozen: 12, 'a dozen': 12,
}

const FEET = / (feet|foot|ft)$/

// null means the quantity is a count.
export const quantityUnit = (raw: string | null) => (raw !== null && FEET.test(words(raw).join(' ')) ? 'ft' : null)

export function normalizeQuantity(raw: string): number | null {
  const text = words(raw).join(' ').replace(FEET, '')
  return /^\d+$/.test(text) ? Number(text) : (QUANTITIES[text] ?? null)
}

// White and black mean a material only for drain fittings (design doc, "That drain white or black?").
export function normalizeMaterial(raw: string, part: string | null): string | null {
  const text = words(raw).join(' ')
  const fitting = part === 'tee' || part === '90 elbow'
  if (fitting && text === 'white') return 'PVC'
  if (fitting && text === 'black') return 'ABS'
  const named: Record<string, string> = { abs: 'ABS', pvc: 'PVC', cpvc: 'CPVC', pex: 'PEX', copper: 'copper', brass: 'brass' }
  return named[text] ?? null
}
