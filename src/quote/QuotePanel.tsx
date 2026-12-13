import { useState } from 'react'
import type { Extraction } from '../types'
import { buildQuote, confirmationText, money, type Answers, type Line } from './quote'
import './quote.css'

function QuoteLine({ line }: { line: Line }) {
  return (
    <li aria-label={line.name}>
      <q>{line.words}</q>
      <div>
        {line.quantity === null ? <mark>qty?</mark> : `${line.quantity} x`} {line.name}
        {line.sku !== null && ` (${line.sku})`} {line.cents !== null && money(line.cents)}
        {line.sku === null && !line.flagged && <strong> Not stocked</strong>}
      </div>
      {line.flagged ? <span aria-label="Flagged">⚑</span> : <small>{line.reason}</small>}
    </li>
  )
}

// callComplete: the whole call has been heard. Before that, later words can still change the quote.
export function QuotePanel({ extraction, callComplete }: { extraction: Extraction; callComplete: boolean }) {
  const [answers, setAnswers] = useState<Answers>({})
  const [sent, setSent] = useState<string | null>(null)
  const quote = buildQuote(extraction, answers)
  const text = confirmationText(quote)

  return (
    <div className="quote">
      {sent === null && (
        <section aria-label="Ask now">
          {quote.cards.map((card) => (
            <article key={card.id} aria-label={card.ask}>
              {card.words.map((words, i) => (
                <q key={i}>{words}</q>
              ))}
              <p>{card.why}</p>
              <h3>{card.ask}</h3>
              {card.choices.map((choice) => (
                <button key={choice.label} onClick={() => setAnswers((current) => ({ ...current, [card.id]: choice.answer }))}>
                  {choice.label}
                  {choice.heard && ' (heard)'}
                </button>
              ))}
            </article>
          ))}
        </section>
      )}
      <section aria-label="Quote">
        <ul>
          {quote.lines.map((line) => (
            <QuoteLine key={line.key} line={line} />
          ))}
        </ul>
        <p>Total: {money(quote.totalCents)}</p>
      </section>
      {sent === null ? (
        <button disabled={!callComplete || quote.cards.length > 0} onClick={() => setSent(text)}>
          Approve + send{quote.openCount > 0 && ` (${quote.openCount} open)`}
        </button>
      ) : (
        <section aria-label="Confirmation text">
          <pre>{sent}</pre>
        </section>
      )}
    </div>
  )
}
