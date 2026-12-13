import './app.css'
import { QuotePanel } from './quote/QuotePanel'
import type { Field, Item } from './types'
import { useReplay } from './useReplay'

const FIELDS = ['part', 'size', 'material', 'quantity'] as const

function Value({ name, field, unit }: { name: string; field: Field<string | number>; unit?: string | null }) {
  return (
    <td>
      <span data-testid={name} data-status={field.status}>
        {field.value ?? 'unclear'}
      </span>
      {unit && field.value !== null && <span data-testid="unit"> {unit}</span>}
    </td>
  )
}

function ItemRow({ item }: { item: Item }) {
  return (
    <tr data-testid="item" data-id={item.id}>
      {FIELDS.map((name) => (
        <Value key={name} name={name} field={item[name]} unit={name === 'quantity' ? item.quantityUnit : null} />
      ))}
      <td>
        {item.sources.map((source) => (
          <div key={source.turn} data-testid="source">
            “{source.quote}”
          </div>
        ))}
      </td>
    </tr>
  )
}

export function App() {
  const live = new URLSearchParams(window.location.search).has('live')
  const { run, captions, extraction, phase, error, start } = useReplay(live)
  const heard = extraction.items.length > 0 || extraction.notes.length > 0

  return (
    <main>
      <header>
        <h1>Plumbr</h1>
        {phase !== 'on-call' && <button onClick={() => void start()}>Replay call</button>}
        {phase !== 'ready' && <p>{phase === 'ended' ? 'Call ended' : 'On the call…'}</p>}
        {live && <p>Live mode: each turn is sent to Gemini.</p>}
        {error && <p role="alert">{error}</p>}
      </header>

      <div className="columns">
        <div className="column">
          {/* Nothing to approve until something has been heard. */}
          {heard && <QuotePanel key={run} extraction={extraction} callComplete={phase === 'ended' && error === null} />}
        </div>

        <div className="column">
          {/* Laid out bottom-up in CSS, so the box stays scrolled to the newest line. */}
          <div className="transcript">
            <ol data-testid="transcript">
              {captions.map(({ turn, text }) => (
                <li key={turn.number}>
                  <b>{turn.speaker === 'counter' ? 'Counter' : 'Contractor'}:</b> {text}
                </li>
              ))}
            </ol>
          </div>

          {phase !== 'ready' && (
            <section className="heard">
              <h2>What we heard</h2>
              {extraction.items.length === 0 ? (
                <p>Listening...</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      {[...FIELDS, 'customer said'].map((name) => (
                        <th key={name}>{name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {extraction.items.map((item) => (
                      <ItemRow key={item.id} item={item} />
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}
        </div>
      </div>
    </main>
  )
}
