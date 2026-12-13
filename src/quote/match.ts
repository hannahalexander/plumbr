// Plain code, no model: an item is looked up by part, size, and material.
import type { Item } from '../types'
import { catalog, type Product } from './catalog'

const PARTS: Record<string, { is: (p: Product) => boolean; sized: boolean }> = {
  tee: { is: (p) => p.category.endsWith('Fittings') && /\bTEE\b/.test(p.description), sized: true },
  '90 elbow': { is: (p) => p.category.endsWith('Fittings') && /\b90\b|\b1\/4 BEND\b/.test(p.description), sized: true },
  'ball valve': { is: (p) => /\bBALL VALVE\b/.test(p.description), sized: true },
  'PEX tubing': { is: (p) => /\bPEX-A TUBING\b/.test(p.description), sized: true },
  cement: { is: (p) => /\bCEMENT\b/.test(p.description), sized: false },
  primer: { is: (p) => /\bPRIMER\b/.test(p.description), sized: false },
}

const partRule = (value: string | null) =>
  value !== null && Object.prototype.hasOwnProperty.call(PARTS, value) ? PARTS[value] : undefined

// The catalog entries the customer's words allow. More than one is a question, none is not stocked.
export function candidates(item: Item): Product[] {
  const part = partRule(item.part.value)
  if (!part) return []
  const size = item.size.value
  const material = item.material.value
  const found = catalog.filter(
    (p) =>
      part.is(p) &&
      (!part.sized || size === null || p.size === size) &&
      (material === null || p.materials.length === 0 || p.materials.includes(material)),
  )
  // A part made only for the named material beats an all-purpose one.
  const dedicated = found.filter((p) => p.materials.length === 1 && p.materials[0] === material)
  return dedicated.length > 0 ? dedicated : found
}

export const knownPart = (item: Item) => partRule(item.part.value) !== undefined

// A sized part with no size is never filled in from the only entry there is.
export const needsSize = (item: Item) => partRule(item.part.value)?.sized === true && item.size.value === null

export function reason(item: Item, match: Product): string {
  const said = [item.size.raw, item.material.raw, item.part.raw].filter((raw) => raw !== null)
  const quoted = [...new Set(said)].map((raw) => `"${raw}"`).join(', ')
  const tapped = item.material.status === 'confirmed' ? ` Confirmed ${item.material.value} on the call.` : ''
  // "PEX tubing" already names its material, so it is not said twice.
  const material = match.materials.length === 1 ? match.materials[0] : null
  const made = material !== null && !item.part.value?.startsWith(`${material} `) ? `${material} ` : ''
  const size = partRule(item.part.value)?.sized ? `${match.size}" ` : ''
  const coil =
    item.quantityUnit === 'ft' && match.feet !== null
      ? ` You asked for "${item.quantity.raw}"; it comes in ${match.feet} ft lengths.`
      : ''
  return `You said ${quoted}: ${size}${made}${item.part.value} from our catalog.${tapped}${coil}`
}

// How many of the product to sell, or null when the words do not settle it.
export function units(item: Item, match: Product): number | null {
  const { value } = item.quantity
  if (value === null) return null
  if (item.quantityUnit === null) return value
  if (item.quantityUnit === 'ft' && match.feet !== null) return Math.ceil(value / match.feet)
  return null
}
