// The account's routes and the once-a-minute check over a store in memory: a fake fetch for mail, an injected
// clock, caches in memory for the mockups a sign-in moves.
import { beforeEach, expect, test } from 'bun:test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_MODEL, ScreenCache, type Fetch, type Version } from '@uxwoz/core'
import { accountRoutes, startAsks, ASKS_MAIL_MS, type AccountExtras } from '../packages/web/src/account.ts'
import { RESEND_URL } from '../packages/web/src/mail.ts'
import { CAPS, people, type People } from '../packages/web/src/people.ts'

const ADDR = '203.0.113.7'
/** A visitor's allowance with sign-up's top-up, in whole micro-dollars as the store keeps it. */
const SIGNED = Math.round((CAPS.visitor + CAPS.topup) * 1e6) / 1e6
const ADMIN = 'owner@example.com'
let clock: { t: number }
let store: People
let mails: { to: string[]; subject: string; text: string }[]
let caches: Map<string, ScreenCache>
let logs: string[]
let routes: ReturnType<typeof accountRoutes>
let extras: AccountExtras
let asks: ReturnType<typeof startAsks>

function make(env: Record<string, string | undefined> = { RESEND_API_KEY: 're_test', UXWOZ_ADMIN_EMAIL: ADMIN }) {
  const f: Fetch = async (url, init) => {
    expect(url).toBe(RESEND_URL)
    mails.push(JSON.parse(init!.body as string))
    return new Response('{"id":"x"}')
  }
  extras = {
    who: (req) => { const t = token(req); return t ? store.byToken(t) : null },
    token,
    address: (req) => req.headers.get('x-real-ip') ?? ADDR,
    cookie: (res, t) => { res.headers.set('Set-Cookie', t ? `uxwoz_who=${t}` : 'uxwoz_who=; Max-Age=0'); return res },
    move: (from, to) => { cacheOf(to).takeIn(cacheOf(from)); caches.delete(from) },
    deleteFile: (id) => { caches.delete(id) },
    io: { fetch: f, env, log: (m) => { logs.push(m) } },
    appUrl: () => 'https://uxwoz.example/',
    now: () => clock.t,
  }
  asks?.()
  asks = startAsks(store, extras)
  extras.asked = () => asks.tick()
  routes = accountRoutes(store, extras)
}
const token = (req: Request) => req.headers.get('cookie')?.match(/uxwoz_who=([a-f0-9]{32})/)?.[1] ?? null
const cacheOf = (id: string) => { let c = caches.get(id); if (!c) caches.set(id, (c = new ScreenCache())); return c }

beforeEach(() => {
  clock = { t: Date.parse('2026-11-11T10:00:00Z') }
  store = people(':memory:', { now: () => new Date(clock.t) })
  mails = []; logs = []; caches = new Map()
  make()
})

type Path = keyof ReturnType<typeof accountRoutes>
const post = (path: Path, body: unknown, who?: string | null, address = ADDR) => routes[path].POST(new Request(`http://x${path}`, {
  method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body),
  headers: { ...(who ? { cookie: `uxwoz_who=${who}` } : {}), 'x-real-ip': address },
}))
const codeOf = (email: string) => mails.findLast((m) => m.to[0] === email.trim().toLowerCase() &&m.subject.startsWith('Your UXWoz code'))!.subject.slice(-6)
const cookieOf = (r: Response) => r.headers.get('Set-Cookie')!.match(/uxwoz_who=([a-f0-9]{32})/)![1]!
const ver = (html: string): Version => ({ html, model: DEFAULT_MODEL, servedModel: null, createdAt: '2026-11-11T00:00:00Z', costUsd: 0.001, costEstimated: false, firstChunkMs: 1, totalMs: 2, finishReason: 'stop' })
function mockup(id: string, app: string, html: string) {
  cacheOf(id).addScreen(app, null, ver(html))
}
/** Signs in by code; the response of /api/verify. */
async function signIn(email: string, who: string | null, address = ADDR) {
  expect((await post('/api/signin', { email }, who, address)).status).toBe(204)
  return post('/api/verify', { email, code: codeOf(email) }, who, address)
}

test('a visitor who verifies keeps their person and mockups and gets the top-up at once, once; the owner gets no mail', async () => {
  const v = store.makeVisitor(ADDR)!
  mockup(v.person.id, 'Dog walks', '<h1>dogs</h1>')
  store.charge(v.person, CAPS.visitor, DEFAULT_MODEL, ADDR)

  expect((await post('/api/signin', { email: ' Ana@Example.com ' }, v.token)).status).toBe(204)
  expect(mails).toHaveLength(1)
  expect(mails[0]!.to).toEqual(['ana@example.com'])
  expect((await post('/api/verify', { email: 'ana@example.com', code: '000000' === codeOf('ana@example.com') ? '111111' : '000000' }, v.token)).status).toBe(400)
  expect(store.person(v.person.id)!.allowance).toBe(CAPS.visitor)
  const r = await post('/api/verify', { email: 'ana@example.com', code: codeOf('ana@example.com') }, v.token)
  expect(r.status).toBe(200)
  const { me, created } = await r.json() as any
  expect(created).toBe(true)
  // The top-up's screens at once.
  expect(me).toEqual({ role: 'user', email: 'ana@example.com', left: CAPS.topup, allowance: SIGNED, paused: false, may: { share: true, exportZip: true } })
  const t = cookieOf(r)
  expect(store.byToken(t)!.id).toBe(v.person.id)
  // The mockups stay where they are; the steps are counted.
  expect(cacheOf(v.person.id).apps().map((a) => a.app)).toEqual(['Dog walks'])
  expect(store.person(v.person.id)!.steps).toEqual(['asked', 'verified'])
  // Signing in again gives nothing more, and the owner is told nothing.
  clock.t += 60_000
  const again = await signIn('ana@example.com', null)
  expect(again.status).toBe(200)
  expect((await again.json() as any).created).toBeUndefined()
  expect(store.person(v.person.id)!.allowance).toBe(SIGNED)
  await asks.tick()
  expect(mails.filter((m) => m.to[0] === ADMIN)).toEqual([])
})

test('a new account with no visitor gets the visitor\'s allowance and the top-up', async () => {
  const r = await signIn('new@example.com', null)
  expect(((await r.json()) as any).me).toMatchObject({ left: SIGNED, allowance: SIGNED })
})

test('signing in to an account moves the visitor\'s mockups in, except a prompt it already has, and deletes the visitor', async () => {
  const first = await signIn('bo@example.com', null)
  const account = store.byToken(cookieOf(first))!
  mockup(account.id, 'A cafe', '<h1>account cafe</h1>')

  const v = store.makeVisitor('198.51.100.1')!
  mockup(v.person.id, 'Dog walks', '<h1>dogs</h1>')
  mockup(v.person.id, 'a cafe', '<h1>visitor cafe</h1>')
  clock.t += 60_000
  const r = await signIn('BO@example.com', v.token, '198.51.100.1')
  expect(r.status).toBe(200)
  expect(((await r.json()) as any).me.email).toBe('bo@example.com')
  expect(store.byToken(cookieOf(r))!.id).toBe(account.id)
  expect(store.person(v.person.id)).toBeNull()
  expect(caches.has(v.person.id)).toBe(false)
  const c = cacheOf(account.id)
  expect(c.apps().map((a) => a.app).sort()).toEqual(['A cafe', 'Dog walks'])
  expect(c.find('a cafe', null)!.versions[0]!.html).toBe('<h1>account cafe</h1>')
})

test('verify: a wrong code is 400 That code is not right; five kill it; a bad body is 400', async () => {
  expect((await post('/api/signin', { email: 'cy@example.com' })).status).toBe(204)
  const code = codeOf('cy@example.com'), wrong = code === '123456' ? '654321' : '123456'
  for (let i = 0; i < 5; i++) {
    const r = await post('/api/verify', { email: 'cy@example.com', code: wrong })
    expect(r.status).toBe(400)
    expect(await r.json()).toEqual({ error: 'That code is not right.' })
  }
  expect((await post('/api/verify', { email: 'cy@example.com', code })).status).toBe(400)
  for (const b of [{ email: 'cy@example.com', code: 'abc' }, { email: 'cy@example.com' }, { email: 1, code }, 'not json', [1]]) expect((await post('/api/verify', b)).status).toBe(400)
})

test('sign-in: a bad email 400; asking never depends on the network\'s accounts; a fourth new account is 429 at verify; one code a minute', async () => {
  for (const b of [{ email: 'nope' }, { email: '' }, {}, { email: ['a@b.co'] }, 'not json', null]) expect((await post('/api/signin', b)).status).toBe(400)
  // Three accounts from one address today; asking for a code is the same 204 for a known email and a new one,
  // so existing users are never locked out; the fourth new account is refused at verify.
  for (const e of ['a1@example.com', 'a2@example.com', 'a3@example.com']) expect((await signIn(e, null)).status).toBe(200)
  clock.t += 60_000
  expect((await signIn('a1@example.com', null)).status).toBe(200)
  const r = await signIn('a4@example.com', null)
  expect(r.status).toBe(429)
  expect(await r.json()).toEqual({ error: 'Sign-ups are full for today.' })
  // A second code for one email within a minute is refused.
  expect((await post('/api/signin', { email: 'a5@example.com' })).status).toBe(204)
  const again = await post('/api/signin', { email: 'a5@example.com' })
  expect(again.status).toBe(429)
  expect((await again.json() as any).error).toContain('wait a minute')
  // From another address, the new one signs up.
  clock.t += 60_000
  expect((await signIn('a4@example.com', null, '192.0.2.9')).status).toBe(200)
})

test('codes asked together cannot make a fourth account from one network: 429 at verify', async () => {
  for (const e of ['b1@example.com', 'b2@example.com', 'b3@example.com', 'b4@example.com']) expect((await post('/api/signin', { email: e })).status).toBe(204)
  for (const e of ['b1@example.com', 'b2@example.com', 'b3@example.com']) expect((await post('/api/verify', { email: e, code: codeOf(e) })).status).toBe(200)
  expect((await post('/api/verify', { email: 'b4@example.com', code: codeOf('b4@example.com') })).status).toBe(429)
})

test('sign-in: 429 past the day\'s emails; 503 in production with no mail key or a mail that failed; the code is logged only off production', async () => {
  store.setCaps({ mailPerDay: 1 })
  expect((await post('/api/signin', { email: 'd@example.com' })).status).toBe(204)
  expect((await post('/api/signin', { email: 'd@example.com' })).status).toBe(429)

  make({ NODE_ENV: 'production' })
  const r = await post('/api/signin', { email: 'e@example.com' })
  expect(r.status).toBe(503)
  expect(await r.json()).toEqual({ error: 'Sign-up is not set up yet.' })

  // Off production with no key the email is logged, code and all; in production it never is.
  make({})
  store.setCaps({ mailPerDay: 100 })
  expect((await post('/api/signin', { email: 'f@example.com' })).status).toBe(204)
  expect(logs.join('\n')).toContain('Your UXWoz code')
  logs = []
  const failing: Fetch = async () => new Response('nope', { status: 500 })
  routes = accountRoutes(store, { ...extras, io: { fetch: failing, env: { NODE_ENV: 'production', RESEND_API_KEY: 're_x' }, log: (m) => { logs.push(m) } } })
  expect((await post('/api/signin', { email: 'g@example.com' })).status).toBe(503)
  expect(logs.join('\n')).not.toMatch(/\d{6}/)
})

test('sign-out deletes the session and clears the cookie', async () => {
  const t = cookieOf(await signIn('h@example.com', null))
  const r = await post('/api/signout', {}, t)
  expect(r.status).toBe(204)
  expect(r.headers.get('Set-Cookie')).toContain('Max-Age=0')
  expect(store.byToken(t)).toBeNull()
  expect((await post('/api/signout', {})).status).toBe(204)
})

test('delete-account with the account\'s own email deletes its file, session and person; another email is 400, a visitor 403', async () => {
  const t = cookieOf(await signIn('i@example.com', null))
  const id = store.byToken(t)!.id
  mockup(id, 'Dog walks', '<h1>dogs</h1>')
  expect((await post('/api/delete-account', { email: 'other@example.com' }, t)).status).toBe(400)
  expect((await post('/api/delete-account', {}, t)).status).toBe(400)
  expect(store.person(id)).not.toBeNull()
  const v = store.makeVisitor(ADDR)!
  expect((await post('/api/delete-account', { email: 'i@example.com' }, v.token)).status).toBe(403)
  expect((await post('/api/delete-account', { email: 'i@example.com' })).status).toBe(403)

  const r = await post('/api/delete-account', { email: ' I@example.com' }, t)
  expect(r.status).toBe(204)
  expect(r.headers.get('Set-Cookie')).toContain('Max-Age=0')
  expect(store.person(id)).toBeNull()
  expect(store.byToken(t)).toBeNull()
  expect(caches.has(id)).toBe(false)
})

test('ask: a note of 1 to 500 characters; the owner hears at once; one open request (409); a visitor must register', async () => {
  const t = cookieOf(await signIn('j@example.com', null))
  mails = []
  expect((await post('/api/ask', { note: '' }, t)).status).toBe(400)
  expect((await post('/api/ask', { note: 'x'.repeat(501) }, t)).status).toBe(400)
  expect((await post('/api/ask', {}, t)).status).toBe(400)
  expect((await post('/api/ask', { note: 'A vet clinic app' }, t)).status).toBe(204)
  expect(mails).toHaveLength(1)
  expect(mails[0]).toMatchObject({ to: [ADMIN], subject: 'UXWoz: j@example.com asks for more' })
  expect(mails[0]!.text).toContain('A vet clinic app')
  expect(mails[0]!.text).toContain('https://uxwoz.example/admin')
  const again = await post('/api/ask', { note: 'Please' }, t)
  expect(again.status).toBe(409)
  expect(mails).toHaveLength(1)

  const v = store.makeVisitor(ADDR)!
  const r = await post('/api/ask', { note: 'Hi' }, v.token)
  expect(r.status).toBe(403)
  expect(((await r.json()) as any).reason).toBe('register')
  expect((await post('/api/ask', { note: 'Hi' })).status).toBe(403)
})

test('the owner gets one mail of requests an hour at most, listing the open ones, none when nothing is new', async () => {
  const ask = async (email: string, note: string) => {
    clock.t += 60_000
    const t = cookieOf(await signIn(email, null, `192.0.2.${mails.length}`))
    expect((await post('/api/ask', { note }, t)).status).toBe(204)
  }
  const owner = () => mails.filter((m) => m.to[0] === ADMIN)
  await ask('k1@example.com', 'First note')
  expect(owner()).toHaveLength(1)
  await ask('k2@example.com', 'Second note')
  await ask('k3@example.com', 'Third note')
  await asks.tick()
  expect(owner()).toHaveLength(1)
  // One answered before the hour is up drops out of the list.
  store.answer(store.openRequests()[0]!.id, false)
  clock.t += ASKS_MAIL_MS
  await asks.tick()
  expect(owner()).toHaveLength(2)
  const m = owner()[1]!
  expect(m.subject).toBe('UXWoz: 2 people ask for more')
  expect(m.text).toContain('k2@example.com spent')
  expect(m.text).toContain('Third note')
  expect(m.text).not.toContain('First note')
  // Nothing new: no mail, however long it waits.
  clock.t += 3 * ASKS_MAIL_MS
  await asks.tick()
  expect(owner()).toHaveLength(2)
})

test('one mail an hour holds across a restart; a request made after it is told of when the hour is up', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-asks-')), 'people.db')
  store = people(file, { now: () => new Date(clock.t) })
  make()
  const owner = () => mails.filter((m) => m.to[0] === ADMIN)
  const t1 = cookieOf(await signIn('m1@example.com', null))
  expect((await post('/api/ask', { note: 'Before the restart' }, t1)).status).toBe(204)
  expect(owner()).toHaveLength(1)
  // A redeploy five minutes later: a new store over the same file, a new check.
  clock.t += 5 * 60_000
  store.close()
  store = people(file, { now: () => new Date(clock.t) })
  make()
  await asks.tick()
  expect(owner()).toHaveLength(1)
  const t2 = cookieOf(await signIn('m2@example.com', null, '192.0.2.50'))
  expect((await post('/api/ask', { note: 'After the restart' }, t2)).status).toBe(204)
  expect(owner()).toHaveLength(1)
  clock.t += ASKS_MAIL_MS - 5 * 60_000 - 1
  await asks.tick()
  expect(owner()).toHaveLength(1)
  clock.t += 1
  await asks.tick()
  expect(owner()).toHaveLength(2)
  expect(owner()[1]!.text).toContain('After the restart')
  asks()
  store.close()
})

test('a blocked person is refused at ask and at verify with the GitHub link, never the owner\'s email', async () => {
  make({ RESEND_API_KEY: 're_test', UXWOZ_ADMIN_EMAIL: ADMIN })
  const t = cookieOf(await signIn('l@example.com', null))
  store.block(store.byToken(t)!.id, true)
  const r = await post('/api/ask', { note: 'Hi' }, t)
  expect(r.status).toBe(403)
  expect(await r.json()).toEqual({ error: 'This account is closed. Write to https://github.com/ZSvedic/uxwoz/issues' })
  clock.t += 60_000
  const again = await signIn('l@example.com', null)
  expect(await again.json()).toEqual({ error: 'This account is closed. Write to https://github.com/ZSvedic/uxwoz/issues' })
})
