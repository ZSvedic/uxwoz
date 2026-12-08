// The design benchmark's settings (process/plans/2026-12-08-design-benchmark.md, The settings of round 1): one
// OpenRouter entry each, no speed tier. The thinking values are the ones OpenRouter accepted with
// require_parameters on 2026-12-08; `bun scripts/bench/draw.ts --probe` checks them again.
//
// A new setting is a new row: a new id, its family (settings of one family draw one after another), and the rest.
// `--settings id,id` picks rows by id. Probe a new row before drawing with it.

import type { ModelConfig, ModelId } from '@uxwoz/core'

export interface Setting {
  id: string
  family: 'anthropic' | 'openai' | 'google'
  /** OpenRouter's model id. */
  model: string
  /** The one upstream allowed; none where OpenRouter has one only. */
  providerOrder?: string[]
  reasoning: Record<string, unknown>
  /** The reply length the system prompt asks for. */
  chars: number
  deadlineMs: number
  maxTokens: number
  /** USD per 1M tokens, at or above the list price: a call's worst case is reserved with it. */
  usdPerMTok: { input: number; output: number }
  /** Rows of round 2 or 3 are drawn only when `--settings` names them; no round is round 1. */
  round?: 2 | 3
  /** Whole lines put into the system prompt after its width line (`hintsPrompt` in core's generate.ts). */
  hints?: string[]
}

/** Three lines from the judges' most common reasons, for round 3. */
export const HINTS = [
  "- Put the screen's main action and its most important content in the first view: the top of the screen, within the device's height.",
  '- Every screen except Home has a control that goes back, near its top.',
  '- On a laptop or a monitor, use the width: two or more columns where the content fits.',
]

// prettier-ignore
export const SETTINGS: Setting[] = [
  { id: 'haiku',       family: 'anthropic', model: 'anthropic/claude-haiku-5.5',  providerOrder: ['anthropic'], reasoning: { enabled: false },   chars: 2500, deadlineMs: 60_000,  maxTokens: 8000,   usdPerMTok: { input: 1, output: 5 } },
  { id: 'haiku-6k',    family: 'anthropic', model: 'anthropic/claude-haiku-5.5',  providerOrder: ['anthropic'], reasoning: { enabled: false },   chars: 6000, deadlineMs: 60_000,  maxTokens: 8000,   usdPerMTok: { input: 1, output: 5 } },
  { id: 'haiku-think', family: 'anthropic', model: 'anthropic/claude-haiku-5.5',  providerOrder: ['anthropic'], reasoning: { effort: 'low' },    chars: 2500, deadlineMs: 60_000,  maxTokens: 16000,  usdPerMTok: { input: 1, output: 5 } },
  { id: 'luna',        family: 'openai',    model: 'openai/gpt-6-luna',           providerOrder: ['openai'],    reasoning: { effort: 'none' },   chars: 2500, deadlineMs: 60_000,  maxTokens: 8000,   usdPerMTok: { input: 0.2, output: 1 } },
  { id: 'sol61',       family: 'openai',    model: 'openai/gpt-6.1-sol',          providerOrder: ['openai'],    reasoning: { effort: 'low' },    chars: 2500, deadlineMs: 60_000,  maxTokens: 16000,  usdPerMTok: { input: 2, output: 10 } },
  { id: 'sol62',       family: 'openai',    model: 'openai/gpt-6.2-sol',          providerOrder: ['openai'],    reasoning: { effort: 'low' },    chars: 2500, deadlineMs: 60_000,  maxTokens: 16000,  usdPerMTok: { input: 3, output: 15 } },
  { id: 'hydrogen',    family: 'google',    model: 'google/gemini-4-hydrogen',                                  reasoning: { effort: 'minimal' }, chars: 2500, deadlineMs: 60_000,  maxTokens: 16000,  usdPerMTok: { input: 2, output: 10 } },
  { id: 'sonnet',      family: 'anthropic', model: 'anthropic/claude-sonnet-5.5', providerOrder: ['anthropic'], reasoning: { effort: 'minimal' }, chars: 2500, deadlineMs: 60_000,  maxTokens: 16000,  usdPerMTok: { input: 2, output: 10 } },
  { id: 'flash',       family: 'google',    model: 'google/gemini-3.8-flash',                                   reasoning: { effort: 'minimal' }, chars: 2500, deadlineMs: 60_000,  maxTokens: 16000,  usdPerMTok: { input: 0.5, output: 3 } },
  // High thinking takes 80% of max_tokens at OpenRouter: 25,000 leaves 20,000 to think and 5,000 for the reply.
  { id: 'ceiling',     family: 'anthropic', model: 'anthropic/claude-sonnet-5.5', providerOrder: ['anthropic'], reasoning: { effort: 'high' },   chars: 8000, deadlineMs: 180_000, maxTokens: 25_000, usdPerMTok: { input: 2, output: 10 } },
  // Round 2: other thinking levels of the same models, and Terra; accepted by OpenRouter with require_parameters on 2026-12-08.
  { id: 'sol62-min',   family: 'openai',    model: 'openai/gpt-6.2-sol',          providerOrder: ['openai'],    reasoning: { effort: 'minimal' }, chars: 2500, deadlineMs: 60_000,  maxTokens: 16000,  usdPerMTok: { input: 3, output: 15 }, round: 2 },
  { id: 'sol62-med',   family: 'openai',    model: 'openai/gpt-6.2-sol',          providerOrder: ['openai'],    reasoning: { effort: 'medium' }, chars: 2500, deadlineMs: 60_000,  maxTokens: 16000,  usdPerMTok: { input: 3, output: 15 }, round: 2 },
  { id: 'haiku-high',  family: 'anthropic', model: 'anthropic/claude-haiku-5.5',  providerOrder: ['anthropic'], reasoning: { effort: 'high' },   chars: 2500, deadlineMs: 60_000,  maxTokens: 20_000, usdPerMTok: { input: 1, output: 5 }, round: 2 },
  { id: 'terra',       family: 'openai',    model: 'openai/gpt-6.1-terra',        providerOrder: ['openai'],    reasoning: { effort: 'low' },    chars: 2500, deadlineMs: 60_000,  maxTokens: 16000,  usdPerMTok: { input: 1, output: 5 }, round: 2 },
]
// Round 3: haiku and sol62 with HINTS in the system prompt.
SETTINGS.push(
  { ...SETTINGS.find((s) => s.id === 'haiku')!, id: 'haiku-hints', round: 3, hints: HINTS },
  { ...SETTINGS.find((s) => s.id === 'sol62')!, id: 'sol62-hints', round: 3, hints: HINTS },
)

/** Round 1's ten: what draw.ts draws and probes when `--settings` names none. */
export const ROUND1 = SETTINGS.filter((s) => !s.round)

/** A setting as the engine's model: its id stands where a ModelId does (see `Bench` in core's providers.ts). */
export const configFor = (s: Setting): ModelConfig => ({
  id: s.id as ModelId, label: s.id, provider: 'openrouter', model: s.model, ...(s.providerOrder && { providerOrder: [...s.providerOrder] }),
  reasoning: s.reasoning, costEstimated: false,
})

/** The input a call may send at most, in tokens: the system prompt and a full paper. */
export const WORST_INPUT_TOKENS = 20_000

/** What a call of `s` may cost at most, with `maxTokens` out. */
export const worstUsd = (s: Setting, maxTokens = s.maxTokens) => (WORST_INPUT_TOKENS * s.usdPerMTok.input + maxTokens * s.usdPerMTok.output) / 1e6

export const settingOf = (id: string) => SETTINGS.find((s) => s.id === id)
