// Temporary page for the quote component, until it is wired into the app.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { fixture } from './fixture'
import { QuotePanel } from './QuotePanel'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element in quote.html')

createRoot(root).render(
  <StrictMode>
    <QuotePanel extraction={fixture} callComplete />
  </StrictMode>,
)
