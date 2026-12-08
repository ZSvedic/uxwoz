// One screen generation: stream the model's fragment, then report what it cost and who served it.

import type { Version } from './cache.ts'
import { extractFragment, screenIdea, screenName } from './frame.ts'
import type { Device } from './frame.ts'
import type { ModelId } from './models.ts'
import { SYSTEM_PROMPT, WARMUP_REQUEST } from './prompt.ts'
import { ProviderError, configOf, ioOf, streamModel, type Bench, type Io, type Recorded } from './providers.ts'

/** A slower screen is useless, and keep-alive comments can stall a stream, so this is an overall deadline. */
const DEADLINE_MS = 20_000

/** The words of the system prompt that set the reply's length. */
export const LENGTH_WORDS = 'keep the whole reply under about 2,500 characters'

/** The system prompt asking for a reply under about `chars` characters (the benchmark's option); 2,500 is the prompt as it is. */
export function lengthPrompt(chars: number, system = SYSTEM_PROMPT): string {
  if (!system.includes(LENGTH_WORDS)) throw new Error(`the system prompt has no "${LENGTH_WORDS}" to change`)
  if (!Number.isInteger(chars) || chars < 100) throw new Error(`no reply length ${chars}`)
  return system.replace(LENGTH_WORDS, `keep the whole reply under about ${chars.toLocaleString('en-US')} characters`)
}

/** The line of the system prompt the benchmark's hints follow. */
export const HINTS_AFTER = "- The screen fills the device's width: set no width on the page."

/** The system prompt with `hints`, whole lines, right after HINTS_AFTER (the benchmark's option); no hints is the prompt as it is. */
export function hintsPrompt(hints: string[], system = SYSTEM_PROMPT): string {
  const lines = system.split('\n'), at = lines.indexOf(HINTS_AFTER)
  if (lines.filter((l) => l === HINTS_AFTER).length !== 1) throw new Error(`the system prompt has not exactly one line "${HINTS_AFTER}"`)
  if (hints.some((h) => !h.trim() || h.includes('\n'))) throw new Error('a hint is one line of text')
  return [...lines.slice(0, at + 1), ...hints, ...lines.slice(at + 1)].join('\n')
}

/** The system prompt a screen call sends: the app's, or with the benchmark's length and hints. */
export function benchPrompt(bench?: Bench): string {
  let system = SYSTEM_PROMPT
  if (bench?.chars) system = lengthPrompt(bench.chars, system)
  if (bench?.hints?.length) system = hintsPrompt(bench.hints, system)
  return system
}

interface GenerateOptions extends Io {
  /** The user message: the paper and the job (drawRequest or editRequest). */
  user: string
  model: ModelId
  /** The device the request designs for, stored with the version. */
  device?: Device
  signal?: AbortSignal
  /** A recording to replay in place of the model call. */
  recorded?: Recorded
}

export type GenerateEvent = { type: 'chunk'; text: string } | { type: 'done'; version: Version }

export async function* generateScreen(o: GenerateOptions): AsyncGenerator<GenerateEvent> {
  const cfg = configOf(o.model, o.bench)
  const deadlineMs = o.bench?.deadlineMs ?? DEADLINE_MS
  const system = benchPrompt(o.bench)
  const deadline = AbortSignal.timeout(deadlineMs)
  const signal = o.signal ? AbortSignal.any([o.signal, deadline]) : deadline
  const t0 = performance.now()
  let raw = ''
  let firstChunkMs: number | null = null
  try {
    for await (const ev of streamModel({
      model: o.model, system, user: o.user, maxTokens: o.bench?.maxTokens, signal, ...ioOf(o), recorded: o.recorded,
    })) {
      if (ev.type === 'text') {
        firstChunkMs ??= performance.now() - t0
        raw += ev.text
        yield { type: 'chunk', text: ev.text }
        continue
      }
      // Only a finished screen may be cached: a stream that stopped early or hit the token limit is an error.
      if (!ev.finishReason) throw new ProviderError('the stream ended before the screen was complete')
      if (ev.finishReason !== 'stop') throw new ProviderError(`the screen was cut off (${ev.finishReason})`)
      const html = extractFragment(raw)
      if (!html.trim()) throw new ProviderError('the model returned an empty screen')
      const name = screenName(html), idea = screenIdea(html)
      yield {
        type: 'done',
        version: {
          html, model: o.model, servedModel: ev.servedModel, createdAt: new Date().toISOString(), costUsd: ev.costUsd, costEstimated: cfg.costEstimated,
          firstChunkMs: firstChunkMs == null ? null : Math.round(firstChunkMs), totalMs: Math.round(performance.now() - t0), finishReason: ev.finishReason,
          ...(o.device && { device: o.device }), ...(name && { name }), ...(idea && { idea }),
        },
      }
      return
    }
    throw new ProviderError('the stream ended without a final event')
  } catch (err) {
    if (deadline.aborted) throw new ProviderError(`no complete screen within ${deadlineMs / 1000} s`)
    throw err
  }
}

/** One short request with the same system prompt, so the provider's prompt cache is warm for the session. */
export async function warmUp(model: ModelId, opts: Io = {}) {
  const stream = streamModel({
    model, system: SYSTEM_PROMPT, user: WARMUP_REQUEST, maxTokens: 16,
    signal: AbortSignal.timeout(DEADLINE_MS), ...opts,
  })
  for await (const _ of stream) { /* drain */ }
}
