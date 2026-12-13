import type { Turn } from '../transcript'
import type { Extraction } from '../types'
import { parseModelOutput, type ModelOutput } from './output'
import { buildRequest } from './request'

export class GeminiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

interface GeminiResponse {
  candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[]
}

export async function extractTurn(endpoint: string, current: Extraction, history: Turn[], turn: Turn): Promise<ModelOutput> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildRequest(current, history, turn)),
  })
  // A failed proxy request can have an empty or non-JSON body, so check the status before parsing.
  if (!response.ok) throw new GeminiError(response.status, `Gemini ${response.status}: ${await response.text()}`)
  const body = (await response.json()) as GeminiResponse
  const candidate = body.candidates?.[0]
  if (candidate?.finishReason !== 'STOP') throw new Error(`Gemini stopped early: ${candidate?.finishReason ?? 'no candidate'}`)
  const text = (candidate.content?.parts ?? []).map((part) => (part.thought ? '' : (part.text ?? ''))).join('')
  return parseModelOutput(JSON.parse(text))
}
