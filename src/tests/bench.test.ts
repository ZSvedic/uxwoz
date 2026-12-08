// The design benchmark's option (Bench in core's providers.ts) and its draw step (scripts/bench/draw.ts), with a fake
// provider: no cassette, no network.
import { afterAll, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LENGTH_WORDS, SYSTEM_PROMPT, ScreenCache, generateScreen, lengthPrompt, type Fetch } from '@uxwoz/core'
import { createServer } from '@uxwoz/web/src/server.ts'
import { run, type MockRecord } from '../scripts/bench/draw.ts'
import { SETTINGS, configFor, settingOf, worstUsd } from '../scripts/bench/settings.ts'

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

test('the length option swaps one sentence; 2,500 is the prompt as it is', () => {
  expect(lengthPrompt(2500)).toBe(SYSTEM_PROMPT)
  const six = lengthPrompt(6000)
  expect(six).toContain('keep the whole reply under about 6,000 characters')
  expect(six.replace('6,000', '2,500')).toBe(SYSTEM_PROMPT)
  expect(() => lengthPrompt(6000, SYSTEM_PROMPT.replace(LENGTH_WORDS, 'be short'))).toThrow('to change')
})

test('without the option a screen call sends the app\'s bytes; with it, the bench model, length and max tokens', async () => {
  const p = provider(() => ok())
  await drain(generateScreen({ user: 'Shop', model: 'claude-haiku-5.5', fetch: p.f, env }))
  const st = settingOf('haiku-6k')!
  await drain(generateScreen({ user: 'Shop', model: st.id as never, fetch: p.f, env, bench: { models: { [st.id]: configFor(st) }, chars: 6000, maxTokens: 1234 } }))
  const [app, bench] = p.bodies
  expect(app.messages[0].content[0].text).toBe(SYSTEM_PROMPT)
  expect(app.max_tokens).toBe(8000)
  expect(app.model).toBe('anthropic/claude-haiku-5.5')
  expect(bench.messages[0].content[0].text).toBe(lengthPrompt(6000))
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
  const dir = tmp(), spendFile = join(dir, 'spend.jsonl'), baselineFile = join(dir, 'none.json')
  let throttled = 0
  const p = provider((b) => {
    if (b.model === 'google/gemini-3.8-flash') return new Response('bad request', { status: 400 })
    // The first call of haiku-6k is throttled once: it is sent again.
    if (b.model === 'anthropic/claude-haiku-5.5' && b.messages[0].content[0].text.includes('6,000') && !throttled) { throttled = 1; return new Response('slow down', { status: 429 }) }
    return ok(b.messages[0].content[0].text.includes('6,000') ? 'Six' : 'Two')
  })
  const settings = ['haiku', 'haiku-6k', 'flash'].map((id) => settingOf(id)!)
  const opts = { dir, settings, projects: ['plants'], devices: ['small-phone' as const], fetch: p.f, env, spendFile, baselineFile, sleep: async () => {}, log: () => {} }
  await run(opts)

  const frozen = JSON.parse(readFileSync(join(dir, 'frozen/plants.small-phone.json'), 'utf8')) as MockRecord
  expect(frozen).toMatchObject({ setting: 'frozen', slot: 'home', ok: true, brief: null })
  expect(frozen.reply.length).toBeGreaterThan(100)
  expect(existsSync(join(dir, 'frozen/caches/plants.small-phone.json'))).toBe(true)

  expect(readdirSync(join(dir, 'mocks/haiku')).sort()).toEqual(['plants.small-phone.f1.json', 'plants.small-phone.f2.json', 'plants.small-phone.home.json'])
  const read = (s: string, slot: string) => JSON.parse(readFileSync(join(dir, `mocks/${s}/plants.small-phone.${slot}.json`), 'utf8')) as MockRecord
  const home = read('haiku', 'home'), f1 = read('haiku', 'f1'), six = read('haiku-6k', 'f2')
  expect(home).toMatchObject({ setting: 'haiku', ok: true, brief: null, costUsd: 0.002, servedModel: 'served/model', late: false })
  expect(home.reply).toContain('<h1>Two</h1>')
  expect(home.chars).toBe(home.reply.length)
  const b1 = f1.brief!, b2 = read('haiku', 'f2').brief!
  expect([b1.name, b2.name].every((n) => /^[a-z0-9-]+$/.test(n)) && b1.name !== b2.name).toBe(true)
  expect(b1.action.startsWith(`@${b1.name}`) && b1.line.length > 5 && b1.label.length > 0).toBe(true)
  expect(six.reply).toContain('<h1>Six</h1>')
  // A follow-up is drawn on the frozen Home: its brief line, clicked from its label on Home.
  expect(p.bodies.some((b) => b.messages[1].content.endsWith(`Draw this screen: ${b1.name}: ${b1.line}\nThe click came from "${b1.label}" on home.`))).toBe(true)
  // What the frame shows: the frozen Home with its components pasted, from filing 0.
  expect(frozen.html).not.toMatch(/data-component=/)
  // A refused setting writes failed records.
  expect(read('flash', 'home')).toMatchObject({ ok: false, error: expect.stringContaining('HTTP 400') })
  expect(p.bodies.filter((b) => b.messages[0].content[0].text.includes('6,000')).length).toBe(4)

  // The ledger: every paid call's reservation is taken back, so what is left is the 6 draws' cost and the refused
  // and throttled calls' reservations (their cost never came).
  const lines = readFileSync(spendFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
  const paid = lines.filter((l) => l.usd != null)
  expect(paid.length).toBe(6)
  const total = lines.reduce((n, l) => n + l.reserved + (l.usd ?? 0), 0)
  expect(total).toBeCloseTo(6 * 0.002 + 3 * worstUsd(settingOf('flash')!) + worstUsd(settingOf('haiku-6k')!), 9)
  expect(lines.every((l) => l.run === dir.split('/').at(-1) && l.what === 'draw')).toBe(true)

  // Again: everything exists, so no call is made.
  const before = p.bodies.length
  await run(opts)
  expect(p.bodies.length).toBe(before)
}, 30_000)

test('every setting is an OpenRouter entry with no speed tier and a deadline of 60 s, the ceiling 180 s', () => {
  expect(SETTINGS.length).toBe(10)
  for (const s of SETTINGS) {
    expect(s.model).not.toMatch(/fast|turbo/)
    expect(s.deadlineMs).toBe(s.id === 'ceiling' ? 180_000 : 60_000)
  }
})

test('draw: at $115 reserved and spent nothing is sent and no record is written; the probe says what was accepted', async () => {
  const dir = tmp(), spendFile = join(dir, 'spend.jsonl')
  writeFileSync(spendFile, JSON.stringify({ at: 'x', run: 'old', what: 'vote', who: 'judge', reserved: 0, usd: 114.99 }) + '\n')
  const p = provider(() => ok())
  const out = await run({ dir, settings: [settingOf('haiku')!], projects: ['plants'], devices: ['small-phone'], fetch: p.f, env, spendFile, baselineFile: join(dir, 'none.json'), log: () => {} })
  expect(out).toMatchObject({ stopped: expect.stringContaining('spend cap') })
  expect(p.bodies.length).toBe(0)
  expect(existsSync(join(dir, 'mocks/haiku'))).toBe(false)

  const q = provider((b) => (b.model === 'google/gemini-3.8-flash' ? new Response('no', { status: 400 }) : ok('OK')))
  const probed = await run({ dir, probe: true, settings: ['luna', 'flash'].map((id) => settingOf(id)!), fetch: q.f, env, spendFile: join(dir, 'probe.jsonl'), log: () => {} })
  expect(probed).toMatchObject({ probe: { luna: { accepted: true, reasoning: { effort: 'none' } }, flash: { accepted: false } } })
  expect(JSON.parse(readFileSync(join(dir, 'probe.json'), 'utf8')).flash.error).toContain('HTTP 400')
})
