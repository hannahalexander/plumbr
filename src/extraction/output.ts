// What the model returns for one turn, validated. Fixtures store exactly this.
export interface ModelField {
  raw: string | null
  status: 'unclear' | 'heard'
}

export interface ModelItem {
  id: string | null
  quote: string
  part: ModelField | null
  size: ModelField | null
  material: ModelField | null
  quantity: ModelField | null
}

export interface ModelOutput {
  items: ModelItem[]
  notes: { quote: string }[]
}

function record(value: unknown, where: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${where} is not an object.`)
  return value as Record<string, unknown>
}

function list(value: unknown, where: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${where} is not a list.`)
  return value
}

function string(value: unknown, where: string): string {
  if (typeof value !== 'string') throw new Error(`${where} is not a string.`)
  return value
}

const stringOrNull = (value: unknown, where: string) => (value === null || value === undefined ? null : string(value, where))

function field(value: unknown, where: string): ModelField | null {
  if (value === null || value === undefined) return null
  const { raw, status } = record(value, where)
  if (status !== 'unclear' && status !== 'heard') throw new Error(`${where} has status ${String(status)}.`)
  return { raw: stringOrNull(raw, `${where}.raw`), status }
}

export function parseModelOutput(value: unknown): ModelOutput {
  const output = record(value, 'Model output')
  return {
    items: list(output.items, 'items').map((entry) => {
      const item = record(entry, 'item')
      return {
        id: stringOrNull(item.id, 'item.id'),
        quote: string(item.quote, 'item.quote'),
        part: field(item.part, 'item.part'),
        size: field(item.size, 'item.size'),
        material: field(item.material, 'item.material'),
        quantity: field(item.quantity, 'item.quantity'),
      }
    }),
    notes: list(output.notes, 'notes').map((entry) => ({ quote: string(record(entry, 'note').quote, 'note.quote') })),
  }
}
