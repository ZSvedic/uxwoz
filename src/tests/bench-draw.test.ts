// The design benchmark's option (Bench in core's providers.ts) and its draw step (scripts/bench/draw.ts), with a fake
// provider: no cassette, no network.
import { afterAll, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_MODEL, MODELS, SYSTEM_PROMPT, ScreenCache, generateScreen, type Fetch } from '@uxwoz/core'
import { createServer } from '@uxwoz/web/src/server.ts'
import { run, type MockRecord } from '../scripts/bench/draw.ts'
import { FAMILY, familyOf } from '../scripts/bench/rate.ts'
import { SETTINGS, configFor, settingOf } from '../scripts/bench/settings.ts'
import { ledgerTotal, readLedger } from '../scripts/bench/spend.ts'

/** The key's usage as OpenRouter would say it: the baseline spend.ts writes, nothing spent since. */
const usage = async () => 201.45

const sse = (...events: object[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')
const env = { OPENROUTER_API_KEY: 'fake' }
const screen = (title: string, cost: number | null = 0.002) => sse(
  { model: 'served/model', choices: [{ delta: { content: `<title>${title}</title><main><h1>${title}</h1>` } }] },
  { model: 'served/model', choices: [{ delta: { content: '<a data-action="@more: more of it">More</a></main>' }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 20, cost } },
)
/** A provider that answers each call with `answer(body)` and keeps every body it was sent. */
function provider(answer: (body: any) => Response | Promise<Response>) {
  const bodies: any[] = []
  const f: Fetch = async (url, init) => {
    if (url.endsWith('/key')) return Response.json({ data: { usage: 1 } })
    const body = JSON.parse(String(init?.body))
    bodies.push(body)
    return answer(body)
  }
  return { f, bodies }
}
const ok = (title = 'A mock', cost: number | null = 0.002) => new Response(screen(title, cost), { headers: { 'Content-Type': 'text/event-stream' } })
const drain = async (g: AsyncIterable<unknown>) => { for await (const _ of g) { /* drain */ } }

const dirs: string[] = []
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'uxwoz-bench-test-')); dirs.push(d); return d }
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))

test('without the option a screen call sends the app\'s bytes; with it, the bench model and max tokens, the same prompt', async () => {
  const p = provider(() => ok())
  await drain(generateScreen({ user: 'Shop', model: DEFAULT_MODEL, fetch: p.f, env }))
  const st = settingOf('haiku')!
  await drain(generateScreen({ user: 'Shop', model: st.id as never, fetch: p.f, env, bench: { models: { [st.id]: configFor(st) }, maxTokens: 1234 } }))
  const [app, bench] = p.bodies
  expect(app.messages[0].content[0].text).toBe(SYSTEM_PROMPT)
  expect(app.max_tokens).toBe(MODELS[DEFAULT_MODEL].maxTokens)
  expect(app.model).toBe(MODELS[DEFAULT_MODEL].model)
  expect(bench.messages[0].content[0].text).toBe(SYSTEM_PROMPT)
  expect(bench.max_tokens).toBe(1234)
  expect(bench.reasoning).toEqual({ enabled: false })
  expect(bench.provider.order).toEqual(['anthropic'])
})

test('the option\'s deadline ends a slow screen', async () => {
  const stall: Fetch = async (_u, init) => new Response(new ReadableStream({ start(c) { init?.signal?.addEventListener('abort', () => c.error(init.signal!.reason)) } }), { headers: { 'Content-Type': 'text/event-stream' } })
  const st = settingOf('sonnet')!
  const slow = drain(generateScreen({ user: 'Shop', model: st.id as never, fetch: stall, env, bench: { models: { [st.id]: configFor(st) }, deadlineMs: 50 } }))
  await expect(slow).rejects.toThrow('no complete screen within 0.05 s')
})

test('the server takes a bench model only with the option, and refuses one that shadows an app model', async () => {
  const st = settingOf('flash')!
  const post = (url: URL) => fetch(new URL('/api/screen', url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'Shop', model: 'flash' }) })
  const plain = createServer({ port: 0, cache: new ScreenCache(), fetch: provider(() => ok()).f, env, log: () => {} })
  const bench = createServer({ port: 0, cache: new ScreenCache(), fetch: provider(() => ok()).f, env, log: () => {}, bench: { models: { flash: configFor(st) } } })
  try {
    expect((await post(plain.url)).status).toBe(400)
    const res = await post(bench.url)
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('"type":"version"')
  } finally {
    plain.stop(true)
    bench.stop(true)
  }
  expect(() => createServer({ port: 0, bench: { models: { 'claude-haiku-5.5': configFor(st) } } })).toThrow('an id of its own')
})

test('draw: frozen Homes, then each setting\'s Home and two follow-ups, a record each; money counted; resumes', async () => {
  const dir = tmp()
  let throttled = 0
  const p = provider((b) => {
    if (b.model === 'google/gemini-3.8-flash') return new Response('bad request', { status: 400 })
    // The first call of sonnet is throttled once: it is sent again.
    const sonnet = b.model === 'anthropic/claude-sonnet-5.5'
    if (sonnet && !throttled) { throttled = 1; return new Response('slow down', { status: 429 }) }
    return ok(sonnet ? 'Six' : 'Two')
  })
  const settings = ['haiku', 'sonnet', 'flash'].map((id) => settingOf(id)!)
  const opts = { dir, settings, projects: ['plants'], devices: ['small-phone' as const], fetch: p.f, env, root: dir, usage, sleep: async () => {}, log: () => {} }
  await run(opts)

  const frozen = JSON.parse(readFileSync(join(dir, 'frozen/plants.small-phone.json'), 'utf8')) as MockRecord
  expect(frozen).toMatchObject({ setting: 'frozen', slot: 'home', ok: true, brief: null })
  expect(frozen.reply.length).toBeGreaterThan(100)
  expect(existsSync(join(dir, 'frozen/caches/plants.small-phone.json'))).toBe(true)

  expect(readdirSync(join(dir, 'mocks/haiku')).sort()).toEqual(['plants.small-phone.f1.json', 'plants.small-phone.f2.json', 'plants.small-phone.home.json'])
  const read = (s: string, slot: string) => JSON.parse(readFileSync(join(dir, `mocks/${s}/plants.small-phone.${slot}.json`), 'utf8')) as MockRecord
  const home = read('haiku', 'home'), f1 = read('haiku', 'f1'), six = read('sonnet', 'f2')
  expect(home).toMatchObject({ setting: 'haiku', ok: true, brief: null, costUsd: 0.002, servedModel: 'served/model', late: false })
  expect(home.reply).toContain('<h1>Two</h1>')
  expect(home.chars).toBe(home.reply.length)
  const b1 = f1.brief!, b2 = read('haiku', 'f2').brief!
  expect([b1.name, b2.name].every((n) => /^[a-z0-9-]+$/.test(n)) && b1.name !== b2.name).toBe(true)
  expect(b1.action.startsWith(`@${b1.name}`) && b1.line.length > 5 && b1.label.length > 0).toBe(true)
  expect(six.reply).toContain('<h1>Six</h1>')
  // A follow-up is drawn on the frozen Home: its brief line, clicked from its label on Home.
  expect(p.bodies.some((b) => b.messages[1].content.endsWith(`Draw this screen: ${b1.name}: ${b1.line}\nThe click came from "${b1.label}" on home.`))).toBe(true)
  // What the frame shows: the frozen Home as drawn, its shared parts in place (there is no filing to cut them out).
  expect(frozen.html).toBe(frozen.reply)
  // A refused setting writes failed records.
  expect(read('flash', 'home')).toMatchObject({ ok: false, error: expect.stringContaining('HTTP 400') })
  expect(p.bodies.filter((b) => b.model === 'anthropic/claude-sonnet-5.5').length).toBe(4)

  // The ledger (spend.ts's): 10 calls reserved and settled; the 6 drawn cost $0.002 each, the 3 refused and the
  // throttled one settle at $0, as the provider billed nothing before its first byte.
  const lines = readLedger(join(dir, 'spend.jsonl'))
  expect(lines.filter((l) => l.pending).length).toBe(10)
  expect(lines.filter((l) => !l.pending).map((l) => l.usd).sort()).toEqual([0, 0, 0, 0, 0.002, 0.002, 0.002, 0.002, 0.002, 0.002])
  expect(ledgerTotal(lines)).toBeCloseTo(6 * 0.002, 9)
  expect(lines.every((l) => l.run === dir.split('/').at(-1) && l.what === 'draw')).toBe(true)

  // One setting at a time within a family: haiku's draws all ended before sonnet's began; flash (google) ran beside them.
  const ats = (s: string) => readdirSync(join(dir, `mocks/${s}`)).map((f) => JSON.parse(readFileSync(join(dir, `mocks/${s}`, f), 'utf8')).at as string).sort()
  expect(ats('haiku').at(-1)! <= ats('sonnet')[0]!).toBe(true)

  // Again: everything exists, so no call is made.
  const before = p.bodies.length
  await run(opts)
  expect(p.bodies.length).toBe(before)
}, 30_000)

test('every setting is an OpenRouter entry with no speed tier and a deadline of 60 s; one row a model worth comparing', () => {
  const open = ['ds41', 'qwen27', 'glm53f', 'mimo', 'beam', 'nemotron', 'inkling', 'step5', 'glm54', 'm31f']
  expect(SETTINGS.map((s) => s.id)).toEqual(['haiku', 'sol62', 'hydrogen', 'sonnet', 'flash', 'terra', ...open])
  expect(new Set(SETTINGS.map((s) => s.id)).size).toBe(SETTINGS.length)
  for (const s of SETTINGS) {
    expect(s.model).not.toMatch(/fast|turbo/)
    expect(s.deadlineMs).toBe(60_000)
    if (open.includes(s.id)) {
      // An open model has many hosts: its row pins one, by OpenRouter's endpoint tag, and never a paid speed tier.
      expect(s.family).toMatch(/^open:[a-z]+$/)
      expect(s.providerOrder).toHaveLength(1)
      expect(s.providerOrder![0]).toStartWith(s.family.slice(5))
      expect(s.providerOrder![0]).not.toMatch(/fast|priority|turbo/)
      // No judge is of its family.
      expect(['claude', 'gpt', 'gemini']).not.toContain(familyOf(s.id, s.model))
    } else {
      expect(['anthropic', 'openai', 'google']).toContain(s.family)
      expect(FAMILY[s.id]).toBe(s.model.split('/')[1]!.split('-')[0]!)
    }
  }
})

test('draw: a setting stopped by its early failures stays stopped on a rerun', async () => {
  const dir = tmp(), p = provider(() => ok())
  mkdirSync(join(dir, 'mocks/flash'), { recursive: true })
  for (const slot of ['home', 'f1', 'f2']) {
    writeFileSync(join(dir, 'mocks/flash', `plants.small-phone.${slot}.json`),
      JSON.stringify({ setting: 'flash', project: 'plants', device: 'small-phone', slot, ok: false, error: 'HTTP 400', at: `2026-12-08T10:00:0${slot.length}Z` }))
  }
  const out = await run({ dir, settings: [settingOf('flash')!], projects: ['plants'], devices: ['small-phone', 'laptop'], fetch: p.f, env, root: dir, usage, log: () => {} })
  expect(out).toMatchObject({ results: [{ setting: 'flash', stopped: true }] })
  expect(p.bodies.length).toBe(0)
  expect(existsSync(join(dir, 'mocks/flash/plants.laptop.home.json'))).toBe(false)
})

test('draw: at $115 reserved and spent nothing is sent and no record is written; the probe says what was accepted', async () => {
  const dir = tmp()
  writeFileSync(join(dir, 'spend.jsonl'), JSON.stringify({ at: 'x', run: 'old', what: 'vote', who: 'judge', reserved: 0, usd: 114.99 }) + '\n')
  const p = provider(() => ok())
  const out = await run({ dir, settings: [settingOf('haiku')!], projects: ['plants'], devices: ['small-phone'], fetch: p.f, env, root: dir, usage, log: () => {} })
  expect(out).toMatchObject({ stopped: expect.stringContaining('would pass $115') })
  expect(p.bodies.length).toBe(0)
  expect(existsSync(join(dir, 'mocks/haiku'))).toBe(false)

  const q = provider((b) => (b.model === 'google/gemini-3.8-flash' ? new Response('no', { status: 400 }) : ok('OK')))
  const fresh = tmp()
  const probed = await run({ dir, probe: true, settings: ['sol62', 'flash'].map((id) => settingOf(id)!), fetch: q.f, env, root: fresh, usage, log: () => {} })
  expect(probed).toMatchObject({ probe: { sol62: { accepted: true, reasoning: { effort: 'low' } }, flash: { accepted: false } } })
  expect(JSON.parse(readFileSync(join(dir, 'probe.json'), 'utf8')).flash.error).toContain('HTTP 400')
})
