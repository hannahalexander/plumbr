import type { Field, Item } from './types'
import { useReplay } from './useReplay'

const FIELDS = ['part', 'size', 'material', 'quantity'] as const

function Value({ name, field, unit }: { name: string; field: Field<string | number>; unit?: string | null }) {
  return (
    <td>
      <span data-testid={name} data-status={field.status}>
        {field.value ?? 'unclear'}
      </span>
      {unit && <span data-testid="unit"> {unit}</span>}
      {field.raw !== null && <small> “{field.raw}”</small>}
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
          <div key={source.turn} data-testid="source">“{source.quote}”</div>
        ))}
      </td>
    </tr>
  )
}

export function App() {
  const live = new URLSearchParams(window.location.search).has('live')
  const { captions, extraction, phase, error, start } = useReplay(live)

  return (
    <main>
      <h1>Plumbr</h1>
      {phase === 'ready' ? (
        <button onClick={() => void start()}>Replay call</button>
      ) : (
        <p>{phase === 'ended' ? 'Call ended' : 'On the call…'}</p>
      )}
      {live && <p>Live mode: each turn is sent to Gemini.</p>}
      {error && <p role="alert">{error}</p>}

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

      {extraction.notes.map((note) => (
        <p key={`${note.source.turn}-${note.source.quote}`} data-testid="note">
          Past order mentioned, check by hand: “{note.source.quote}”
        </p>
      ))}

      <ol data-testid="transcript">
        {captions.map(({ turn, text }) => (
          <li key={turn.number}>
            <b>{turn.speaker === 'counter' ? 'Counter' : 'Contractor'}:</b> {text}
          </li>
        ))}
      </ol>
    </main>
  )
}
