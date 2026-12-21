// One screen generation: stream the model's fragment, then report what it cost and who served it.

import type { Version } from './cache.ts'
import { extractFragment, type PickedRule } from './frame.ts'
import type { Device } from './frame.ts'
import type { ModelId } from './models.ts'
import { SYSTEM_PROMPT } from './prompt.ts'
import { ProviderError, configOf, ioOf, streamModel, type Io, type Recorded } from './providers.ts'
import { readReply, withoutRules } from './reader.ts'

/** A slower screen is useless, and keep-alive comments can stall a stream, so this is an overall deadline. */
const DEADLINE_MS = 20_000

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

export type GenerateEvent = { type: 'chunk'; text: string } | { type: 'done'; version: Version; rules: PickedRule[] }

/** The rules a reply wrote as <meta name="rule"> tags in its screen (readReply). */
export const rulesBefore = (raw: string): PickedRule[] => readReply(extractFragment(raw)).rules

export async function* generateScreen(o: GenerateOptions): AsyncGenerator<GenerateEvent> {
  const cfg = configOf(o.model, o.bench)
  const deadlineMs = o.bench?.deadlineMs ?? DEADLINE_MS
  const deadline = AbortSignal.timeout(deadlineMs)
  const signal = o.signal ? AbortSignal.any([o.signal, deadline]) : deadline
  const t0 = performance.now()
  let raw = ''
  let firstChunkMs: number | null = null
  try {
    for await (const ev of streamModel({
      model: o.model, system: SYSTEM_PROMPT, user: o.user, maxTokens: o.bench?.maxTokens, signal, ...ioOf(o), recorded: o.recorded,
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
      // The reply is read once, here: its name, summary and links are stored on the version, its rules go to Home's Rules
      // and leave the stored HTML (a later reply's are taken by nothing and leave it too).
      const { name, idea, rules, links } = readReply(html)
      yield {
        type: 'done',
        version: {
          html: withoutRules(html), model: o.model, servedModel: ev.servedModel, createdAt: new Date().toISOString(), costUsd: ev.costUsd, costEstimated: cfg.costEstimated,
          firstChunkMs: firstChunkMs == null ? null : Math.round(firstChunkMs), totalMs: Math.round(performance.now() - t0), finishReason: ev.finishReason,
          ...(o.device && { device: o.device }), ...(name && { name }), ...(idea && { idea }), links,
        },
        rules,
      }
      return
    }
    throw new ProviderError('the stream ended without a final event')
  } catch (err) {
    if (deadline.aborted) throw new ProviderError(`no complete screen within ${deadlineMs / 1000} s`)
    throw err
  }
}
