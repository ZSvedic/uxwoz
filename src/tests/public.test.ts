// The public app (spec/public.md: Modes, Who a request is, The meter, What a role may do, /api/me,
// /api/step, /api/config). No cassette: a fake provider whose every design costs $0.01.
import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_MODEL, MODELS, ProviderError, ScreenCache, isModelId, type Fetch } from '@uxwoz/core'
import { CAPS, UNKNOWN_USD, people, type People } from '../packages/web/src/people.ts'
import { createServer } from '@uxwoz/web/src/server.ts'
import { PUBLIC_MODELS } from '../packages/web/src/public.ts'
import { Refusal, plainOf } from '../packages/web/src/drawing.ts'

const env = { OPENROUTER_API_KEY: 'fake' }
const COST = 0.01
/** A screen model the public may not pick. */
const OTHER = Object.values(MODELS).find((m) => !PUBLIC_MODELS.some((p) => p.id === m.id))!.id
const reply = (html: string) => `data: ${JSON.stringify({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: html }, finish_reason: 'stop' }], usage: { cost: COST } })}\n\n`
const OWNER = { cookie: 'uxwoz_owner=sesame' }

/** Every call counted; a screen waits for `gate` when one is set. */
let calls = { draws: 0 }
let gate: Promise<void> | null = null
/** When set, every screen call gets OpenRouter's 429 with this JSON body. */
let busy: string | null = null
/** When set, every screen call streams a line that is not JSON. */
let garbage = false
/** When false, a reply comes without its cost. */
let priced = true
/** The model each screen call asked the provider for. */
let asked: string[] = []
const fakeFetch: Fetch = async (url, init) => {
  calls.draws++
  if (busy) return new Response(busy, { status: 429 })
  if (garbage) return new Response('data: oops not json\n\n')
  asked.push(JSON.parse(String(init?.body ?? '{}')).model)
  if (gate) await gate
  const text = reply(`<title>Home</title><h1>Home ${Math.random()}</h1>`)
  return new Response(priced ? text : text.replace(/,"usage":\{[^}]*\}/, ''))
}

let server: ReturnType<typeof createServer> | null = null
let store: People
afterEach(() => { server?.stop(true); server = null; gate = null; busy = null; garbage = false; priced = true; calls = { draws: 0 }; asked = [] })
const start = (o: { log?: (m: string) => void; usersDir?: string; idleMs?: number; public?: boolean } = {}) => {
  store = people(':memory:')
  server = createServer({ port: 0, cache: new ScreenCache(), fetch: fakeFetch, env, log: () => {}, public: true, owner: 'sesame', people: store, ...o })
  return server
}
const url = (p: string) => new URL(p, server!.url)

/** A browser: its cookie jar of one cookie, from a network address. */
function browser(ip = '10.0.0.1') {
  let cookie = ''
  const headers = (h: Record<string, string> = {}) => ({ 'x-real-ip': ip, ...(cookie && { cookie }), ...h })
  const keep = (res: Response) => { const c = res.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]!; return res }
  return {
    get cookie() { return cookie },
    set cookie(c: string) { cookie = c },
    get: async (p: string, h: Record<string, string> = {}) => keep(await fetch(url(p), { headers: headers(h) })),
    post: async (p: string, body: object, h: Record<string, string> = {}) => keep(await fetch(url(p), { method: 'POST', headers: headers({ 'Content-Type': 'application/json', ...h }), body: JSON.stringify(body) })),
    me: async function () { return (await this.get('/api/me')).json() },
  }
}
type Browser = ReturnType<typeof browser>
const lines = async (res: Response) => (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
/** A new screen's design; returns its key, or the status when refused. */
async function screen(b: Browser, app: string, extra: object = {}) {
  const res = await b.post('/api/screen', { app, ...extra })
  if (res.status !== 200) return { status: res.status, body: await res.json() }
  const evs = await lines(res)
  return { status: 200, key: evs[0].key as string, done: evs.at(-1) }
}
const personOf = (b: Browser) => store.byToken(b.cookie.split('=')[1]!)!

describe('public mode', () => {
  test('public mode without UXWOZ_OWNER refuses to start', () => {
    expect(() => createServer({ port: 0, public: true, owner: '' })).toThrow('UXWOZ_OWNER')
  })

  test('a new browser makes no person until its first same-site screen, which sets the cookie; /api/me and /api/config answer each role', async () => {
    start()
    const ana = browser()
    expect(await ana.me()).toMatchObject({ role: 'new', left: CAPS.visitor, allowance: CAPS.visitor, more: CAPS.topup, paused: false, may: { share: false, exportZip: false } })
    // With no person yet: an empty Recent and nothing else.
    expect(await (await ana.get('/api/apps')).json()).toEqual({ apps: [] })
    // Opening a mockup reads its map first: an empty one, and no person is made.
    expect((await ana.get('/api/map?app=x')).status).toBe(200)
    // The tour opens for a first visitor, and makes no person.
    expect((await ana.get('/api/tour')).status).toBe(200)
    expect((await ana.post('/api/undo', { key: 'x' })).status).toBe(401)
    expect((await ana.post('/api/step', { step: 'arrived' })).status).toBe(204)
    expect(calls.draws).toBe(0)
    expect(ana.cookie).toBe('')

    const res = await ana.post('/api/screen', { app: 'A dog walking app' })
    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toMatch(/^uxwoz_who=[a-f0-9]{32}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=31536000$/)
    expect((await lines(res)).at(-1).type).toBe('done')
    expect(calls.draws).toBe(1)
    const me = await ana.me()
    expect(me).toMatchObject({ role: 'visitor', allowance: CAPS.visitor, left: CAPS.visitor - COST, more: CAPS.topup })
    expect(me.left).toBeCloseTo(CAPS.visitor - COST, 6)
    expect(me.email).toBeUndefined()
    // `arrived` came before there was a person: counted for the day only.
    expect(personOf(ana).steps).toEqual(['own'])
    const cfg = await (await ana.get('/api/config')).json()
    expect(cfg).toMatchObject({ public: true, defaultModel: DEFAULT_MODEL })
    // The public's three models, the default first, each with what a mock is taken to cost and its note.
    expect(cfg.models).toEqual([
      { id: DEFAULT_MODEL, label: 'GPT-6.1 Terra', costEstimated: MODELS[DEFAULT_MODEL].costEstimated, mockUsd: 0.008 },
      { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol', costEstimated: MODELS['gpt-6.2-sol'].costEstimated, mockUsd: 0.0115, note: 'best' },
      { id: 'claude-haiku-5.5', label: 'Claude Haiku 5.5', costEstimated: MODELS['claude-haiku-5.5'].costEstimated, mockUsd: 0.0054, note: 'fastest' },
    ])
    expect(cfg.starters.length).toBe(7)
    // The owner sees every screen model, the default first, and has no meter.
    const owner = await (await fetch(url('/api/config'), { headers: OWNER })).json()
    expect(owner.models.map((m: any) => m.id)).toEqual(Object.keys(MODELS).filter(isModelId))
    expect(owner.models[0].id).toBe(DEFAULT_MODEL)
    expect(owner.models.some((m: any) => 'mockUsd' in m)).toBe(false)
    expect(await (await fetch(url('/api/me'), { headers: OWNER })).json()).toMatchObject({ role: 'owner' })
    // A cross-site first POST makes nobody.
    const evil = browser('10.0.0.9')
    expect((await evil.post('/api/screen', { app: 'x' }, { origin: 'https://evil.example' })).status).toBe(403)
    expect(evil.cookie).toBe('')
  })

  test('XWZ104: the owner\'s steps are never counted', async () => {
    start()
    for (const step of ['arrived', 'toured'])
      expect((await fetch(url('/api/step'), { method: 'POST', headers: { ...OWNER, 'Content-Type': 'application/json' }, body: JSON.stringify({ step }) })).status).toBe(204)
    expect(store.steps()).toEqual([])
    // The same page from anybody else counts.
    expect((await browser().post('/api/step', { step: 'arrived' })).status).toBe(204)
    expect(store.steps()[0]).toMatchObject({ arrived: 1 })
  })

  test('XWZ104: a sign-up is counted, but not in the owner\'s browser nor in a test one', async () => {
    let log = ''
    start({ log: (m) => { log += m } })
    const signUp = async (email: string, cookie: string) => {
      const send = (p: string, body: object) => fetch(url(p), { method: 'POST', headers: { 'x-real-ip': '10.0.0.1', 'Content-Type': 'application/json', cookie }, body: JSON.stringify(body) })
      log = ''
      expect((await send('/api/signin', { email })).status).toBe(204)
      expect(await (await send('/api/verify', { email, code: log.match(/\b\d{6}\b/)![0] })).json()).toMatchObject({ created: true })
    }
    await signUp('one@example.com', 'uxwoz_test=1')
    await signUp('two@example.com', OWNER.cookie)
    expect(store.steps()).toEqual([])
    await signUp('ana@example.com', '')
    expect(store.steps()).toEqual([{ day: expect.any(String), asked: 1, verified: 1 }] as any)
  })

  test('XWZ104: ?test marks the browser on every page, drops the word and keeps the rest of the address', async () => {
    start()
    for (const [from, to] of [['/?test', '/'], ['/?test=1&a=b', '/?a=b'], ['/tour?test', '/tour'], ['/m/k3v9x2ab?test', '/m/k3v9x2ab'], ['/s/abc?test', '/s/abc'], ['/privacy?test', '/privacy'], ['/about?test', '/about']] as const) {
      const res = await fetch(url(from), { redirect: 'manual' })
      expect([from, res.status, res.headers.get('location')]).toEqual([from, 302, to])
      expect(res.headers.get('set-cookie')).toBe('uxwoz_test=1; Path=/; SameSite=Lax; Max-Age=31536000')
    }
    // The owner's link still works with it, and no other page sets the cookie.
    expect((await fetch(url('/?owner=sesame&test'), { redirect: 'manual' })).headers.get('location')).toBe('/?owner=sesame')
    expect((await fetch(url('/privacy'))).headers.get('set-cookie')).toBeNull()
  })

  test('XWZ104: a test browser works as a visitor and pays, and no step of it is counted, now or in another browser later', async () => {
    start()
    const TEST = 'uxwoz_test=1'
    const send = (p: string, body: object, cookie = TEST) => fetch(url(p), { method: 'POST', headers: { 'x-real-ip': '10.0.0.1', 'Content-Type': 'application/json', cookie }, body: JSON.stringify(body) })
    for (const step of ['arrived', 'toured']) expect((await send('/api/step', { step })).status).toBe(204)
    const res = await send('/api/screen', { app: 'A dog walking app' })
    const mine = res.headers.get('set-cookie')!.split(';')[0]!, key = (await lines(res))[0].key
    await (await send('/api/screen', { app: 'A dog walking app', action: '@walks', from: key, label: 'Walks' }, `${TEST}; ${mine}`)).text()
    const p = store.byToken(mine.split('=')[1]!)!
    expect(p.steps).toEqual(['own', 'picked'])
    expect(p.spent).toBeCloseTo(2 * COST, 6)
    expect(store.steps()).toEqual([])
    // The same person without the test cookie: what they did already is not new.
    await (await send('/api/screen', { app: 'A cat sitting app' }, mine)).text()
    expect(store.steps()).toEqual([])
  })

  test('the page may send arrived and toured only; own and picked are counted once per person', async () => {
    start()
    const ana = browser()
    expect((await ana.post('/api/step', { step: 'toured' })).status).toBe(204)
    expect((await ana.post('/api/step', { step: 'picked' })).status).toBe(400)
    expect(store.steps(1)[0]).toMatchObject({ toured: 1 })
    expect((await screen(ana, 'Dog walks')).status).toBe(200)
    expect((await ana.post('/api/step', { step: 'toured' })).status).toBe(204)
    // A click into a new screen: picked, once.
    expect((await screen(ana, 'Dog walks', { action: '@walks: the walks', from: 'dog walks', label: 'Walks' })).status).toBe(200)
    expect((await screen(ana, 'Dog walks', { action: '@map: the map', from: 'dog walks', label: 'Map' })).status).toBe(200)
    expect(personOf(ana).steps).toEqual(['own', 'toured', 'picked'])
    expect(store.steps(1)[0]).toMatchObject({ toured: 2, picked: 1 })
  })

  test('the meter runs to zero, a cache hit stays free, then each 402 reason in its order', async () => {
    start()
    store.setCaps({ visitor: 0.02 })
    const ana = browser()
    expect((await screen(ana, 'App one')).status).toBe(200)
    expect((await screen(ana, 'App two')).status).toBe(200)
    expect(personOf(ana).spent).toBeCloseTo(0.02, 6)
    expect((await ana.me()).left).toBe(0)
    const r = await screen(ana, 'App three')
    expect(r).toMatchObject({ status: 402, body: { reason: 'allowance', error: 'Your free credit is used up.' } })
    expect(personOf(ana).steps).toContain('limit')
    // A cache hit is free.
    expect((await screen(ana, 'App one')).status).toBe(200)
    // An Edit is paid too.
    expect((await ana.post('/api/revise', { key: 'app one', change: 'bigger' })).status).toBe(402)
    // Paused comes before allowance; blocked before both.
    store.setMode('starters')
    expect((await screen(ana, 'App three')).body).toMatchObject({ reason: 'paused' })
    expect((await ana.me()).paused).toBe(true)
    store.block(personOf(ana).id, true)
    expect((await screen(ana, 'App three')).body).toMatchObject({ reason: 'blocked', error: 'This account is closed. Write to https://github.com/ZSvedic/uxwoz/issues' })
    store.setMode('open')
    // Visitors from one address share its day's dollars: a new visitor there is refused at once.
    store.setCaps({ visitor: 1, addressUsd: 0.02 })
    const bo = browser()
    expect((await screen(bo, 'Bo\'s app')).body).toMatchObject({ reason: 'address' })
    expect(bo.cookie).toMatch(/^uxwoz_who=/)
    // Another address is fine.
    expect((await screen(browser('10.0.0.2'), 'Cy\'s app')).status).toBe(200)
    // At 70% of the day's cap guests stop, before their allowance or address is asked.
    store.setCaps({ dayUsd: store.spent().today / 0.8 })
    expect((await screen(browser('10.0.0.4'), 'Ed\'s app')).body).toEqual({ reason: 'guests', error: 'Today\'s free credit for guests is used up. Register to carry on.' })
    // The day's cap pauses everyone.
    store.setCaps({ dayUsd: store.spent().today })
    expect((await screen(browser('10.0.0.3'), 'Di\'s app')).body).toMatchObject({ reason: 'paused' })
  })

  test('a new visitor past the address\'s day gets 402 address at their first screen', async () => {
    start()
    store.setCaps({ addressVisitors: 1 })
    expect((await screen(browser(), 'One')).status).toBe(200)
    expect((await screen(browser(), 'Two')).body).toMatchObject({ reason: 'address' })
  })

  test('a person runs one paid request at a time (409); another person is not held', async () => {
    start()
    const ana = browser()
    expect((await screen(ana, 'First')).status).toBe(200)
    let release!: () => void
    gate = new Promise((r) => (release = r))
    const slow = ana.post('/api/screen', { app: 'Second' })
    await Bun.sleep(50)
    const busy = await ana.post('/api/screen', { app: 'Third' })
    expect(busy.status).toBe(409)
    expect((await busy.json()).error).toBe('One at a time: wait for this one.')
    // Another person is not held.
    gate = null
    expect((await screen(browser('10.0.0.5'), 'Elsewhere')).status).toBe(200)
    release()
    await (await slow).text()
    expect((await screen(ana, 'Third')).status).toBe(200)
    // Only the designs cost: there is no background call.
    expect(personOf(ana).spent).toBeCloseTo(3 * COST, 6)
    expect(calls.draws).toBe(4)
  })

  test('two visitors never see or share each other\'s mockups; a cookie that is no session is new', async () => {
    start()
    const ana = browser('10.0.1.1'), bo = browser('10.0.1.2')
    await screen(ana, 'A sleep tracker')
    expect((await (await bo.get('/api/apps')).json()).apps).toEqual([])
    await screen(bo, 'Bo alone')
    expect((await (await bo.get('/api/apps')).json()).apps.map((a: any) => a.app)).toEqual(['Bo alone'])
    expect((await (await bo.get('/api/map?app=A%20sleep%20tracker')).json()).entries).toEqual([])
    // The same prompt is no cache hit for Bo: he pays for his own.
    const before = personOf(bo).spent
    expect((await lines(await bo.post('/api/screen', { app: 'A sleep tracker' })))[0].cached).toBe(false)
    expect(personOf(bo).spent).toBeGreaterThan(before)
    // A cookie that is not a session is nobody; the owner's cache saw neither.
    const fake = browser('10.0.1.3'); fake.cookie = `uxwoz_who=${'0'.repeat(32)}`
    expect((await fake.me()).role).toBe('new')
    expect((await (await fetch(url('/api/apps'), { headers: OWNER })).json()).apps).toEqual([])
  })

  test('the role table: what a visitor, a registered user and the owner may do; an unknown model is 403', async () => {
    start()
    const ana = browser()
    await screen(ana, 'Mine')
    const register = { status: 403, reason: 'register' }
    const status = async (p: Promise<Response>) => { const r = await p; return { status: r.status, reason: (await r.json().catch(() => ({}))).reason } }
    expect(await status(ana.post('/api/share', { app: 'Mine', role: 'view' }))).toEqual(register)
    expect(await status(ana.post('/api/share', { app: 'Mine', role: 'comment' }))).toEqual(register)
    expect(await status(ana.get('/api/shares?app=Mine'))).toEqual(register)
    expect(await status(ana.post('/api/unshare', { token: 'ab' }))).toEqual(register)
    expect(await status(ana.post('/api/feedback', { app: 'Mine', id: 'x' }))).toEqual(register)
    expect(await status(ana.get('/api/export?app=Mine'))).toEqual(register)
    expect(await status(ana.post('/api/share', { app: 'Mine', role: 'edit' }))).toEqual({ status: 403, reason: undefined })
    expect(await status(ana.get('/api/backup'))).toEqual({ status: 403, reason: undefined })
    expect((await ana.get('/design')).status).toBe(403)
    // Free routes on her own cache work.
    expect((await ana.post('/api/box', { app: 'Mine', op: 'add', box: 'rules', text: 'Buttons are round.' })).status).toBe(200)
    // One model: a model nobody knows is refused on any route (another offered model draws with the public's, below).
    expect((await ana.post('/api/screen', { app: 'Other', model: 'no-such-model' })).status).toBe(403)
    expect((await ana.post('/api/revise', { key: 'mine', model: 'no-such-model' })).status).toBe(403)
    // Registered: view and comment links, the export; still no edit link, no backup.
    const { code } = store.makeCode('ana@example.com', personOf(ana).id, '10.0.0.1') as { code: string }
    expect(store.verify('ana@example.com', code, personOf(ana).id, '10.0.0.1')).toMatchObject({ merged: null })
    expect(await ana.me()).toMatchObject({ role: 'user', email: 'ana@example.com', may: { share: true, exportZip: true } })
    expect((await ana.post('/api/share', { app: 'Mine', role: 'view' })).status).toBe(200)
    expect((await ana.get('/api/export?app=Mine')).status).toBe(200)
    expect(await status(ana.post('/api/share', { app: 'Mine', role: 'edit' }))).toEqual({ status: 403, reason: undefined })
    expect((await ana.get('/api/backup')).status).toBe(403)
    // The owner may do all of it.
    expect((await fetch(url('/api/backup'), { headers: OWNER })).status).toBe(200)
  })

  test('the public draws with the model named when it is one of its three; another offered or a retired model draws with the default', async () => {
    start()
    const ana = browser()
    for (const m of PUBLIC_MODELS) expect((await screen(ana, `With ${m.id}`, { model: m.id })).status).toBe(200)
    expect(asked).toEqual(PUBLIC_MODELS.map((m) => MODELS[m.id].model))
    const made = await screen(ana, 'Owner only', { model: OTHER })
    expect(made.status).toBe(200)
    expect(asked.at(-1)).toBe(MODELS[DEFAULT_MODEL].model)
    // Edit and Another too.
    const again = await ana.post('/api/revise', { key: made.key, prompt: 'Again', model: 'claude-haiku-5.5' })
    expect(again.status).toBe(200)
    expect((await lines(again)).at(-1).type).toBe('done')
    expect(asked.at(-1)).toBe(MODELS['claude-haiku-5.5'].model)
    // A tab left open across a release sends a retired model: the default, for a new screen and an Edit.
    asked = []
    const old = await screen(ana, 'Old tab', { model: 'gpt-6-luna-fast' })
    expect(old.status).toBe(200)
    expect((await ana.post('/api/revise', { key: old.key, change: 'Bigger title', model: 'gpt-6-luna-fast' })).status).toBe(200)
    expect(asked).toEqual([MODELS[DEFAULT_MODEL].model, MODELS[DEFAULT_MODEL].model])
  })

  test('a draw the provider refuses (429) says one plain sentence, costs nothing and keeps nothing (XWZ002)', async () => {
    start()
    const ana = browser()
    expect((await screen(ana, 'First')).status).toBe(200)
    const before = personOf(ana).spent
    busy = '{"error":{"message":"OpenRouter could not verify available credits","code":429}}'
    for (const res of [await ana.post('/api/screen', { app: 'Second' }), await ana.post('/api/revise', { key: 'first', model: 'gpt-6.2-sol' })]) {
      expect(res.status).toBe(200)
      const last = (await lines(res)).at(-1)
      expect(last).toEqual({ type: 'error', message: 'the model is busy, try again in a minute' })
    }
    expect(calls.draws).toBe(3)
    expect(personOf(ana).spent).toBe(before)
    expect((await ana.me()).left).toBeCloseTo(CAPS.visitor - COST, 6)
    // Nothing of a failed design is kept.
    expect((await (await ana.get('/api/apps')).json()).apps.map((a: { app: string }) => a.app)).toEqual(['First'])
  })

  test('a call whose cost never arrives is charged what a mock with its model is taken to cost, never less than the flat figure', async () => {
    start()
    priced = false
    for (const [i, m] of PUBLIC_MODELS.entries()) {
      const b = browser(`10.0.7.${i + 1}`)
      expect((await screen(b, 'Plants', { model: m.id })).status).toBe(200)
      expect(personOf(b).spent).toBe(m.mockUsd)
      expect(m.mockUsd).toBeGreaterThanOrEqual(UNKNOWN_USD)
    }
  })

  test('a reply that does not parse shows the generic phrase, never the parser\'s words', async () => {
    start()
    const ana = browser()
    garbage = true
    const res = await ana.post('/api/screen', { app: 'Garbled' })
    expect((await lines(res)).at(-1)).toEqual({ type: 'error', message: 'something went wrong, try again' })
  })

  test('through the owner\'s edit link a visitor draws with the default whatever it names; on their own project, the model named', async () => {
    start()
    const o = (p: string, body: object) => fetch(url(p), { method: 'POST', headers: { 'Content-Type': 'application/json', ...OWNER }, body: JSON.stringify(body) })
    const home = (await lines(await o('/api/screen', { app: 'The owner\'s' })))[0].key
    const link = await (await o('/api/share', { app: 'The owner\'s', role: 'edit' })).json()
    const ana = browser(), h = { 'x-uxwoz-share': link.token }
    asked = []
    const click = await ana.post('/api/screen', { app: 'The owner\'s', action: '@nights', from: home, label: 'Nights', model: 'gpt-6.2-sol' }, h)
    expect(click.status).toBe(200)
    expect((await lines(click)).at(-1).type).toBe('done')
    const again = await ana.post('/api/revise', { key: home, prompt: 'Again', model: 'gpt-6.2-sol' }, h)
    expect(again.status).toBe(200)
    expect((await lines(again)).at(-1).type).toBe('done')
    expect(asked).toEqual([MODELS[DEFAULT_MODEL].model, MODELS[DEFAULT_MODEL].model])
    // The same visitor on their own project gets Sol.
    expect((await screen(ana, 'Mine', { model: 'gpt-6.2-sol' })).status).toBe(200)
    expect(asked.at(-1)).toBe(MODELS['gpt-6.2-sol'].model)
  })

  test('a cache file past 5 MB takes no new screen (413)', async () => {
    start()
    const ana = browser()
    await screen(ana, 'Big')
    const cache = server!.desks.desk(personOf(ana).id)!.cache
    cache.addVersion('big', { html: 'x'.repeat(5_300_000), createdAt: new Date().toISOString(), model: DEFAULT_MODEL, costUsd: 0, name: 'Home' } as any)
    expect((await screen(ana, 'Another')).status).toBe(413)
  })

  test('a person\'s share link opens their closed desk; the index follows unshare and delete-app; the owner\'s links stay out of it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'uxwoz-public-'))
    start({ usersDir: dir, idleMs: 60_000 })
    const ana = browser()
    await screen(ana, 'Shared')
    const { code } = store.makeCode('ana@example.com', personOf(ana).id, '10.0.0.1') as { code: string }
    store.verify('ana@example.com', code, personOf(ana).id, '10.0.0.1')
    const view = await (await ana.post('/api/share', { app: 'Shared', role: 'view' })).json()
    const other = await (await ana.post('/api/share', { app: 'Shared', role: 'comment' })).json()
    expect(store.shareOwner(view.token)).toBe(personOf(ana).id)
    server!.desks.sweep(Date.now() + 3_600_000)
    expect(server!.desks.open()).toEqual([])
    // A stranger with no cookie opens it: the desk opens again.
    const map = await fetch(url(`/api/s/${view.token}/map`))
    expect(map.status).toBe(200)
    expect((await map.json()).screens.length).toBe(1)
    expect((await fetch(url(`/s/${view.token}`))).status).toBe(200)
    expect(server!.desks.open()).toEqual([personOf(ana).id])
    expect((await ana.post('/api/unshare', { token: view.token })).status).toBe(200)
    expect(store.shareOwner(view.token)).toBeNull()
    expect((await fetch(url(`/api/s/${view.token}/map`))).status).toBe(404)
    expect((await ana.post('/api/delete-app', { app: 'Shared' })).status).toBe(200)
    expect(store.shareOwner(other.token)).toBeNull()
    // The owner's links still work, and are not in the index.
    const o = (p: string, body: object) => fetch(url(p), { method: 'POST', headers: { 'Content-Type': 'application/json', ...OWNER }, body: JSON.stringify(body) })
    await lines(await o('/api/screen', { app: 'The owner\'s' }))
    const link = await (await o('/api/share', { app: 'The owner\'s', role: 'edit' })).json()
    expect(store.shareOwner(link.token)).toBeNull()
    // The owner may draw with any offered model; a retired one draws with the default.
    asked = []
    expect((await lines(await o('/api/screen', { app: 'The owner\'s other', model: OTHER }))).at(-1).type).toBe('done')
    expect((await lines(await o('/api/screen', { app: 'The owner\'s old tab', model: 'gpt-6-luna-fast' }))).at(-1).type).toBe('done')
    expect(asked).toEqual([MODELS[OTHER].model, MODELS[DEFAULT_MODEL].model])
    expect((await fetch(url(`/api/s/${link.token}/map`))).status).toBe(200)
    // Through the owner's edit link a stranger works on the owner's mockup, as today.
    expect((await browser().get('/api/apps', { 'x-uxwoz-share': link.token })).status).toBe(200)
  })

  test('a mockup\'s address serves the page to everyone; only its person finds the mockup', async () => {
    start()
    const ana = browser('10.0.0.1'), bo = browser('10.0.0.2')
    await screen(ana, 'A dog walking app')
    const [mine] = (await (await ana.get('/api/apps')).json()).apps
    expect(mine.id).toMatch(/^[a-z0-9]{6}$/)
    const map = await (await ana.get(`/api/map?app=${encodeURIComponent(mine.app)}`)).json()
    const sid = map.entries[0].sid
    for (const b of [ana, bo]) expect((await b.get(`/m/${mine.id}/${sid}`)).status).toBe(200)
    expect((await bo.get(`/m/${mine.id}`)).status).toBe(200)
    // Bo has no mockups, so the page finds nothing for that ID and opens the start page.
    expect(await (await bo.get('/api/apps')).json()).toEqual({ apps: [] })
  })

})

describe('a failure in plain words (XWZ002)', () => {
  test('a provider\'s error is one plain phrase, a parse or network error the generic one; our own words pass as they are', () => {
    expect(plainOf(new ProviderError('openrouter.ai HTTP 429: {"error":{}}', 429))).toBe('the model is busy, try again in a minute')
    expect(plainOf(new ProviderError('api.openai.com HTTP 503: down', 503))).toBe('the model is busy, try again in a minute')
    expect(plainOf(new ProviderError('OpenRouter stream error: {"message":"overloaded"}'))).toBe('the model is busy, try again in a minute')
    expect(plainOf(new ProviderError('no complete screen within 20 s'))).toBe('the model took too long, try again')
    expect(plainOf(new ProviderError('the screen was cut off (length)'))).toBe('the design came back unfinished, try again')
    expect(plainOf(new ProviderError('OPENROUTER_API_KEY is not set in the root .env'))).toBe('live designs are not set up on this server')
    expect(plainOf(new Refusal('Your free credit is used up.'))).toBe('Your free credit is used up.')
    // A parse error, a network error, anything not ours: the generic phrase, never its own text.
    expect(plainOf(new SyntaxError('JSON Parse error: Unexpected identifier "oops"'))).toBe('something went wrong, try again')
    expect(plainOf(new TypeError('Unable to connect. Is the computer able to access the url?'))).toBe('something went wrong, try again')
  })
})

describe('private mode', () => {
  test('private mode: /api/me is the owner, no cookie, every model, a retired model draws with the default, an unknown one 400', async () => {
    server = createServer({ port: 0, cache: new ScreenCache(), fetch: fakeFetch, env, log: () => {}, public: false, owner: '' })
    expect(await (await fetch(url('/api/me'))).json()).toEqual({ role: 'owner' })
    // With no owner's secret a mockup's address is the app's page, as `/` is.
    expect((await fetch(url('/m/k3f9x2/a7'))).status).toBe(200)
    expect((await fetch(url('/m/k3f9x2/a7/more'))).status).toBe(404)
    expect((await fetch(url('/api/step'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"step":"arrived"}' })).status).toBe(204)
    const cfg = await (await fetch(url('/api/config'))).json()
    expect(cfg.public).toBeUndefined()
    expect(cfg.starters).toBeUndefined()
    expect(cfg.models.length).toBeGreaterThan(1)
    const res = await fetch(url('/api/screen'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'Private', model: OTHER }) })
    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toBeNull()
    await res.text()
    // A retired model draws with the default; an id neither offered nor retired is 400, as before.
    const draw = (model: string) => fetch(url('/api/screen'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: `Private ${model}`, model }) })
    const old = await draw('gpt-6-luna-fast')
    expect(old.status).toBe(200)
    await old.text()
    expect(asked.at(-1)).toBe(MODELS[DEFAULT_MODEL].model)
    const bad = await draw('no-such-model')
    expect(bad.status).toBe(400)
    expect((await bad.json()).error).toBe('unknown model no-such-model')
    expect(server.people).toBeNull()
  })
})
