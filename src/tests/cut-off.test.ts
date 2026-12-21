// A stream that stops early must fail and never reach the cache, and a reply that holds the screen
// twice, or prose before it, is cleaned before it is stored (no cassette: a fake provider).
import { expect, test } from 'bun:test'
import { DEFAULT_MODEL, MODELS, ScreenCache, generateScreen, screenKey, type Bench, type Fetch, type ModelConfig } from '@uxwoz/core'
import { createServer, type DrawEvent } from '@uxwoz/web/src/server.ts'

const sse = (...events: object[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')
const fakeFetch = (body: string): Fetch => async () => new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })
const env = { OPENROUTER_API_KEY: 'fake', OPENAI_API_KEY: 'fake' }

const halfScreen = sse({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: '<h1>Half a screen</h1><button data-action="x' } }] })
const tooLong = sse({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: '<h1>Long</h1>' }, finish_reason: 'length' }], usage: { cost: 0.001 } })

// The archived direct OpenAI client (providers.ts): no model uses it, so its tests reach it through a script's extra model.
const ARCHIVE: ModelConfig = { id: 'openai-archive' as ModelConfig['id'], label: 'OpenAI archive', provider: 'openai', model: 'gpt-6.1-terra', serviceTier: 'default',
  reasoning: { effort: 'low' }, pricePerMTok: { input: 1.0, cachedInput: 0.05, output: 5.0 }, costEstimated: true }
const archive: Bench = { models: { 'openai-archive': ARCHIVE } }
const openAiEnv = { OPENAI_API_KEY: 'fake' }

test('a stream with no end event is an error', async () => {
  const run = async () => { for await (const _ of generateScreen({ user: 'Shop', model: DEFAULT_MODEL, fetch: fakeFetch(halfScreen), env })) {} }
  await expect(run()).rejects.toThrow('ended before the screen was complete')
})

test('a reply cut off at the token limit is an error', async () => {
  const run = async () => { for await (const _ of generateScreen({ user: 'Shop', model: DEFAULT_MODEL, fetch: fakeFetch(tooLong), env })) {} }
  await expect(run()).rejects.toThrow('cut off (length)')
})

test('the archived OpenAI client still streams, prices its tokens and reports a cut-off reply', async () => {
  const sent: { url: string; body: any; auth: string }[] = []
  const answer = (...events: object[]): Fetch => async (url, init) => {
    sent.push({ url, body: JSON.parse(String(init!.body)), auth: (init!.headers as Record<string, string>).Authorization! })
    return new Response(sse(...events))
  }
  const whole = answer({ type: 'response.output_text.delta', delta: '<title>Shop</title><h1>Shop</h1>' },
    { type: 'response.completed', response: { model: 'gpt-6.1-terra-2026', usage: { input_tokens: 1000, input_tokens_details: { cached_tokens: 200 }, output_tokens: 100 } } })
  let done: any
  for await (const ev of generateScreen({ user: 'Shop', model: 'openai-archive' as typeof DEFAULT_MODEL, fetch: whole, env: openAiEnv, bench: archive })) if (ev.type === 'done') done = ev
  expect(sent[0]!.url).toBe('https://api.openai.com/v1/responses')
  expect(sent[0]!.auth).toBe('Bearer fake')
  expect(sent[0]!.body).toMatchObject({ model: 'gpt-6.1-terra', service_tier: 'default', input: 'Shop', max_output_tokens: 8000, store: false })
  expect(done.version).toMatchObject({ servedModel: 'gpt-6.1-terra-2026', costEstimated: true, finishReason: 'stop' })
  expect(done.version.costUsd).toBeCloseTo((800 * 1 + 200 * 0.05 + 100 * 5) / 1e6, 12)
  const cut = answer({ type: 'response.output_text.delta', delta: '<h1>Long</h1>' },
    { type: 'response.incomplete', response: { model: 'gpt-6.1-terra', incomplete_details: { reason: 'max_output_tokens' }, usage: {} } })
  const run = async () => { for await (const _ of generateScreen({ user: 'Shop', model: 'openai-archive' as typeof DEFAULT_MODEL, fetch: cut, env: openAiEnv, bench: archive })) {} }
  await expect(run()).rejects.toThrow('cut off (max_output_tokens)')
})

test('a screen call asks for its model\'s max tokens; a model with none gets 8,000', async () => {
  const sent: any[] = []
  const keep: Fetch = async (_url, init) => { sent.push(JSON.parse(String(init!.body))); return fakeFetch(halfScreen)(_url, init) }
  for (const model of [DEFAULT_MODEL, 'claude-haiku-5.5' as const]) await generateScreen({ user: 'Shop', model, fetch: keep, env }).next().catch(() => {})
  expect(sent[0].max_tokens).toBe(MODELS[DEFAULT_MODEL].maxTokens!)
  expect(sent[1].max_tokens).toBe(8000)
})

test('the server reports a cut-off screen and caches nothing', async () => {
  const cache = new ScreenCache()
  const server = createServer({ port: 0, cache, fetch: fakeFetch(halfScreen), env, log: () => {} })
  try {
    const res = await fetch(new URL('/api/screen', server.url), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'Shop' }),
    })
    const evs: DrawEvent[] = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
    expect(evs.at(-1)?.type).toBe('error')
    expect(cache.get(screenKey('Shop', null))).toBeUndefined()
  } finally {
    server.stop(true)
  }
})

test('a failed Another or Edit leaves the mock as it was', async () => {
  const cache = new ScreenCache()
  cache.addScreen('Shop', null, { html: '<h1>Shop</h1>', model: DEFAULT_MODEL, servedModel: null, createdAt: '2026-11-24T00:00:00Z', costUsd: 0.001, costEstimated: false, firstChunkMs: 1, totalMs: 2, finishReason: 'stop', device: 'small-phone' })
  const server = createServer({ port: 0, cache, fetch: fakeFetch(halfScreen), env, log: () => {} })
  try {
    for (const body of [{ key: 'shop' }, { key: 'shop', change: 'Bigger' }]) {
      const res = await fetch(new URL('/api/revise', server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const evs: DrawEvent[] = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
      expect(evs.map((e) => e.type)).toEqual(['meta', 'chunk', 'error'])
    }
    expect(cache.get('shop')).toMatchObject({ versions: [{ html: '<h1>Shop</h1>' }], draws: 1 })
  } finally {
    server.stop(true)
  }
})
