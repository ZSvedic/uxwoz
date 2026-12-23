// The admin's routes over a store in memory: each op, its bad inputs, the emails it sends (a fake fetch), the pages.
import { beforeEach, expect, test } from 'bun:test'
import type { Fetch } from '@uxwoz/core'
import { adminRoutes, type AdminExtras } from '../packages/web/src/admin.ts'
import { RESEND_URL } from '../packages/web/src/mail.ts'
import { ASK_USD, CAPS, SCREEN_USD, people, type People } from '../packages/web/src/people.ts'
import { DEFAULT_MODEL } from '@uxwoz/core'

const ADDR = '203.0.113.7'
let clock = { t: Date.parse('2026-11-11T10:00:00Z') }
let store: People
let mails: { to: string[]; subject: string; text: string }[]
let deleted: string[]
let routes: ReturnType<typeof adminRoutes>

function make(env: Record<string, string> = { RESEND_API_KEY: 're_test' }, extra: Partial<AdminExtras> = {}) {
  const f: Fetch = async (url, init) => {
    expect(url).toBe(RESEND_URL)
    mails.push(JSON.parse(init!.body as string))
    return new Response('{"id":"x"}')
  }
  routes = adminRoutes(store, {
    mockups: () => 2,
    address: () => ADDR,
    startersCurrent: () => true,
    deleteFile: (id) => { deleted.push(id) },
    io: { fetch: f, env, log: () => {} },
    appUrl: () => 'https://uxwoz.example/',
    ...extra,
  })
}

beforeEach(() => {
  clock = { t: Date.parse('2026-11-11T10:00:00Z') }
  store = people(':memory:', { now: () => new Date(clock.t) })
  mails = []
  deleted = []
  make()
})

const get = async () => (await routes['/api/admin'].GET(new Request('http://x/api/admin'))).json() as Promise<any>
const post = (body: unknown) => routes['/api/admin'].POST(new Request('http://x/api/admin', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }))
const ok = async (body: unknown) => { const r = await post(body); expect(r.status).toBe(200); return r.json() as Promise<any> }
const status = async (body: unknown) => (await post(body)).status

/** A registered user by code, their top-up given. */
function user(email: string) {
  const v = store.makeVisitor(ADDR)!
  const c = store.makeCode(email, v.person.id, ADDR) as { code: string }
  const done = store.verify(email, c.code, v.person.id, ADDR)
  if (typeof done === 'string') throw new Error(done)
  return done.person
}

test('GET /api/admin: spend, mode, caps, the caller\'s address, startersCurrent, screenUsd, mail, people with their mockups, requests', async () => {
  const v = store.makeVisitor(ADDR)!.person
  store.charge(v, 0.01, DEFAULT_MODEL, ADDR)
  const a = await get()
  expect(a.spent.today).toBeCloseTo(0.01)
  expect(a.mode).toBe('open')
  expect(a.caps.visitor).toBe(CAPS.visitor)
  expect(a.address).toBe(ADDR)
  expect(a.startersCurrent).toBe(true)
  expect(a.screenUsd).toBe(SCREEN_USD)
  expect(a.mailToday).toBe(0)
  expect(a.drawn).toEqual({ today: 1, month: 1 })
  expect(a.people).toEqual([{ id: v.id, name: `visitor ${v.id.slice(0, 6)}`, email: null, created: clock.t, seen: clock.t, allowance: CAPS.visitor, spent: 0.01, drawn: 1, mockups: 2, blocked: false }])
  expect(a.requests).toEqual([])
})

test('drawn counts each mock once, whatever it cost; a call the provider refused (0) drew none', async () => {
  const v = store.makeVisitor(ADDR)!.person, w = store.makeVisitor(ADDR)!.person
  for (const usd of [0.004, 0.02, 0, null]) store.charge(v, usd, DEFAULT_MODEL, ADDR)
  clock.t += 86_400_000
  store.charge(w, 0.004, DEFAULT_MODEL, ADDR)
  const a = await get()
  expect(a.drawn).toEqual({ today: 1, month: 4 })
  expect(Object.fromEntries(a.people.map((p: any) => [p.id, p.drawn]))).toEqual({ [v.id]: 3, [w.id]: 1 })
})

test('mode is open or starters (which pauses the public); anything else 400', async () => {
  expect((await ok({ op: 'mode', mode: 'starters' })).mode).toBe('starters')
  expect(store.paused()).toBe(true)
  expect((await ok({ op: 'mode', mode: 'open' })).mode).toBe('open')
  expect(await status({ op: 'mode', mode: 'closed' })).toBe(400)
  expect(await status({ op: 'mode' })).toBe(400)
})

test('caps changes the ones given; an unknown, negative, huge or non-number cap is 400 and changes nothing', async () => {
  const a = await ok({ op: 'caps', caps: { dayUsd: 5, visitor: 0.2 } })
  expect(a.caps.dayUsd).toBe(5)
  expect(a.caps.visitor).toBe(0.2)
  for (const caps of [{ dayUsd: -1 }, { dayUsd: 1e9 }, { dayUsd: '5' }, { nope: 1 }, { dayUsd: null }, {}, [], null, { topupHours: 10_000 }]) {
    expect([caps, await status({ op: 'caps', caps })]).toEqual([caps, 400])
  }
  expect(await status({ op: 'caps', caps: { visitor: 1, dayUsd: -1 } })).toBe(400)
  expect(store.settings().caps.visitor).toBe(0.2)
})

test('give adds or takes away up to $100; 0 or a bad amount 400, an unknown id 404', async () => {
  const v = store.makeVisitor(ADDR)!.person
  expect((await ok({ op: 'give', id: v.id, usd: 0.5 })).people[0].allowance).toBeCloseTo(CAPS.visitor + 0.5, 6)
  expect((await ok({ op: 'give', id: v.id, usd: -0.2 })).people[0].allowance).toBeCloseTo(CAPS.visitor + 0.3, 6)
  for (const usd of [0, 101, -101, '1', null, Infinity, undefined]) expect([usd, await status({ op: 'give', id: v.id, usd })]).toEqual([usd, 400])
  expect(await status({ op: 'give', id: 'f'.repeat(32), usd: 1 })).toBe(404)
  expect(await status({ op: 'give', id: '../x', usd: 1 })).toBe(400)
  expect(await status({ op: 'give', usd: 1 })).toBe(400)
})

test('block blocks and unblocks the meter; a bad flag 400, an unknown id 404', async () => {
  const v = store.makeVisitor(ADDR)!.person
  expect((await ok({ op: 'block', id: v.id, blocked: true })).people[0].blocked).toBe(true)
  expect(store.mayCall(v, ADDR)).toBe('blocked')
  expect((await ok({ op: 'block', id: v.id, blocked: false })).people[0].blocked).toBe(false)
  expect(await status({ op: 'block', id: v.id, blocked: 'yes' })).toBe(400)
  expect(await status({ op: 'block', id: 'a'.repeat(32), blocked: true })).toBe(404)
})

test('delete removes the file, then the person; an unknown id 404 deletes no file', async () => {
  const v = store.makeVisitor(ADDR)!.person
  expect((await ok({ op: 'delete', id: v.id })).people).toEqual([])
  expect(deleted).toEqual([v.id])
  expect(store.person(v.id)).toBeNull()
  expect(await status({ op: 'delete', id: v.id })).toBe(404)
  expect(deleted).toEqual([v.id])
})

test('answer: approve adds the amount (ASK_USD by default) and emails it; refuse emails the refusal; an answered request 409', async () => {
  const u = user('ana@example.com')
  const r1 = store.ask(u.id, 'A vet clinic app') as number
  const a = await ok({ op: 'answer', request: r1, approved: true, usd: 1 })
  expect(a.requests[0]).toEqual(expect.objectContaining({ id: r1, answer: 'approved', usd: 1, email: 'ana@example.com', note: 'A vet clinic app' }))
  expect(a.people[0].allowance).toBeCloseTo(CAPS.visitor + CAPS.topup + 1, 6)
  expect(mails.at(-1)).toEqual(expect.objectContaining({ to: ['ana@example.com'], subject: 'You have more free credit', text: expect.stringContaining('$1.00 more free credit') }))
  expect(await status({ op: 'answer', request: r1, approved: false })).toBe(409)

  const r2 = store.ask(u.id, 'More please') as number
  await ok({ op: 'answer', request: r2, approved: false })
  expect(store.person(u.id)!.allowance).toBeCloseTo(CAPS.visitor + CAPS.topup + 1, 6)
  expect(mails.at(-1)).toEqual(expect.objectContaining({ subject: 'About your request for more free credit' }))

  const r3 = store.ask(u.id, 'Default amount') as number
  await ok({ op: 'answer', request: r3, approved: true })
  expect(store.person(u.id)!.allowance).toBeCloseTo(CAPS.visitor + CAPS.topup + 1 + ASK_USD, 6)
  expect(mails).toHaveLength(3)
})

test('answer: a bad id, flag or amount 400, an unknown request 404, and no email or change', async () => {
  const u = user('ana@example.com')
  const r = store.ask(u.id, 'note') as number
  for (const body of [{ request: '1', approved: true }, { request: 1.5, approved: true }, { request: 0, approved: true }, { request: r, approved: 'yes' },
    { request: r, approved: true, usd: -1 }, { request: r, approved: true, usd: 0 }, { request: r, approved: true, usd: 1000 }, { request: r, approved: true, usd: 'x' }]) {
    expect([body, await status({ op: 'answer', ...body })]).toEqual([body, 400])
  }
  expect(await status({ op: 'answer', request: r + 99, approved: true })).toBe(404)
  expect(mails).toEqual([])
  expect(store.request(r)!.answer).toBeNull()
})

test('XWZ077: every op says what it did, and a refusal says why in plain words, a cap\'s with the cap', async () => {
  const u = user('ana@example.com')
  const said = async (body: unknown) => { const r = await post(body), b = await r.json() as any; return b.said ?? (b.cap ? `${b.cap}: ${b.error}` : b.error) }
  expect(await said({ op: 'give', id: u.id, usd: 0.5 })).toBe('Gave $0.50.')
  expect(await said({ op: 'give', id: u.id, usd: -0.005 })).toBe('Took $0.005 away.')
  expect(await said({ op: 'give', id: u.id, usd: 0 })).toBe('Give an amount from -100 to 100 dollars, not 0.')
  expect(await said({ op: 'caps', caps: { mailPerDay: 99 } })).toBe('Saved.')
  expect(await said({ op: 'caps', caps: { visitor: 5000 } })).toBe('visitor: Type a number from 0 to 100.')
  expect(await said({ op: 'caps', caps: { mailPerDay: null } })).toBe('mailPerDay: Type a number from 0 to 100,000.')
  expect(await said({ op: 'block', id: u.id, blocked: false })).toBe('Unblocked.')
  const r = store.ask(u.id, 'More') as number
  expect(await said({ op: 'answer', request: r, approved: true, usd: 0 })).toBe('Give an amount above 0, at most 100 dollars.')
  expect(await said({ op: 'answer', request: r, approved: true, usd: 1 })).toBe('Gave $1.00 to ana@example.com, and the email is sent.')
  make(undefined, { io: { fetch: async () => new Response('no', { status: 500 }), env: { RESEND_API_KEY: 're_test' }, log: () => {} } })
  expect(await said({ op: 'answer', request: store.ask(u.id, 'More') as number, approved: false })).toBe('Refused ana@example.com, but the email did not go out.')
  expect(await said({ op: 'delete', id: u.id })).toBe('Deleted ana@example.com.')
})

test('a body that is not JSON, no op or an unknown op (toString too) is 400', async () => {
  expect(await status('not json')).toBe(400)
  expect(await status({})).toBe(400)
  expect(await status({ op: 'drop' })).toBe(400)
  expect(await status({ op: 'toString' })).toBe(400)
})

test('an answer whose mail did not go says mailed: false, is not counted, and still gives', async () => {
  make({ RESEND_API_KEY: 're_test' }, { io: { fetch: async () => new Response('no', { status: 500 }), env: { RESEND_API_KEY: 're_test' }, log: () => {} } })
  const u = user('ana@example.com')
  const a = await ok({ op: 'answer', request: store.ask(u.id, 'More') as number, approved: true })
  expect(a.mailed).toBe(false)
  // Only the sign-in code's mail, counted when the code was made.
  expect(a.mailToday).toBe(1)
  expect(a.people[0].allowance).toBeCloseTo(CAPS.visitor + CAPS.topup + ASK_USD, 6)
})
