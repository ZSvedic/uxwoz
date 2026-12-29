// Recordings (spec/public.md, Recordings; `Io.spent` under The meter): a replay says the recorded events
// with their delays and calls nothing; a live call reports its cost once however it ends. No cassette:
// a fake provider. And every file in recordings/ is complete.
import { expect, test } from 'bun:test'
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AI_LINE, DEFAULT_MODEL, MODELS, SEED_RULES, SYSTEM_PROMPT, promptHash,
  OFFERED_DEVICES, RECORDINGS_DIR, STARTERS, generateScreen, loadRecordings, normalizePrompt, recordedDesign, recordedHtml, recordingFile, recordingFor, recordingProblems,
  linkedNames, redrawProblem, redrawnProblems, streamModel, type Fetch, type FinalEvent, type Recorded, type Recording,
} from '@uxwoz/core'
import { saysUnknown } from '../scripts/mock-check.ts'

const sse = (...events: object[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')
const env = { OPENROUTER_API_KEY: 'fake' }
const delta = (text: string) => ({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: text } }] })
const end = { model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: {}, finish_reason: 'stop' }], usage: { cost: 0.0012 } }
const reply = (body: string): Fetch => async () => new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })
const noFetch: Fetch = async () => { throw new Error('a replay must not fetch') }

const final: FinalEvent = { type: 'final', servedModel: MODELS[DEFAULT_MODEL].model, finishReason: 'stop', inputTokens: 10, cachedInputTokens: 0, outputTokens: 5, costUsd: 0.001 }
const recorded: Recorded = { events: [[120, '<h1>Plants'], [120, '</h1>'], [450, '<p>Water'], [900, ' today</p>']], final }

/** A clock a test runs at once: each wait is noted, none is slept. */
const fastClock = () => {
  const waits: number[] = []
  return { waits, sleep: async (ms: number) => void waits.push(ms) }
}

test('a replay yields the recorded events in order, each after half its delay, and calls no fetch and no spent', async () => {
  const clock = fastClock(), spent: unknown[] = [], said: unknown[] = []
  for await (const ev of streamModel({ model: DEFAULT_MODEL, system: 's', user: 'u', recorded, fetch: noFetch, env, sleep: clock.sleep, spent: (...a) => spent.push(a), record: (r) => said.push(r) })) said.push(ev)
  expect(said).toEqual([
    { type: 'text', text: '<h1>Plants' }, { type: 'text', text: '</h1>' }, { type: 'text', text: '<p>Water' }, { type: 'text', text: ' today</p>' }, final,
  ])
  // Twice the recorded speed: 120 ms to the first becomes 60, none to the second (same moment), then half the gaps.
  expect(clock.waits).toEqual([60, 165, 225])
  expect(spent).toEqual([])
})

test('a replayed design is the same screen generateScreen makes, with no call', async () => {
  const clock = fastClock(), spent: unknown[] = []
  const evs = []
  for await (const ev of generateScreen({ user: 'Plants', model: DEFAULT_MODEL, recorded, fetch: noFetch, env, sleep: clock.sleep, spent: (...a) => spent.push(a) })) evs.push(ev)
  expect(evs.filter((e) => e.type === 'chunk').map((e) => e.type === 'chunk' && e.text).join('')).toBe('<h1>Plants</h1><p>Water today</p>')
  expect(evs.at(-1)).toMatchObject({ type: 'done', version: { html: '<h1>Plants</h1><p>Water today</p>', costUsd: 0.001 } })
  expect(spent).toEqual([])
})

test('the product\'s name a first Home gives comes with the design and leaves its HTML; none given, none said (XWZ088)', async () => {
  const done = async (text: string) => {
    for await (const ev of generateScreen({ user: 'Plants', model: DEFAULT_MODEL, recorded: { events: [[0, text]], final }, fetch: noFetch, env, sleep: async () => {} })) if (ev.type === 'done') return ev
  }
  const named = await done('<title>Home</title>\n<meta name="app" content=" Leaf  &amp; Day ">\n<meta name="rule" content="tabs: Tabs below.">\n<h1>Leaf &amp; Day</h1>')
  expect(named).toMatchObject({ project: 'Leaf & Day', rules: [{ id: 'tabs', text: 'Tabs below.' }], version: { name: 'Home', html: '<title>Home</title>\n<h1>Leaf &amp; Day</h1>' } })
  expect(await done('<title>Home</title><h1>Plants</h1>')).not.toHaveProperty('project')
})

test('a replay stops when its signal does', async () => {
  const stop = new AbortController()
  const sleep = async () => { stop.abort(new Error('gone')) }
  const run = async () => { for await (const _ of streamModel({ model: DEFAULT_MODEL, system: 's', user: 'u', recorded, sleep, signal: stop.signal })) {} }
  await expect(run()).rejects.toThrow('gone')
})

test('a live call reports its cost once when it finishes, and records what it said', async () => {
  const spent: unknown[] = [], said: { r: Recorded; call: unknown }[] = []
  const fetch = reply(sse(delta('<h1>Hi'), delta('</h1>'), end))
  for await (const _ of streamModel({ model: DEFAULT_MODEL, system: 's', user: 'Draw home', fetch, env, spent: (...a) => spent.push(a), record: (r, call) => said.push({ r, call }) })) {}
  expect(spent).toEqual([[0.0012, DEFAULT_MODEL]])
  expect(said).toHaveLength(1)
  expect(said[0]!.call).toEqual({ model: DEFAULT_MODEL, user: 'Draw home' })
  expect(said[0]!.r.events.map(([, t]) => t)).toEqual(['<h1>Hi', '</h1>'])
  expect(said[0]!.r.events.every(([ms]) => Number.isInteger(ms) && ms >= 0)).toBe(true)
  expect(said[0]!.r.final).toMatchObject({ finishReason: 'stop', costUsd: 0.0012 })
})

test('a live call that fails reports once and records nothing: 0 when the provider refused it with an HTTP error, else null', async () => {
  for (const [fetch, cost] of [
    [(async () => new Response('down', { status: 503 })) as Fetch, 0],
    [(async () => new Response('{"error":{"message":"could not verify available credits"}}', { status: 429 })) as Fetch, 0],
    [reply(sse(delta('<h1>Hi'), { error: { message: 'overloaded' } })), null],
  ] as const) {
    const spent: unknown[] = [], said: unknown[] = []
    const run = async () => { for await (const _ of streamModel({ model: DEFAULT_MODEL, system: 's', user: 'u', fetch, env, spent: (...a) => spent.push(a), record: (r) => said.push(r) })) {} }
    await expect(run()).rejects.toThrow()
    expect(spent).toEqual([[cost, DEFAULT_MODEL]])
    expect(said).toEqual([])
  }
})

test('a live call that is aborted, or left early, reports null once', async () => {
  const enc = new TextEncoder()
  const hanging: Fetch = async (_url, init) => new Response(new ReadableStream({
    start(c) {
      c.enqueue(enc.encode(sse(delta('<h1>Hi'))))
      init!.signal!.addEventListener('abort', () => c.error(init!.signal!.reason))
    },
  }))
  const stop = new AbortController(), spent: unknown[] = []
  const run = async () => {
    for await (const ev of streamModel({ model: DEFAULT_MODEL, system: 's', user: 'u', fetch: hanging, env, signal: stop.signal, spent: (...a) => spent.push(a) })) {
      if (ev.type === 'text') stop.abort(new Error('aborted'))
    }
  }
  await expect(run()).rejects.toThrow('aborted')
  expect(spent).toEqual([[null, DEFAULT_MODEL]])

  const left: unknown[] = []
  for await (const _ of streamModel({ model: DEFAULT_MODEL, system: 's', user: 'u', fetch: reply(sse(delta('a'), delta('b'), end)), env, spent: (...a) => left.push(a) })) break
  expect(left).toEqual([[null, DEFAULT_MODEL]])
})

const rec: Recording = {
  starter: 'plants', device: 'small-phone', prompt: STARTERS.find((s) => s.id === 'plants')!.prompt, promptHash: '0123456789abcdef', recordedAt: '2026-11-11T00:00:00Z',
  screens: { home: { action: null, designs: ['A', 'B'].map((x) => ({ events: [[0, `<h1>${x}</h1>`]], final })) } },
}

test('a screen\'s first design is 0 and Another 1, no more; a recording is per size', () => {
  const html = (n: number) => recordedDesign(rec, 'home', n)?.events[0]![1] ?? null
  expect([0, 1, 2].map(html)).toEqual(['<h1>A</h1>', '<h1>B</h1>', null])
  expect(recordedDesign(rec, null, 1)).toBe(rec.screens.home!.designs[1]!)
  expect(recordedDesign(rec, 'nowhere', 0)).toBeNull()
  const all = new Map([[`${normalizePrompt(rec.prompt)}\nsmall-phone`, rec]])
  expect(recordingFor(`  ${rec.prompt.toUpperCase()}  `, 'small-phone', all)).toBe(rec)
  expect(recordingFor(rec.prompt, 'laptop', all)).toBeNull()
  expect(recordingFor(rec.prompt, undefined, all)).toBeNull()
  expect(recordingFor('a dog walking app', 'small-phone', all)).toBeNull()
})

test('a recording missing a linked screen, a design or its size is incomplete', () => {
  const linking: Recording = { ...rec, screens: { home: { action: null, designs: rec.screens.home!.designs.map(() => ({ events: [[0, '<button data-action="@plant-page: one plant">Fern</button>']], final })) } } }
  expect(recordingProblems(linking)).toEqual(['home links to @plant-page, which has no recording'])
  expect(recordingProblems({ ...rec, screens: { home: { action: null, designs: rec.screens.home!.designs.slice(0, 1) } } })).toEqual(['home: 1 designs, not 2'])
  expect(recordingProblems({ ...rec, device: 'watch' as never })).toEqual(['no device watch'])
  expect(recordingProblems(rec)).toEqual([])
})

test('a recording is two clicks deep: what a mock Home links to links to is recorded too, from either design; a third click is not asked for (XWZ085)', () => {
  const link = (...names: string[]) => ({ events: [[0, names.map((n) => `<button data-action="@${n}: x">${n}</button>`).join('') || '<p>x</p>']], final }) as Recorded
  const screens: Recording['screens'] = {
    home: { action: null, designs: [link('plant'), link('plant', 'add')] },
    plant: { action: '@plant: x', designs: [link('home', 'add'), link('log-care')] },
    add: { action: '@add: x', designs: [link('log-care'), link('light')] },
    'log-care': { action: '@log-care: x', designs: [link('far-away'), link()] },
  }
  expect(recordingProblems({ ...rec, screens })).toEqual(['@add links to @light, which has no recording'])
  expect(recordingProblems({ ...rec, screens: { ...screens, light: { action: '@light: x', designs: [link(), link()] } } })).toEqual([])
})

const linkHtml = (...names: string[]) => names.map((n) => `<button data-action="@${n}: x">${n}</button>`).join('') || '<p>x</p>'
const linkMock = (...names: string[]) => ({ action: '@x: x', designs: [0, 1].map(() => ({ events: [[0, linkHtml(...names)]], final }) as Recorded) })
const linkFile = (screens: Recording['screens']): Recording => ({ ...rec, screens })

test('a mock drawn again links to recorded mocks only, and keeps the only way to one (XWZ091)', () => {
  const file = linkFile({ home: linkMock('puzzle', 'board'), puzzle: linkMock('result', 'board'), board: linkMock('friend'), result: linkMock('board', 'share'), friend: linkMock('friend') })
  const problem = (name: string, html: string, next?: string[]) => redrawProblem(file, file, name, html, next)
  expect(problem('result', linkHtml('board', 'home'))).toBeNull()
  expect(problem('result', linkHtml('board', 'replay'))).toBe('links to @replay, which has no recording')
  // One the old design led to already may stay unrecorded, and so may one that is recorded later in the same run.
  expect(problem('result', linkHtml('share'))).toBeNull()
  expect(problem('result', linkHtml('replay'), ['replay'])).toBeNull()
  // Only the board leads to a friend (a mock's link to itself is no way in); Home leads to the board too.
  expect(problem('board', linkHtml('home'))).toBe('no longer leads to @friend')
  expect(problem('puzzle', linkHtml('result'))).toBeNull()
  // A mock new to the file has no old links to keep, and may link to itself.
  expect(problem('replay', linkHtml('home', 'puzzle', 'replay'))).toBeNull()
})

test('two mocks drawn again in one run cannot both drop the only way to a third (XWZ091)', () => {
  const old = linkFile({ home: linkMock('a', 'b'), a: linkMock('c'), b: linkMock('c'), c: linkMock() })
  expect(redrawProblem(old, old, 'a', linkHtml('home'))).toBeNull()
  const now = linkFile({ ...old.screens, a: linkMock('home') })
  expect(redrawProblem(old, now, 'b', linkHtml('home'))).toBe('no longer leads to @c')
  expect(redrawnProblems(old, now)).toEqual([])
  expect(redrawnProblems(old, linkFile({ ...now.screens, b: linkMock('home') }))).toEqual(['nothing leads to @c'])
  // Two mocks that lead only to each other are not reached either.
  expect(redrawnProblems(old, linkFile({ home: linkMock('a'), a: linkMock(), b: linkMock('c'), c: linkMock('b') }))).toEqual(['nothing leads to @b', 'nothing leads to @c'])
})

test('a new mock named before the one that leads to it leaves a link to no recording: the file fails (XWZ091)', () => {
  const old = linkFile({ home: linkMock('cancel'), cancel: linkMock('home', 'far') })
  expect(redrawnProblems(old, linkFile({ ...old.screens, cancel: linkMock('cancelled', 'far') }))).toEqual(['@cancel links to @cancelled, which has no recording'])
  expect(redrawnProblems(old, linkFile({ ...old.screens, cancel: linkMock('cancelled'), cancelled: linkMock('home') }))).toEqual([])
})

test('each starter names its app, and no two the same (XWZ086)', () => {
  const names = STARTERS.map((s) => /\bcalled ([A-Z][\w &]*?)(?= for | to | that |:)/.exec(s.prompt)?.[1])
  expect(names).toEqual(['Leaf & Day', 'Evenpeas', 'Panbook', 'Frontwell', 'Inkwell & Due', 'Soundroom', 'Letterlark'])
})

test('after the puzzle its result and the friends\' list say how you did; opened from Home, before playing, the list says you have not played (XWZ091)', () => {
  const words = [...loadRecordings().values()].filter((r) => r.starter === 'words')
  expect(words).toHaveLength(OFFERED_DEVICES.length)
  const htmls = (r: Recording, name: string) => r.screens[name]!.designs.map(recordedHtml)
  for (const r of words) {
    for (const name of ['result', 'today-ranking']) for (const html of htmls(r, name)) {
      expect(saysUnknown(html), `${r.device} ${name}`).toBeNull()
      // The result shows your stars; the list your stars or your points, in your own row.
      expect(html, `${r.device} ${name}`).toMatch(name === 'result' ? /[★⭐]/ : /[★⭐]|\bYou\b(?:<[^>]*>|\s)*\d+/)
      expect(html, `${r.device} ${name}`).not.toMatch(/not played|☆ ☆ ☆/i)
    }
    for (const html of htmls(r, 'result')) expect(linkedNames(html)).not.toContain('leaderboard')
    for (const html of htmls(r, 'home')) expect(linkedNames(html)).not.toContain('today-ranking')
    for (const html of htmls(r, 'leaderboard')) expect(html, r.device).toMatch(/not played|play today['’]s puzzle to see where you (land|rank)/i)
  }
})

test('every file in recordings/ is a starter\'s at one size, named so, and complete', () => {
  const files = readdirSync(RECORDINGS_DIR).filter((f) => f.endsWith('.json'))
  const loaded = loadRecordings(RECORDINGS_DIR, (m) => { throw new Error(m) })
  expect(loaded.size).toBe(files.length)
  expect(files.length).toBe(STARTERS.length * OFFERED_DEVICES.length)
  for (const f of files) {
    const r = [...loaded.values()].find((x) => recordingFile(x.starter, x.device) === f)
    expect(r, `${f} is named after its starter and size`).toBeDefined()
    expect(recordingProblems(r!), join('recordings', f)).toEqual([])
  }
})

test('a file named for another size, or with no size, is left out', () => {
  const dir = mkdtempSync(join(tmpdir(), 'uxwoz-rec-'))
  for (const f of ['plants.laptop.json', 'plants.json', 'plants.small-phone.json']) writeFileSync(join(dir, f), JSON.stringify(rec))
  const said: string[] = []
  expect([...loadRecordings(dir, (m) => said.push(m)).values()]).toEqual([rec])
  expect(said).toHaveLength(2)
})

test('the prompt hash covers Home\'s seed of rules and the AI lines too, so examples recorded before it are stale (XWZ031)', () => {
  expect(promptHash()).toMatch(/^[0-9a-f]{16}$/)
  expect(promptHash(SYSTEM_PROMPT, `${SEED_RULES} `)).not.toBe(promptHash())
  expect(promptHash(`${SYSTEM_PROMPT} `)).not.toBe(promptHash())
  expect(promptHash(SYSTEM_PROMPT, SEED_RULES, `${AI_LINE} `)).not.toBe(promptHash())
})
