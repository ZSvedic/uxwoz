// Bursts against the meter (spec/public.md, The meter): every live call is checked when it is about to be sent, so
// requests sent together and races cannot spend past the allowance by more than one reservation.
// No cassette: a fake provider whose designs cost $0.003. Replays do not wait.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { DEFAULT_MODEL, MODELS, STARTERS, ScreenCache, type Fetch } from '@uxwoz/core'
import { people, type People } from '../packages/web/src/people.ts'
import { createServer } from '@uxwoz/web/src/server.ts'

const COST = 0.003
const env = { OPENROUTER_API_KEY: 'fake' }
const reply = (html: string) => `data: ${JSON.stringify({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: html }, finish_reason: 'stop' }], usage: { cost: COST } })}\n\n`
const starter = (id: string) => STARTERS.find((s) => s.id === id)!.prompt

let calls = { draws: 0 }
let gate: Promise<void> | null = null
const fakeFetch: Fetch = async () => {
  calls.draws++
  if (gate) await gate
  return new Response(reply(`<title>Home</title><h1>Home ${Math.random()}</h1>`))
}

let server: ReturnType<typeof createServer> | null = null
let store: People
beforeEach(() => { calls = { draws: 0 }; gate = null })
afterEach(() => { server?.stop(true); server = null })
function start(o: { env?: Record<string, string> } = {}) {
  store = people(':memory:')
  server = createServer({ port: 0, cache: new ScreenCache(), fetch: fakeFetch, env: o.env ?? env, log: () => {}, sleep: async () => {}, public: true, owner: 'sesame', people: store })
}
const url = (p: string) => new URL(p, server!.url)
function browser(ip = '10.0.0.1') {
  let cookie = ''
  const headers = (h: Record<string, string> = {}) => ({ 'x-real-ip': ip, ...(cookie && { cookie }), ...h })
  const keep = (res: Response) => { const c = res.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]!; return res }
  return {
    get cookie() { return cookie },
    get: async (p: string) => keep(await fetch(url(p), { headers: headers() })),
    post: async (p: string, body: object) => keep(await fetch(url(p), { method: 'POST', headers: headers({ 'Content-Type': 'application/json' }), body: JSON.stringify(body) })),
  }
}
type Browser = ReturnType<typeof browser>
const lines = async (res: Response) => (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
const personOf = (b: Browser) => store.byToken(b.cookie.split('=')[1]!)!
const callRows = () => (store.db.query('SELECT COUNT(*) AS n FROM calls').get() as { n: number }).n
/** A starter's Home drawn from the recording; its key. */
async function starterHome(b: Browser, id: string) {
  const evs = await lines(await b.post('/api/screen', { app: starter(id) }))
  return evs[0].key as string
}

describe('bursts against the meter', () => {
  test('25 Anothers at once while one draws live: the others get 409 and charge nothing', async () => {
    start()
    store.setCaps({ visitor: 0.02 })
    const ana = browser()
    const key = await starterHome(ana, 'plants')
    // A screen with no recording goes live; its Another waits at the gate while 24 more are sent.
    const own = await lines(await ana.post('/api/screen', { app: starter('plants'), action: '@nowhere: a page nobody recorded', from: key, label: 'x' }))
    expect(own.at(-1).type).toBe('done')
    const spent = personOf(ana).spent, draws = calls.draws
    let open!: () => void
    gate = new Promise((r) => { open = r })
    const first = ana.post('/api/revise', { key: own[0].key }).then(lines)
    await Bun.sleep(5)
    const rest = await Promise.all(Array.from({ length: 24 }, () => ana.post('/api/revise', { key: own[0].key })))
    expect(rest.map((r) => r.status)).toEqual(Array(24).fill(409))
    open()
    expect((await first).at(-1).type).toBe('done')
    expect(calls.draws).toBe(draws + 1)
    expect(personOf(ana).spent).toBeCloseTo(spent + COST, 6)
    expect(callRows()).toBe(calls.draws)
  })

  test('with a design\'s cost and $0.001 left a design is drawn, and one more while something is left; then 402', async () => {
    start()
    store.setCaps({ visitor: COST + 0.001 })
    const ana = browser()
    const evs = await lines(await ana.post('/api/screen', { app: 'Dog walks' }))
    expect(evs.filter((e) => e.type === 'version')).toHaveLength(1)
    expect(calls.draws).toBe(1)
    // $0.001 is left: one more call may start, and spend passes the cap by less than a reservation.
    expect((await ana.post('/api/screen', { app: 'Cat sits' })).status).toBe(200)
    expect((await ana.post('/api/screen', { app: 'Bird feeds' })).status).toBe(402)
  })

  test('a call that fails before it is sent (no key) costs nothing', async () => {
    start({ env: {} })
    const ana = browser()
    const evs = await lines(await ana.post('/api/screen', { app: 'Dog walks' }))
    expect(evs.at(-1).type).toBe('error')
    expect(personOf(ana).spent).toBe(0)
    expect(callRows()).toBe(0)
  })

  test('X-Forwarded-For counts by its last value, the one the proxy added', async () => {
    store = people(':memory:')
    server = createServer({ port: 0, cache: new ScreenCache(), fetch: fakeFetch, env, log: () => {}, public: true, owner: 'sesame', people: store, addressHeader: 'x-forwarded-for' })
    const admin = await (await fetch(url('/api/admin'), { headers: { cookie: 'uxwoz_owner=sesame', 'x-forwarded-for': '1.2.3.4, 203.0.113.9' } })).json() as any
    expect(admin.address).toBe('203.0.113.9')
  })
})
