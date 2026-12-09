// The design benchmark's settings (process/plans/2026-12-08-design-benchmark.md): one OpenRouter entry each, no
// speed tier. The thinking values are the ones OpenRouter accepted with require_parameters on 2026-12-08;
// `bun scripts/bench/draw.ts --probe` checks them again. The rows that lost in run r1 are gone
// (process/plans/2026-12-09-sol-default-and-clean.md, Step 4); its records still name them, and the readers take them.
//
// A new setting is a new row: a new id, its family (settings of one family draw one after another), and the rest.
// `--settings id,id` picks rows by id; with none, draw.ts draws them all. Probe a new row before drawing with it.

import type { ModelConfig, ModelId } from '@uxwoz/core'

export interface Setting {
  id: string
  family: 'anthropic' | 'openai' | 'google'
  /** OpenRouter's model id. */
  model: string
  /** The one upstream allowed; none where OpenRouter has one only. */
  providerOrder?: string[]
  reasoning: Record<string, unknown>
  deadlineMs: number
  maxTokens: number
  /** USD per 1M tokens, at or above the list price: a call's worst case is reserved with it. */
  usdPerMTok: { input: number; output: number }
}

// prettier-ignore
export const SETTINGS: Setting[] = [
  { id: 'haiku',    family: 'anthropic', model: 'anthropic/claude-haiku-5.5',  providerOrder: ['anthropic'], reasoning: { enabled: false },    deadlineMs: 60_000, maxTokens: 8000,  usdPerMTok: { input: 1, output: 5 } },
  { id: 'sol62',    family: 'openai',    model: 'openai/gpt-6.2-sol',          providerOrder: ['openai'],    reasoning: { effort: 'low' },     deadlineMs: 60_000, maxTokens: 16000, usdPerMTok: { input: 3, output: 15 } },
  { id: 'hydrogen', family: 'google',    model: 'google/gemini-4-hydrogen',                                  reasoning: { effort: 'minimal' }, deadlineMs: 60_000, maxTokens: 16000, usdPerMTok: { input: 2, output: 10 } },
  { id: 'sonnet',   family: 'anthropic', model: 'anthropic/claude-sonnet-5.5', providerOrder: ['anthropic'], reasoning: { effort: 'minimal' }, deadlineMs: 60_000, maxTokens: 16000, usdPerMTok: { input: 2, output: 10 } },
  { id: 'flash',    family: 'google',    model: 'google/gemini-3.8-flash',                                   reasoning: { effort: 'minimal' }, deadlineMs: 60_000, maxTokens: 16000, usdPerMTok: { input: 0.5, output: 3 } },
  { id: 'terra',    family: 'openai',    model: 'openai/gpt-6.1-terra',        providerOrder: ['openai'],    reasoning: { effort: 'low' },     deadlineMs: 60_000, maxTokens: 16000, usdPerMTok: { input: 1, output: 5 } },
]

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
