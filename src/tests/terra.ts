// The background model (filing, the fixer) as fake providers answer it. It goes through OpenRouter and asks for the
// same upstream model as the default screen model, so its request is told apart by its user message's last words.
import { FILING_MODEL, MODELS } from '@uxwoz/core'

/** A request's user message (OpenRouter's Chat Completions body). */
export const userOf = (init?: RequestInit): string => JSON.parse(String(init?.body ?? '{}')).messages?.[1]?.content ?? ''

/** Whether a request is filing's or a fixer's visit. */
export const isTerra = (init?: RequestInit): boolean => {
  const user = userOf(init)
  return user.endsWith('File what this decision settles.') || user.endsWith('Visit the paper as the overnight fixer.')
}

/** Whether a request is a fixer's visit. */
export const isVisit = (init?: RequestInit): boolean => userOf(init).endsWith('Visit the paper as the overnight fixer.')

/** Terra's whole reply, in OpenRouter's stream format, with its billed cost. */
export const terraBody = (text: string, cost = 0.0002) => `data: ${JSON.stringify({ model: MODELS[FILING_MODEL].model, choices: [{ delta: { content: text }, finish_reason: 'stop' }],
  usage: { prompt_tokens: 100, completion_tokens: 10, cost } })}\n\ndata: [DONE]\n\n`
export const terraReply = (text: string, cost?: number) => new Response(terraBody(text, cost))
