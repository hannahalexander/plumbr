// Hand-written from call 05 (05_the_hard_one.transcript.json), as it stands at hang-up.
// Turns are numbered from 1.
import type { Extraction } from '../types'

export const fixture: Extraction = {
  items: [
    {
      id: 'item-1',
      part: { raw: 'tees', value: 'tee', status: 'heard' },
      size: { raw: '2-inch', value: '2', status: 'heard' },
      material: { raw: 'White', value: 'PVC', status: 'heard' },
      quantity: { raw: 'couple', value: null, status: 'unclear' },
      quantityUnit: null,
      sources: [
        { turn: 2, quote: '2-inch drain stuff, couple tees' },
        { turn: 4, quote: 'White' },
      ],
    },
    {
      id: 'item-3',
      part: { raw: 'glue', value: 'cement', status: 'heard' },
      size: { raw: null, value: null, status: 'unclear' },
      material: { raw: 'abs', value: 'ABS', status: 'heard' },
      quantity: { raw: null, value: null, status: 'unclear' },
      quantityUnit: null,
      sources: [{ turn: 2, quote: 'glue for abs' }],
    },
    {
      id: 'item-4',
      part: { raw: 'pex', value: 'PEX tubing', status: 'heard' },
      size: { raw: '3/4', value: '3/4', status: 'heard' },
      material: { raw: 'pex', value: 'PEX', status: 'heard' },
      quantity: { raw: '50 feet', value: 50, status: 'heard' },
      quantityUnit: 'ft',
      sources: [{ turn: 6, quote: '3/4 pex, 50 feet' }],
    },
    {
      id: 'item-5',
      part: { raw: '90s', value: '90 elbow', status: 'heard' },
      size: { raw: '1/2', value: '1/2', status: 'heard' },
      material: { raw: null, value: null, status: 'unclear' },
      quantity: { raw: 'eight', value: 8, status: 'heard' },
      quantityUnit: null,
      sources: [
        { turn: 9, quote: 'half dozen 1/2 90s' },
        { turn: 13, quote: 'make those 1/2 90s eight' },
      ],
    },
    {
      id: 'item-6',
      part: { raw: 'ball valve', value: 'ball valve', status: 'heard' },
      size: { raw: '1 1/4', value: '1 1/4', status: 'heard' },
      material: { raw: null, value: null, status: 'unclear' },
      quantity: { raw: 'a', value: 1, status: 'heard' },
      quantityUnit: null,
      sources: [{ turn: 12, quote: 'a 1 1/4 ball valve' }],
    },
    // Not from call 05: invented so the page shows the unknown-item card.
    {
      id: 'item-7',
      part: { raw: 'flapper', value: null, status: 'unclear' },
      size: { raw: null, value: null, status: 'unclear' },
      material: { raw: null, value: null, status: 'unclear' },
      quantity: { raw: 'a', value: 1, status: 'heard' },
      quantityUnit: null,
      sources: [{ turn: 16, quote: 'a flapper' }],
    },
  ],
  notes: [
    {
      kind: 'past-order-reference',
      source: { turn: 2, quote: 'same as last time for the Henderson job' },
    },
  ],
}
