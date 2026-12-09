// Bursts against the meter (spec/public.md, The meter): every live call is checked when it is about to be sent, so
// requests sent together, background work and races cannot spend past the allowance by more than one reservation.
// No cassette: a fake provider whose designs cost $0.003; Terra waits for `gate` when one is set, then fails
// (its cost never arrives: UNKNOWN_USD). Replays do not wait.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { DEFAULT_MODEL, MODELS, STARTERS, ScreenCache, type Fetch } from '@uxwoz/core'
import { UNKNOWN_USD, people, type People } from '../packages/web/src/people.ts'
import { createServer } from '@uxwoz/web/src/server.ts'

const COST = 0.003
const env = { OPENROUTER_API_KEY: 'fake', OPENAI_API_KEY: 'fake' }
const reply = (html: string) => `data: ${JSON.stringify({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: html }, finish_reason: 'stop' }], usage: { cost: COST } })}\n\n`
const starter = (id: string) => STARTERS.find((s) => s.id === id)!.prompt

let calls = { draws: 0, terra: 0 }
let gate: Promise<void> | null = null
/** Haiku waits this long before it answers: requests sent together then all start before any ends. */
let slowMs = 0
const fakeFetch: Fetch = async (url) => {
  if (String(url).includes('openai.com')) { calls.terra++; if (gate) await gate; return new Response('down', { status: 503 }) }
  calls.draws++
  if (slowMs) await Bun.sleep(slowMs)
  return new Response(reply(`<title>Home</title><h1>Home ${Math.random()}</h1>`))
}

let server: ReturnType<typeof createServer> | null = null
let store: People
beforeEach(() => { calls = { draws: 0, terra: 0 }; gate = null; slowMs = 0 })
afterEach(() => { server?.stop(true); server = null })
function start(o: { env?: Record<string, string>; fileWaitMs?: number } = {}) {
  store = people(':memory:')
  server = createServer({ port: 0, cache: new ScreenCache(), fetch: fakeFetch, env: o.env ?? env, log: () => {}, fileWaitMs: o.fileWaitMs ?? 0, sleep: async () => {}, public: true, owner: 'sesame', people: store })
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
/** A starter's Home drawn and settled, both from the recording; its key. */
async function starterHome(b: Browser, id: string) {
  const evs = await lines(await b.post('/api/screen', { app: starter(id) }))
  expect((await b.post('/api/settle', { key: evs[0].key })).status).toBe(200)
  await b.get(`/api/map?app=${encodeURIComponent(starter(id))}&wait=1`)
  return evs[0].key as string
}
/** Lets the background work run (warm-ups, visits answer before their calls). */
const settle = () => Bun.sleep(30)

describe('bursts against the meter', () => {
  test('30 warm-ups at once after a free starter make one Haiku call', async () => {
    start()
    const ana = browser()
    await starterHome(ana, 'plants')
    expect(calls.draws).toBe(0)
    slowMs = 50
    const all = await Promise.all(Array.from({ length: 30 }, () => ana.post('/api/warmup', {})))
    expect(all.every((r) => r.status === 204)).toBe(true)
    await Bun.sleep(100)
    expect(calls.draws).toBe(1)
  })

  test('a warm-up sent from another site is refused and does not take the public\'s slot', async () => {
    start()
    const ana = browser()
    await starterHome(ana, 'plants')
    const foreign = await fetch(url('/api/warmup'), { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: ana.cookie, 'x-real-ip': '10.0.0.1', 'Sec-Fetch-Site': 'cross-site' }, body: '{}' })
    expect(foreign.status).toBe(403)
    await settle()
    expect(calls.draws).toBe(0)
    // The slot is still free: the page's own warm-up makes the call.
    expect((await ana.post('/api/warmup', {})).status).toBe(204)
    await settle()
    expect(calls.draws).toBe(1)
  })

  test('25 Anothers at once while a live filing runs: one draws (the recording\'s, free), the others get 409 and charge nothing', async () => {
    start({ fileWaitMs: 300 })
    store.setCaps({ visitor: 0.02 })
    const ana = browser()
    const key = await starterHome(ana, 'plants')
    let open!: () => void
    gate = new Promise((r) => { open = r })
    // A screen with no recording goes live; its settle's filing hangs on Terra. Home still has one design.
    const own = await lines(await ana.post('/api/screen', { app: starter('plants'), action: '@nowhere: a page nobody recorded', from: key, label: 'x' }))
    expect(own.at(-1).type).toBe('done')
    expect((await (await ana.post('/api/settle', { key: own[0].key })).json()).filing).toBe(true)
    const spent = personOf(ana).spent, draws = calls.draws
    const first = ana.post('/api/revise', { key }).then(lines)
    await Bun.sleep(5)
    const rest = await Promise.all(Array.from({ length: 24 }, () => ana.post('/api/revise', { key })))
    expect(rest.map((r) => r.status)).toEqual(Array(24).fill(409))
    open()
    expect((await first).at(-1).type).toBe('done')
    await ana.get(`/api/map?app=${encodeURIComponent(starter('plants'))}&wait=1`)
    await settle()
    expect(calls.draws).toBe(draws)
    expect(personOf(ana).spent).toBeCloseTo(spent + UNKNOWN_USD, 6) // the hung filing's cost never arrived
    expect(callRows()).toBe(calls.draws + calls.terra)
  })

  test('4 Visit nows at once on four mockups: none at zero, one when less than a reservation is left; a refused call charges nothing', async () => {
    start()
    const ana = browser()
    const apps = [starter('plants'), 'Dog walks', 'Cat sits', 'Bird feeds']
    await starterHome(ana, 'plants')
    for (const app of apps.slice(1)) await lines(await ana.post('/api/screen', { app }))
    const p = personOf(ana), before = callRows()
    store.give(p.id, p.spent - p.allowance)
    const visit = () => Promise.all(apps.map((app) => ana.post('/api/box', { app, box: 'rules', op: 'visit' })))
    expect((await visit()).map((r) => r.status)).toEqual([402, 402, 402, 402])
    await settle()
    expect(calls.terra).toBe(0)

    store.give(p.id, 0.001)
    let open!: () => void
    gate = new Promise((r) => { open = r })
    await visit()
    await settle()
    expect(calls.terra).toBe(1)
    open()
    await settle()
    expect(callRows()).toBe(before + 1)
    expect(personOf(ana).spent).toBeCloseTo(p.spent + UNKNOWN_USD, 6)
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
    server = createServer({ port: 0, cache: new ScreenCache(), fetch: fakeFetch, env, log: () => {}, fileWaitMs: 0, public: true, owner: 'sesame', people: store, addressHeader: 'x-forwarded-for' })
    const admin = await (await fetch(url('/api/admin'), { headers: { cookie: 'uxwoz_owner=sesame', 'x-forwarded-for': '1.2.3.4, 203.0.113.9' } })).json() as any
    expect(admin.address).toBe('203.0.113.9')
  })
})
