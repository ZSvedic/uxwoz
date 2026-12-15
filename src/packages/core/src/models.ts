// The six screen models and the background model that files and fixes, all through OpenRouter, with their call
// settings as measured in spec/ui-generation.md; the labels of the models no longer offered. Also runs in the
// browser (Info's model label): no imports.

export type ModelId = 'gpt-6.1-terra-screens' | 'gpt-6.2-sol' | 'gemini-4-hydrogen' | 'claude-sonnet-5.5' | 'claude-haiku-5.5' | 'deepseek-v4.1-flash' | 'gpt-6.1-terra'

export interface ModelConfig {
  id: ModelId
  label: string
  /** 'openai': the archived direct client in providers.ts; no model uses it now. */
  provider: 'openrouter' | 'openai'
  model: string
  /** OpenRouter only: the one upstream we allow, no fallbacks. */
  providerOrder?: string[]
  /** OpenAI only. */
  serviceTier?: string
  reasoning: Record<string, unknown>
  /** A call's max tokens when the call names none (else 8,000). */
  maxTokens?: number
  /** USD per 1M tokens, for providers that do not report billed cost (the 'openai' client). */
  pricePerMTok?: { input: number; cachedInput: number; output: number }
  /** True when the cost shown is our estimate rather than the billed amount. */
  costEstimated: boolean
  /** Runs in the background (filing); never offered as a screen model. */
  background?: true
}

// The screen models in the chooser's order, with the settings the design benchmark measured (2026-12-08, and round 4
// on 2026-12-09). Terra is here twice, both through OpenRouter and OpenAI's own upstream: as a screen model, the way
// the benchmark called it, and as the background model that files and fixes (its own id, so stored versions keep
// theirs; it went straight to OpenAI until XWZ033). Every model is OpenRouter's, so the app needs one key. DeepSeek V4.1 Flash is the one
// open-weight model, as round 5 measured it (2026-12-09): one host, Nebius, and none of its paid speed tiers.
export const MODELS: Record<ModelId, ModelConfig> = {
  'gpt-6.1-terra-screens': { id: 'gpt-6.1-terra-screens', label: 'GPT-6.1 Terra', provider: 'openrouter', model: 'openai/gpt-6.1-terra', providerOrder: ['openai'],
    reasoning: { effort: 'low' }, maxTokens: 16_000, costEstimated: false },
  'gpt-6.2-sol': { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol', provider: 'openrouter', model: 'openai/gpt-6.2-sol', providerOrder: ['openai'],
    reasoning: { effort: 'low' }, maxTokens: 16_000, costEstimated: false },
  'gemini-4-hydrogen': { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', provider: 'openrouter', model: 'google/gemini-4-hydrogen',
    reasoning: { effort: 'minimal' }, maxTokens: 16_000, costEstimated: false },
  'claude-sonnet-5.5': { id: 'claude-sonnet-5.5', label: 'Claude Sonnet 5.5', provider: 'openrouter', model: 'anthropic/claude-sonnet-5.5', providerOrder: ['anthropic'],
    reasoning: { effort: 'minimal' }, maxTokens: 16_000, costEstimated: false },
  'claude-haiku-5.5': { id: 'claude-haiku-5.5', label: 'Claude Haiku 5.5', provider: 'openrouter', model: 'anthropic/claude-haiku-5.5', providerOrder: ['anthropic'],
    reasoning: { enabled: false }, costEstimated: false },
  'deepseek-v4.1-flash': { id: 'deepseek-v4.1-flash', label: 'DeepSeek V4.1 Flash', provider: 'openrouter', model: 'deepseek/deepseek-v4.1-flash-1017', providerOrder: ['nebius/fp4'],
    reasoning: { effort: 'low' }, maxTokens: 16_000, costEstimated: false },
  'gpt-6.1-terra': { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra', provider: 'openrouter', model: 'openai/gpt-6.1-terra', providerOrder: ['openai'],
    reasoning: { effort: 'low' }, costEstimated: false, background: true },
}

/** Models no longer offered: a stored version keeps its id, and Info shows this label. */
export const RETIRED_LABELS: Record<string, string> = {
  'gpt-6-luna-fast': 'GPT-6 Luna (fast)',
  'gpt-6.1-sol-ultrafast': 'GPT-6.1 Sol Ultrafast',
}

/** A retired model's id: a tab left open across a release still sends it, and it reads as DEFAULT_MODEL. */
export const isRetired = (v: unknown): v is string => typeof v === 'string' && Object.hasOwn(RETIRED_LABELS, v)

/** A stored version's model as a person reads it: the model's label, a retired one's, else the id. */
export const modelLabel = (id: string): string => (Object.hasOwn(MODELS, id) ? MODELS[id as ModelId].label : Object.hasOwn(RETIRED_LABELS, id) ? RETIRED_LABELS[id]! : id)

/** The model that files each decision into the boxes (the paper test's only pass). */
export const FILING_MODEL: ModelId = 'gpt-6.1-terra'

export const DEFAULT_MODEL: ModelId = 'gpt-6.1-terra-screens'

/** A model the user may pick for screens. */
export const isModelId = (v: unknown): v is ModelId => typeof v === 'string' && Object.hasOwn(MODELS, v) && !MODELS[v as ModelId].background
