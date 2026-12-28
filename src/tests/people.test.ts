// People and money: the store over bun:sqlite, every limit at its edge, with an injected clock.
import { describe, expect, test } from 'bun:test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ASK_USD, CAPS, CODE_AGAIN_MS, CODE_MS, CODES_PER_ADDRESS, SESSION_DAYS, UNKNOWN_USD, network, people, type People, type Person } from '../packages/web/src/people.ts'
import { DEFAULT_MODEL } from '@uxwoz/core'

const IP = '203.0.113.7'
function store(start = '2026-11-11T10:00:00Z') {
  const clock = { t: Date.parse(start) }
  const s = people(':memory:', { now: () => new Date(clock.t) })
  return { s, clock, at: (iso: string) => { clock.t = Date.parse(iso) }, later: (ms: number) => { clock.t += ms } }
}
/** Dollars as the store keeps them: whole micro-dollars. */
const usd = (x: number) => Math.round(x * 1e6) / 1e6
/** A visitor's allowance with sign-up's top-up. */
const SIGNED = usd(CAPS.visitor + CAPS.topup)
const visitor = (s: People, ip = IP) => s.makeVisitor(ip)!.person
/** Spends `usd` for a person in one call. */
const spend = (s: People, p: Person, usd: number, ip = IP) => s.charge(p, usd, DEFAULT_MODEL, ip)
async function signUp(s: People, email: string, visitorId: string | null, ip = IP) {
  const c = s.makeCode(email, visitorId, ip)
  if (typeof c === 'string') throw new Error(c)
  const v = s.verify(email, c.code, visitorId, ip)
  if (typeof v === 'string') throw new Error(v)
  return v
}
/** Every row in every table that names `id`. */
function rowsAbout(s: People, id: string) {
  const tables = s.db.query("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]
  return tables.flatMap(({ name }) => (s.db.query(`SELECT * FROM ${name}`).all() as Record<string, unknown>[])
    .filter((r) => Object.values(r).includes(id)).map((r) => ({ name, r })))
}

describe('people and sessions', () => {
  test('a visitor gets a session token; the database keeps only its hash; sign-out ends it', () => {
    const { s } = store()
    const v = s.makeVisitor(IP)!
    expect(v.token).toMatch(/^[a-f0-9]{32}$/)
    expect(v.person).toMatchObject({ email: null, allowance: CAPS.visitor, spent: 0, blocked: false })
    expect(s.byToken(v.token)!.id).toBe(v.person.id)
    expect(JSON.stringify(s.db.query('SELECT * FROM sessions').all())).not.toContain(v.token)
    expect(s.byToken('f'.repeat(32))).toBeNull()
    expect(s.byToken('not a token')).toBeNull()
    s.signOut(v.token)
    expect(s.byToken(v.token)).toBeNull()
  })

  test('a session not used for 90 days no longer signs in; each use starts the 90 days again, for that session alone', async () => {
    const { s, later } = store()
    const DAYS = SESSION_DAYS * 86_400_000
    const v = s.makeVisitor(IP)!
    later(DAYS)
    expect(s.byToken(v.token)!.id).toBe(v.person.id)
    later(DAYS)
    expect(s.byToken(v.token)!.id).toBe(v.person.id)
    // Signed in on a second browser: using that one does not keep the first.
    const second = (await signUp(s, 'ana@example.com', v.person.id)).token
    later(DAYS)
    expect(s.byToken(second)!.id).toBe(v.person.id)
    later(1)
    expect(s.byToken(v.token)).toBeNull()
    expect(s.byToken(second)!.id).toBe(v.person.id)
  })

  test('a database from before sessions kept their last use: every session still signs in', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-old-')), 'old.db')
    const old = people(file, { now: () => new Date('2026-01-01T00:00:00Z') })
    const v = old.makeVisitor(IP)!
    old.db.exec('ALTER TABLE sessions DROP COLUMN seen')
    old.close()
    let t = Date.parse('2026-12-22T00:00:00Z')
    const s = people(file, { now: () => new Date(t) })
    expect(s.byToken(v.token)!.id).toBe(v.person.id)
    t += SESSION_DAYS * 86_400_000 + 1
    expect(s.byToken(v.token)).toBeNull()
    s.close()
  })

  test('20 new visitors a day per address, then none until the next UTC day', () => {
    const { s, at } = store('2026-11-11T23:00:00Z')
    for (let i = 0; i < 20; i++) expect(s.makeVisitor(IP)).not.toBeNull()
    expect(s.makeVisitor(IP)).toBeNull()
    expect(s.makeVisitor('198.51.100.1')).not.toBeNull()
    at('2026-11-12T00:00:01Z')
    expect(s.makeVisitor(IP)).not.toBeNull()
  })
})

describe('the address', () => {
  test('IPv6 counts by its /64; IPv4-mapped as IPv4', () => {
    expect(network('2001:db8:1:2:aaaa::1')).toBe('2001:db8:1:2::/64')
    expect(network('2001:0db8:0001:0002:ffff:1:2:3')).toBe('2001:db8:1:2::/64')
    expect(network('[2001:db8::5]')).toBe('2001:db8:0:0::/64')
    expect(network('fe80::1%en0')).toBe('fe80:0:0:0::/64')
    expect(network('::ffff:203.0.113.7')).toBe('203.0.113.7')
    expect(network(' 203.0.113.7 ')).toBe('203.0.113.7')
  })

  test('an address is stored only as an HMAC under a salt made new each UTC day, never raw', () => {
    const { s, at } = store()
    const a = s.addressOf('2001:db8:1:2::1')
    expect(a).toMatch(/^[a-f0-9]{64}$/)
    expect(s.addressOf('2001:db8:1:2:ffff::9')).toBe(a)
    expect(s.addressOf('2001:db8:1:3::1')).not.toBe(a)
    at('2026-11-12T00:00:00Z')
    expect(s.addressOf('2001:db8:1:2::1')).not.toBe(a)
    // The raw address is never stored.
    spend(s, visitor(s), 0.01)
    expect(JSON.stringify(s.db.query('SELECT * FROM addresses').all())).not.toContain('203.0.113')
  })

})

describe('the meter', () => {
  test('the allowance refuses at or over what was given: one cent under, at, over', () => {
    const { s } = store()
    const p = visitor(s)
    spend(s, p, usd(CAPS.visitor - 0.01))
    expect(s.mayCall(p, IP)).toBeNull()
    spend(s, p, 0.01)
    expect(s.mayCall(p, IP)).toBe('allowance')
    spend(s, p, 0.01)
    expect(s.mayCall(p, IP)).toBe('allowance')
    expect(s.person(p.id)!.spent).toBe(usd(CAPS.visitor + 0.01))
  })

  test('money is whole micro-dollars: many small calls add up exactly', () => {
    const { s } = store()
    const p = visitor(s)
    for (let i = 0; i < 250; i++) spend(s, p, 0.002)
    expect(s.person(p.id)!.spent).toBe(0.5)
    expect(s.mayCall(p, IP)).toBe('allowance')
  })

  test('a cost that never arrived costs UNKNOWN_USD, and a calls row', () => {
    const { s } = store()
    const p = visitor(s)
    s.charge(p, null, DEFAULT_MODEL, IP)
    expect(s.person(p.id)!.spent).toBe(UNKNOWN_USD)
    expect(s.db.query('SELECT person, usd, model FROM calls').all()).toEqual([{ person: p.id, usd: Math.round(UNKNOWN_USD * 1e6), model: DEFAULT_MODEL }])
  })

  test('visitors from one address share its daily cap: under, at, over', () => {
    const { s, at } = store()
    const [a, b, c, d, e, f] = [visitor(s), visitor(s), visitor(s), visitor(s), visitor(s), visitor(s)]
    // Five visitors spend the cap but a cent between them, each within their own allowance.
    const fifth = usd((CAPS.addressUsd - 0.01) / 5)
    expect(fifth).toBeLessThan(CAPS.visitor)
    for (const p of [a, b, c, e]) spend(s, p, fifth)
    spend(s, f, usd(CAPS.addressUsd - 0.01 - 4 * fifth))
    expect(s.mayCall(d, IP)).toBeNull()
    spend(s, c, 0.01)
    expect(s.mayCall(d, IP)).toBe('address')
    spend(s, d, 0.01)
    expect(s.mayCall(d, IP)).toBe('address')
    expect(s.mayCall(d, '198.51.100.1')).toBeNull()
    at('2026-11-12T00:00:00Z')
    expect(s.mayCall(d, IP)).toBeNull()
  })

  test("a registered user's calls do not count against the address", async () => {
    const { s } = store()
    const u = (await signUp(s, 'ana@example.com', visitor(s).id)).person
    s.give(u.id, 1)
    spend(s, u, 0.5)
    expect(s.mayCall(visitor(s), IP)).toBeNull()
    expect(s.mayCall(u, IP)).toBeNull()
  })

  test('the public pauses at $25 a day, then the next UTC day opens again', async () => {
    const { s, at } = store('2026-11-11T23:59:00Z')
    const rich = visitor(s, '198.51.100.9')
    s.give(rich.id, 1000)
    const u = (await signUp(s, 'ana@example.com', null)).person
    s.charge(rich, 24.99, DEFAULT_MODEL, '198.51.100.9')
    expect(s.mayCall(u, IP)).toBeNull()
    expect(s.paused()).toBe(false)
    s.charge(rich, 0.01, DEFAULT_MODEL, '198.51.100.9')
    expect(s.mayCall(u, IP)).toBe('paused')
    expect(s.paused()).toBe(true)
    at('2026-11-12T00:00:00Z')
    expect(s.mayCall(u, IP)).toBeNull()
    expect(s.spent()).toEqual({ today: 0, month: 25 })
  })

  test('guests stop at 70% of the day, reservations counted; registered users go on; the order is blocked, paused, guests; the next UTC day opens again', async () => {
    const { s, at } = store('2026-11-11T23:00:00Z')
    const rich = visitor(s, '198.51.100.9')
    s.give(rich.id, 1000)
    const p = visitor(s)
    const u = (await signUp(s, 'ana@example.com', null)).person
    s.charge(rich, 17.49, DEFAULT_MODEL, '198.51.100.9')
    expect(s.mayCall(p, IP)).toBeNull()
    s.charge(rich, 0.01, DEFAULT_MODEL, '198.51.100.9')
    expect(s.mayCall(p, IP)).toBe('guests')
    expect(s.reserve(p, IP)).toBe('guests')
    expect(s.mayCall(u, IP)).toBeNull()
    expect(s.paused()).toBe(false)
    // Reservations count: a guest is refused while the running calls would pass the 70%.
    s.charge(rich, -0.01, DEFAULT_MODEL, '198.51.100.9')
    expect(s.mayCall(p, IP)).toBeNull()
    const holds = [0, 1, 2].map(() => s.reserve(u, IP))
    expect(holds.every((h) => typeof h === 'function')).toBe(true)
    expect(s.mayCall(p, IP)).toBe('guests')
    for (const h of holds) (h as () => void)()
    expect(s.mayCall(p, IP)).toBeNull()
    // Order: blocked, paused, then guests before allowance and address.
    spend(s, p, 0.1)
    s.charge(rich, 0.01, DEFAULT_MODEL, '198.51.100.9')
    expect(s.mayCall(p, IP)).toBe('guests')
    s.setMode('starters')
    expect(s.mayCall(p, IP)).toBe('paused')
    s.block(p.id, true)
    expect(s.mayCall(p, IP)).toBe('blocked')
    s.block(p.id, false); s.setMode('open')
    // Unblocked and open again: the day is past 70%, so a fresh guest still reads guests; a registered user goes on.
    expect(s.mayCall(visitor(s), IP)).toBe('guests')
    expect(s.mayCall(u, IP)).toBeNull()
    at('2026-11-12T00:00:00Z')
    expect(s.mayCall(visitor(s), IP)).toBeNull()
    // The mode `starters` pauses a fresh visitor under every cap.
    s.setMode('starters')
    expect(s.mayCall(visitor(s), IP)).toBe('paused')
  })

  test('the public pauses at $100 a month, then the next month opens again', () => {
    const { s, at } = store('2026-11-01T12:00:00Z')
    const rich = visitor(s, '198.51.100.9')
    s.give(rich.id, 1000)
    const p = visitor(s)
    for (let d = 1; d <= 4; d++) { at(`2026-11-0${d}T12:00:00Z`); s.charge(rich, 24.9, DEFAULT_MODEL, '198.51.100.9') }
    at('2026-11-05T12:00:00Z')
    s.charge(rich, 0.39, DEFAULT_MODEL, '198.51.100.9')
    expect(s.spent().month).toBe(99.99)
    expect(s.mayCall(p, IP)).toBeNull()
    s.charge(rich, 0.01, DEFAULT_MODEL, '198.51.100.9')
    expect(s.mayCall(p, IP)).toBe('paused')
    at('2026-11-30T23:59:59Z')
    expect(s.mayCall(p, IP)).toBe('paused')
    at('2026-12-01T00:00:00Z')
    expect(s.mayCall(p, IP)).toBeNull()
  })

  test('a person holds one paid request at a time; another person is not held', () => {
    const { s } = store()
    const [p, q] = [visitor(s), visitor(s)]
    const release = s.hold(p.id)!
    expect(release).toBeFunction()
    expect(s.hold(p.id)).toBeNull()
    expect(s.hold(q.id)).not.toBeNull()
    release(); release()
    expect(s.hold(p.id)).not.toBeNull()
  })

  test('two calls racing past a cap are both let in, the overshoot is theirs, the next is refused', async () => {
    const { s } = store()
    const [a, b] = [visitor(s), visitor(s)]
    s.give(a.id, CAPS.addressUsd); s.give(b.id, 1)
    spend(s, a, usd(CAPS.addressUsd - 0.01))
    const checks = await Promise.all([a, b].map(async (p) => s.mayCall(p, IP)))
    expect(checks).toEqual([null, null])
    await Promise.all([a, b].map(async (p) => spend(s, p, 0.008)))
    const row = s.db.query('SELECT usd FROM addresses').get() as { usd: number }
    expect(row.usd).toBe(Math.round((CAPS.addressUsd - 0.01 + 2 * 0.008) * 1e6))
    expect(s.mayCall(a, IP)).toBe('address')
    expect(s.mayCall(b, IP)).toBe('address')
  })

  test('the caps change; a bad value is ignored; a new visitor gets the new allowance', () => {
    const { s } = store()
    expect(s.settings()).toEqual({ mode: 'open', caps: CAPS })
    s.setCaps({ visitor: 0.2, dayUsd: -1, monthUsd: NaN } as any)
    expect(s.settings().caps).toEqual({ ...CAPS, visitor: 0.2 })
    expect(visitor(s).allowance).toBe(0.2)
  })


})

describe('sign-in codes', () => {
  test('a code is six digits, good for 15 minutes', () => {
    const { s, later } = store()
    const c = s.makeCode('Ana@Example.com ', null, IP) as { code: string }
    expect(c.code).toMatch(/^\d{6}$/)
    later(CODE_MS)
    expect(s.checkCode('ana@example.com', c.code)).toBe(true)
    const d = s.makeCode('ana@example.com', null, IP) as { code: string }
    later(CODE_MS + 1)
    expect(s.checkCode('ana@example.com', d.code)).toBe(false)
  })

  test('a code works once, and a new one replaces the old', () => {
    const { s, later } = store()
    const a = s.makeCode('ana@example.com', null, IP) as { code: string }
    let b: { code: string }
    do { later(CODE_AGAIN_MS); b = s.makeCode('ana@example.com', null, IP) as { code: string } } while (b.code === a.code)
    expect(s.checkCode('ana@example.com', a.code)).toBe(false)
    expect(s.checkCode('ana@example.com', b.code)).toBe(true)
    expect(s.checkCode('ana@example.com', b.code)).toBe(false)
  })

  test('a code dies after 5 wrong tries; the fourth still leaves it alive', () => {
    const { s } = store()
    const wrong = (c: string) => String((Number(c) + 1) % 1_000_000).padStart(6, '0')
    const a = s.makeCode('ana@example.com', null, IP) as { code: string }
    for (let i = 0; i < 4; i++) expect(s.checkCode('ana@example.com', wrong(a.code))).toBe(false)
    expect(s.checkCode('ana@example.com', a.code)).toBe(true)
    const b = s.makeCode('ana@example.com', null, IP) as { code: string }
    for (let i = 0; i < 5; i++) expect(s.checkCode('ana@example.com', wrong(b.code))).toBe(false)
    expect(s.checkCode('ana@example.com', b.code)).toBe(false)
  })

  test('a bad email is refused; the day\'s mail cap; 3 new accounts a day per address, refused at verify only', async () => {
    const { s, at, later } = store()
    expect(s.makeCode('ana', null, IP)).toBe('email')
    expect(s.makeCode('ana@example', null, IP)).toBe('email')
    for (const n of [1, 2, 3]) await signUp(s, `u${n}@example.com`, null)
    // Asking for a code never depends on the address's accounts: the fourth new one is refused at verify.
    const four = s.makeCode('u4@example.com', null, IP) as { code: string }
    expect(s.verify('u4@example.com', four.code, null, IP)).toBe('address')
    later(CODE_AGAIN_MS)
    expect(s.makeCode('u1@example.com', null, IP)).toHaveProperty('code')
    at('2026-11-12T00:00:00Z')
    expect(s.makeCode('u4@example.com', null, IP)).toHaveProperty('code')
    // Each code counts its mail when it is made: u4's is the day's first.
    for (let i = 0; i < CAPS.mailPerDay - 2; i++) s.mailed()
    expect(s.makeCode('u5@example.com', null, IP)).toHaveProperty('code')
    expect(s.mailToday()).toBe(100)
    later(CODE_AGAIN_MS)
    expect(s.makeCode('u5@example.com', null, IP)).toBe('mail')
    at('2026-11-13T00:00:00Z')
    expect(s.mailToday()).toBe(0)
  })

  test('a network asks for 10 codes a day, an email for one a minute', () => {
    const { s, later, at } = store()
    expect(s.makeCode('a@example.com', null, IP)).toHaveProperty('code')
    expect(s.makeCode('A@example.com ', null, IP)).toBe('soon')
    expect(s.makeCode('a@example.com', null, '198.51.100.1')).toBe('soon')
    later(CODE_AGAIN_MS - 1)
    expect(s.makeCode('a@example.com', null, IP)).toBe('soon')
    later(1)
    expect(s.makeCode('a@example.com', null, IP)).toHaveProperty('code')
    for (let n = 3; n <= CODES_PER_ADDRESS; n++) expect(s.makeCode(`n${n}@example.com`, null, IP)).toHaveProperty('code')
    expect(s.makeCode('late@example.com', null, IP)).toBe('codes')
    expect(s.makeCode('late@example.com', null, '198.51.100.1')).toHaveProperty('code')
    at('2026-11-12T00:00:00Z')
    expect(s.makeCode('late2@example.com', null, IP)).toHaveProperty('code')
  })

})

describe('verify: takeover and merge', () => {
  test('a new email takes over the visitor; the top-up comes with it, once', async () => {
    const { s, later } = store()
    const v = s.makeVisitor(IP)!
    spend(s, v.person, CAPS.visitor)
    expect(s.mayCall(v.person, IP)).toBe('allowance')
    const r = await signUp(s, 'ana@example.com', v.person.id)
    expect(r.merged).toBeNull()
    expect(r.person).toEqual({ id: v.person.id, email: 'ana@example.com', created: v.person.created, seen: v.person.seen, allowance: SIGNED, spent: CAPS.visitor, blocked: false, steps: ['asked'] })
    expect(s.byToken(r.token)!.id).toBe(v.person.id)
    expect(s.mayCall(r.person, IP)).toBeNull()
    later(60_000)
    expect((await signUp(s, 'ana@example.com', null)).person.allowance).toBe(SIGNED)
  })

  test('the top-up follows its cap; an account with no visitor gets both', async () => {
    const { s } = store()
    s.setCaps({ topup: 0.5 })
    expect((await signUp(s, 'bo@example.com', null)).person.allowance).toBe(usd(CAPS.visitor + 0.5))
  })

  test('a database from when the top-up waited gives each waiting top-up at start, once', () => {
    const dir = mkdtempSync(join(tmpdir(), 'uxwoz-old-'))
    const file = join(dir, 'old.db')
    const old = people(file)
    old.db.exec('ALTER TABLE people ADD COLUMN topupDue INTEGER')
    const a = old.makeVisitor(IP)!.person, b = old.makeVisitor(IP)!.person
    old.db.query("UPDATE people SET email = 'a@example.com', topupDue = 1 WHERE id = ?").run(a.id)
    old.db.query("INSERT INTO settings (key, value) VALUES ('caps', '{\"topupHours\":12,\"visitor\":0.2}')").run()
    old.db.query("DELETE FROM settings WHERE key = 'dollars'").run() // a database from before the dollars
    old.close()
    const s = people(file)
    expect(s.person(a.id)!.allowance).toBe(SIGNED)
    expect(s.person(b.id)!.allowance).toBe(CAPS.visitor)
    // The old visitor allowance, saved with the caps, goes back to the default.
    expect(s.settings().caps).toEqual(CAPS)
    s.close()
    expect(people(file).person(a.id)!.allowance).toBe(SIGNED)
  })

  test('caps saved with the old allowances ($0.20, $0.32) get the new ones; the other caps and people\'s balances stay', () => {
    expect([CAPS.visitor, CAPS.topup]).toEqual([0.5, 0.5])
    const dir = mkdtempSync(join(tmpdir(), 'uxwoz-old-'))
    const file = join(dir, 'old.db')
    const old = people(file)
    old.setCaps({ visitor: 0.2, topup: 0.32, dayUsd: 4 })
    old.db.query("DELETE FROM settings WHERE key = 'dollars'").run() // a database from before the dollars
    const p = old.makeVisitor(IP)!.person
    expect(p.allowance).toBe(0.2)
    old.close()
    const s = people(file)
    expect(s.settings().caps).toEqual({ ...CAPS, dayUsd: 4 })
    expect(s.person(p.id)!.allowance).toBe(0.2)
    // It runs once: $0.20 set on purpose afterwards stays across restarts.
    s.setCaps({ visitor: 0.2, topup: 0.32 })
    s.close()
    const again = people(file)
    expect([again.settings().caps.visitor, again.settings().caps.topup]).toEqual([0.2, 0.32])
    again.close()
    expect(people(file).settings().caps.visitor).toBe(0.2)
  })

  test('caps saved at the old launch sizes ($0.60, $3, $20) get the new ones, once; a cap chosen otherwise stays', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-caps-')), 'old.db')
    const old = people(file)
    old.setCaps({ addressUsd: 0.6, dayUsd: 3, monthUsd: 30 })
    old.db.query("DELETE FROM settings WHERE key = 'launchCaps'").run() // a database from before XWZ023
    old.close()
    const s = people(file)
    expect(s.settings().caps).toEqual({ ...CAPS, monthUsd: 30 })
    // It runs once: $3 set on purpose afterwards stays across restarts.
    s.setCaps({ dayUsd: 3 })
    s.close()
    expect(people(file).settings().caps.dayUsd).toBe(3)
  })

  test('a new database never takes an owner\'s $0.20 away', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-new-')), 'new.db')
    const s = people(file)
    s.setCaps({ visitor: 0.2 })
    s.close()
    expect(people(file).settings().caps.visitor).toBe(0.2)
  })

  test('signing in to an existing account merges the visitor: its rows go, the day keeps its money', async () => {
    const { s, later } = store()
    const account = (await signUp(s, 'ana@example.com', visitor(s).id)).person
    const v = s.makeVisitor(IP)!
    spend(s, v.person, 0.05)
    later(CODE_AGAIN_MS)
    const r = await signUp(s, 'ANA@example.com', v.person.id)
    expect(r.person.id).toBe(account.id)
    expect(r.merged).toBe(v.person.id)
    expect(s.byToken(v.token)).toBeNull()
    expect(s.person(v.person.id)).toBeNull()
    expect(rowsAbout(s, v.person.id)).toEqual([])
    expect(s.spent().today).toBe(0.05)
  })

  test('signing in from a registered session or none merges nothing', async () => {
    const { s, later } = store()
    const a = (await signUp(s, 'ana@example.com', visitor(s).id)).person
    const b = (await signUp(s, 'bo@example.com', null)).person
    expect(b).toMatchObject({ email: 'bo@example.com', allowance: SIGNED })
    later(CODE_AGAIN_MS)
    const r = await signUp(s, 'ana@example.com', b.id)
    expect(r).toMatchObject({ person: { id: a.id }, merged: null })
    expect(s.person(b.id)).not.toBeNull()
  })
})

describe('requests, steps, shares, the admin', () => {
  test('a quota request: registered only, one open, the note 1 to 500 characters', async () => {
    const { s } = store()
    const v = visitor(s)
    expect(s.ask(v.id, 'more')).toBe('register')
    const u = (await signUp(s, 'ana@example.com', null)).person
    expect(s.ask(u.id, '  ')).toBe('note')
    expect(s.ask(u.id, 'x'.repeat(501))).toBe('note')
    const id = s.ask(u.id, 'x'.repeat(500)) as number
    expect(id).toBeNumber()
    expect(s.ask(u.id, 'again')).toBe('open')
    expect(s.lastRequest(u.id)).toMatchObject({ id, answer: null, email: 'ana@example.com' })
    const a = s.answer(id, true)!
    expect(a.person.allowance).toBe(usd(SIGNED + ASK_USD))
    expect(a.request).toMatchObject({ answer: 'approved', usd: ASK_USD })
    expect(s.answer(id, true)).toBeNull()
    const id2 = s.ask(u.id, 'again') as number
    expect(s.answer(id2, false)!.person.allowance).toBe(usd(SIGNED + ASK_USD))
    const id3 = s.ask(u.id, 'once more') as number
    expect(s.answer(id3, true, 0.2)!.person.allowance).toBe(usd(SIGNED + ASK_USD + 0.2))
  })

  test('steps count once per person; arrived at most 50 a day per address', () => {
    const { s, at } = store()
    const p = visitor(s)
    expect(s.step(p.id, 'own', IP)).toBe(true)
    expect(s.step(p.id, 'own', IP)).toBe(false)
    expect(s.step(null, 'own', IP)).toBe(false)
    expect(s.step(p.id, 'nonsense' as any, IP)).toBe(false)
    for (let i = 0; i < 50; i++) expect(s.step(null, 'arrived', IP)).toBe(true)
    expect(s.step(null, 'arrived', IP)).toBe(false)
    expect(s.step(null, 'arrived', '198.51.100.1')).toBe(true)
    expect(s.person(p.id)!.steps).toEqual(['own'])
    at('2026-11-12T08:00:00Z')
    expect(s.step(null, 'arrived', IP)).toBe(true)
    expect(s.steps()).toEqual([{ day: '2026-11-12', arrived: 1 }, { day: '2026-11-11', own: 1, arrived: 51 }])
    at('2026-12-11T08:00:00Z')
    expect(s.steps().map((d) => d.day)).toEqual(['2026-11-12'])
  })

  test('XWZ077: everybody who asks for a code counts, once, also who is no person yet; never fewer than verified', () => {
    const { s, later } = store()
    const ask = (email: string, who: string | null = null) => { later(CODE_AGAIN_MS); const c = s.makeCode(email, who, IP); if (typeof c === 'string') throw new Error(c); return c.code }
    const enter = (email: string, code: string, who: string | null = null) => { const v = s.verify(email, code, who, IP); if (typeof v === 'string') throw new Error(v); s.step(v.person.id, 'verified', IP); return v.person }
    const counts = () => { const { asked = 0, verified = 0 } = s.steps()[0]!; return [asked, verified] }
    // Nobody yet: two emails on one network, one asking twice, then registering.
    ask('ana@example.com')
    const code = ask('ana@example.com')
    ask('gave-up@example.com')
    expect(counts()).toEqual([2, 0])
    const ana = enter('ana@example.com', code)
    expect([counts(), s.person(ana.id)!.steps]).toEqual([[2, 1], ['asked', 'verified']])
    // Ana again, from a browser that does not know her.
    enter('ana@example.com', ask('ana@example.com'))
    expect(counts()).toEqual([2, 1])
    // Asked with nothing drawn, then drew (a visitor now) and asked again; then with another email: one person.
    ask('ben@example.com')
    const v = visitor(s)
    ask('ben@example.com', v.id)
    enter('ben2@example.com', ask('ben2@example.com', v.id), v.id)
    expect(counts()).toEqual([3, 2])
  })

  test('XWZ104: with counted false, asking, registering and any step leave the day\'s counts and the address\'s alone', () => {
    const { s, later } = store()
    const v = visitor(s)
    for (let i = 0; i < 60; i++) expect(s.step(null, 'arrived', IP, false)).toBe(false)
    const c = s.makeCode('ana@example.com', v.id, IP, false) as { code: string }
    const done = s.verify('ana@example.com', c.code, v.id, IP, false) as { person: Person }
    expect(s.step(done.person.id, 'verified', IP, false)).toBe(false)
    expect(s.steps()).toEqual([])
    expect(s.person(v.id)!.steps).toEqual(['asked', 'verified'])
    // Signing in again in a browser that counts is no new account; somebody else is, and the address has its 50 left.
    later(CODE_AGAIN_MS)
    const again = s.verify('ana@example.com', (s.makeCode('ana@example.com', null, IP) as { code: string }).code, null, IP) as { person: Person }
    expect(s.step(again.person.id, 'verified', IP)).toBe(false)
    expect(s.steps()).toEqual([])
    for (let i = 0; i < 50; i++) expect(s.step(null, 'arrived', IP)).toBe(true)
  })

  test('XWZ077: a visitor whose first email is registered in another browser, and then registers a second, is two who asked', () => {
    // The second email asked for after the first one is registered, and before.
    for (const before of [false, true]) {
      const { s, later } = store()
      const ask = (email: string, who: string) => { later(CODE_AGAIN_MS); return (s.makeCode(email, who, IP) as { code: string }).code }
      const enter = (email: string, code: string, who: string | null) => s.step((s.verify(email, code, who, IP) as { person: Person }).person.id, 'verified', IP)
      const v = visitor(s), first = ask('a@example.com', v.id)
      const early = before ? ask('b@example.com', v.id) : ''
      enter('a@example.com', first, null)
      expect(s.steps()[0]).toMatchObject({ asked: 1, verified: 1 })
      enter('b@example.com', early || ask('b@example.com', v.id), v.id)
      expect(s.steps()[0]).toMatchObject({ asked: 2, verified: 2 })
    }
  })

  test('XWZ077: an expired code takes its email with it, at the next code or the daily clean-up; a good one stays', () => {
    const { s, later } = store()
    const emails = () => (s.db.query('SELECT email FROM codes ORDER BY email').all() as { email: string }[]).map((r) => r.email)
    s.makeCode('never@example.com', null, IP)
    later(CODE_MS)
    s.makeCode('ana@example.com', null, IP)
    expect(emails()).toEqual(['ana@example.com', 'never@example.com'])
    later(1)
    s.makeCode('ben@example.com', null, IP)
    expect(emails()).toEqual(['ana@example.com', 'ben@example.com'])
    later(CODE_MS + 1)
    s.sweepCodes()
    expect(emails()).toEqual([])
  })

  test('the share-token index follows add, move and remove', () => {
    const { s } = store()
    const [a, b] = [visitor(s), visitor(s)]
    s.addShare('abc123', a.id)
    expect(s.shareOwner('abc123')).toBe(a.id)
    s.moveShares(a.id, b.id)
    expect(s.shareOwner('abc123')).toBe(b.id)
    s.removeShare('abc123')
    expect(s.shareOwner('abc123')).toBeNull()
  })

  test("the admin's summary counts spend, people, requests, steps and mail; give and block", async () => {
    const { s } = store()
    const v = visitor(s)
    const u = (await signUp(s, 'ana@example.com', null)).person
    spend(s, v, 0.03)
    s.ask(u.id, 'for a demo')
    s.step(v.id, 'own', IP)
    expect(s.give(v.id, 0.05)!.allowance).toBe(usd(CAPS.visitor + 0.05))
    expect(s.give(v.id, -1)!.allowance).toBe(0)
    expect(s.block(u.id, true)!.blocked).toBe(true)
    const sum = s.summary()
    expect(sum.spent).toEqual({ today: 0.03, month: 0.03 })
    expect(sum.mode).toBe('open')
    expect(sum.people.map((p) => p.id).sort()).toEqual([v.id, u.id].sort())
    expect(sum.requests).toMatchObject([{ person: u.id, email: 'ana@example.com', note: 'for a demo', answer: null }])
    expect(sum.steps).toEqual([{ day: '2026-11-11', asked: 1, own: 1 }])
    // The sign-up's code mail, counted when the code was made.
    expect(sum.mailToday).toBe(1)
  })

  test('deleting a person leaves no row about them; the day still counts the money', async () => {
    const { s } = store()
    const r = await signUp(s, 'ana@example.com', visitor(s).id)
    const id = r.person.id
    spend(s, r.person, 0.04)
    s.ask(id, 'more')
    s.addShare('tok1', id)
    s.makeCode('ana@example.com', id, IP)
    s.step(id, 'verified', IP)
    s.deletePerson(id)
    expect(rowsAbout(s, id)).toEqual([])
    expect(JSON.stringify(s.db.query('SELECT * FROM codes').all())).not.toContain('ana@example.com')
    expect(s.byToken(r.token)).toBeNull()
    expect(s.spent().today).toBe(0.04)
  })

  test('a visitor idle 30 days is due for deletion; a request (byToken) marks them seen again', async () => {
    const { s, later } = store()
    const old = s.makeVisitor(IP)!
    const user = (await signUp(s, 'ana@example.com', null)).person
    later(30 * 86_400_000)
    const fresh = visitor(s)
    expect(s.idleVisitors()).toEqual([])
    later(1)
    expect(s.idleVisitors()).toEqual([old.person.id])
    s.byToken(old.token)
    expect(s.idleVisitors()).toEqual([])
    expect([user.id, fresh.id]).not.toContain(old.person.id)
  })
})

test('the database file keeps sessions, spend and mode across a reopen', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-people-')), 'uxwoz.db')
  const a = people(file)
  const v = a.makeVisitor(IP)!
  a.charge(v.person, 0.01, DEFAULT_MODEL, IP)
  a.setMode('starters')
  a.close()
  const b = people(file)
  expect(b.byToken(v.token)!.spent).toBe(0.01)
  expect(b.settings().mode).toBe('starters')
  b.close()
})
