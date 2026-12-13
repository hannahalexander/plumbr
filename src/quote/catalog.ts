import csv from '../../data/products.csv?raw'

export interface Product {
  sku: string
  description: string
  category: string
  size: string // "1/2", "1 1/4"
  materials: string[] // empty when the catalog does not say
  cents: number
  unit: string
  feet: number | null // length of one coil or stick
}

const HEADER = 'sku,description,brand,category,size,unit,price,in_stock'

function materialsOf(description: string, category: string): string[] {
  if (category.startsWith('Copper')) return ['copper']
  if (category.startsWith('PVC')) return ['PVC']
  if (category === 'PEX') return ['PEX']
  if (category === 'Push Fittings') return ['SharkBite']
  if (category === 'Chemicals') return ['ABS', 'CPVC', 'PVC'].filter((m) => new RegExp(`\\b${m}\\b`).test(description))
  return []
}

function parse(text: string): Product[] {
  const [header, ...rows] = text.trim().split(/\r?\n/)
  if (header !== HEADER) throw new Error(`products.csv has an unexpected header: ${header}`)
  return rows.map((row) => {
    // The file has no quoted fields: a " is an inch mark.
    const cells = row.split(',')
    if (cells.length !== 8) throw new Error(`products.csv row does not have 8 columns: ${row}`)
    const [sku, description, , category, size, unit, price] = cells
    const cents = Math.round(Number(price) * 100)
    if (!Number.isFinite(cents)) throw new Error(`products.csv has a bad price for ${sku}: ${price}`)
    const feet = unit.match(/\((\d+) ft /)
    return {
      sku,
      description,
      category,
      size: size.replaceAll('"', '').replace('-', ' '),
      materials: materialsOf(description, category),
      cents,
      unit,
      feet: feet ? Number(feet[1]) : null,
    }
  })
}

export const catalog = parse(csv)

export function product(sku: string): Product {
  const found = catalog.find((p) => p.sku === sku)
  if (!found) throw new Error(`${sku} is not in products.csv.`)
  return found
}
