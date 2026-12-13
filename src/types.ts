// unclear: no usable value. heard: the customer said it.
// confirmed: the counter person tapped it on an Ask-now card.
export type FieldStatus = "unclear" | "heard" | "confirmed";

export interface Field<T> {
  raw: string | null;   // the customer's words, e.g. "half dozen"
  value: T | null;      // normalized by code, null if unclear
  status: FieldStatus;
}

export interface SourceRef {
  turn: number;
  quote: string;        // the customer's exact words
}

export interface Item {
  id: string;           // stable across corrections
  part: Field<string>;  // "tee", "90 elbow", "cement"
  size: Field<string>;  // "2", "1/2", "1 1/4"
  material: Field<string>;
  quantity: Field<number>;
  quantityUnit: string | null; // "ft", filled by code from quantity.raw; null means a count
  sources: SourceRef[]; // more than one when corrected
}

export interface CallNote {
  kind: "past-order-reference";
  source: SourceRef;
}

export interface Extraction {
  items: Item[];
  notes: CallNote[];
}
