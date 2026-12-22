// A design that finishes after its mockup was deleted is not kept, and a screen is drawn once at a time (no cassette:
// a fake provider).
import { expect, test } from 'bun:test'
import { DEFAULT_MODEL, MODELS, ScreenCache, screenKey, type Fetch } from '@uxwoz/core'
import { createServer, type DrawEvent } from '@uxwoz/web/src/server.ts'

const env = { OPENROUTER_API_KEY: 'fake' }
const reply = (html: string) => `data: ${JSON.stringify({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: html }, finish_reason: 'stop' }], usage: { cost: 0.001 } })}\n\n`

/** A provider whose reply waits for `open()`. */
function gated() {
  let open = () => {}
  const gate = new Promise<void>((r) => { open = r })
  const fetch: Fetch = async () => { await gate; return new Response(reply('<h1>A</h1>')) }
  return { fetch, open }
}

/** Read an NDJSON response line by line, as the lines arrive. */
async function* lines(res: Response): AsyncGenerator<DrawEvent> {
  const reader = res.body!.getReader(), dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    buf += dec.decode(value, { stream: true })
    let nl: number
    while ((nl = buf.indexOf('\n')) >= 0) { yield JSON.parse(buf.slice(0, nl)); buf = buf.slice(nl + 1) }
  }
}

/** Ask for Shop's first screen; `between` runs once the stream has started, before the design finishes. */
async function run(between: (cache: ScreenCache) => void) {
  const cache = new ScreenCache()
  const { fetch, open } = gated()
  const server = createServer({ port: 0, cache, fetch, env, log: () => {} })
  try {
    const res = await globalThis.fetch(new URL('/api/screen', server.url), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'Shop' }),
    })
    const evs: DrawEvent[] = []
    for await (const ev of lines(res)) {
      evs.push(ev)
      if (ev.type === 'meta') { between(cache); open() }
    }
    return { cache, evs }
  } finally {
    server.stop(true)
  }
}

test('a design that finishes after its mockup or its screen was deleted is not stored', async () => {
  for (const del of [(c: ScreenCache) => c.deleteApp('Shop'), (c: ScreenCache) => { c.delete(screenKey('Shop', null)) }]) {
    const { cache, evs } = await run(del)
    expect(cache.get(screenKey('Shop', null))).toBeUndefined()
    expect(evs.at(-1)).toMatchObject({ type: 'error', message: 'this screen was deleted while it was being made' })
  }
})

test('a delete by request reaches the cache for a mock it holds or one being drawn, and for no other key', async () => {
  const cache = new ScreenCache(), { fetch, open } = gated()
  const server = createServer({ port: 0, cache, fetch, env, log: () => {} })
  const post = (path: string, body: object) => globalThis.fetch(new URL(path, server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  try {
    const before = cache.now()
    expect((await post('/api/delete', { key: 'nothing here' })).status).toBe(404)
    expect(cache.now()).toBe(before)
    const evs = lines(await post('/api/screen', { app: 'Shop' }))
    await evs.next()
    expect((await post('/api/delete', { key: 'shop' })).status).toBe(404)
    open()
    let last: DrawEvent | undefined
    for await (const ev of evs) last = ev
    expect(last).toMatchObject({ type: 'error', message: 'this screen was deleted while it was being made' })
    expect(cache.get('shop')).toBeUndefined()
  } finally {
    server.stop(true)
  }
})

test('a second request for a screen being drawn gets 409: one model call, one design stored', async () => {
  const cache = new ScreenCache()
  const { fetch, open } = gated()
  let calls = 0
  const server = createServer({ port: 0, cache, fetch: (u, i) => { calls++; return fetch(u, i) }, env, log: () => {} })
  const ask = () => globalThis.fetch(new URL('/api/screen', server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'Shop' }) })
  try {
    const first = lines(await ask())
    expect((await first.next()).value?.type).toBe('meta')
    expect((await ask()).status).toBe(409)
    open()
    for await (const _ of first) { /* drain */ }
    expect(calls).toBe(1)
    expect(cache.get('shop')!.versions).toHaveLength(1)
  } finally {
    server.stop(true)
  }
})
