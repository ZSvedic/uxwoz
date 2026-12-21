// Rules, the one box: its rules within the limits, its Undo, the cache format, the box API, and the rules Home picks
// (no cassette: a fake provider).
import { describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_MODEL, MODELS, LIMITS, SEED_RULES, drawRequest, rulesBefore, ScreenCache, type Fetch, type Version } from '@uxwoz/core'
import { createServer } from '@uxwoz/web/src/server.ts'

const ver = (html: string): Version => ({
  html, model: DEFAULT_MODEL, servedModel: null, createdAt: '2026-11-07T00:00:00Z',
  costUsd: 0.001, costEstimated: false, firstChunkMs: 900, totalMs: 3000, finishReason: 'stop',
})

describe('Rules in the cache', () => {
  test('a deleted ID is never used again; a new ID comes from the words; a full box takes nothing new', () => {
    const cache = new ScreenCache()
    cache.addScreen('Snore', null, ver('<h1>x</h1>'))
    cache.setBox('Snore', 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'user')
    cache.setBox('Snore', 'delete', 'rules', { id: 'calm' }, 'user')
    expect(cache.setBox('Snore', 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'user')).toBe('rules already has or had calm')
    expect(cache.freeId('Snore', 'rules', 'Calm screens, always and everywhere')).toBe('calm-screens-always')
    expect(cache.freeId('Snore', 'rules', 'Calm')).toBe('calm-2')
    expect(cache.setBox('Snore', 'add', 'rules', { id: 'Two words', text: 'x' }, 'user')).toContain('is no ID')
    expect(cache.setBox('Snore', 'add', 'rules', { id: 'long', text: 'x'.repeat(LIMITS.line + 1) }, 'user')).toBe('a line must be at most 120 characters')
    for (let i = 0; i < LIMITS.rules; i++) cache.setBox('Snore', 'add', 'rules', { id: `r-${i}`, text: `Rule ${i}.` }, 'user')
    expect(cache.setBox('Snore', 'add', 'rules', { id: 'one-more', text: 'More.' }, 'user')).toBe('rules is full (20)')
  })

  test('Undo puts Rules back one change at a time, each named; an ID it drops stays used', () => {
    const cache = new ScreenCache()
    cache.addScreen('Snore', null, ver('<h1>x</h1>'))
    cache.setBox('Snore', 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'user')
    cache.setBox('Snore', 'set', 'rules', { id: 'calm', text: 'Very calm.' }, 'user')
    expect(cache.past('Snore').rules.map((p) => p.what)).toEqual(['You added calm', 'You changed calm'])
    expect(cache.undoBox('Snore', 'rules')).toBeNull()
    expect(cache.boxesOf('Snore').rules.map((r) => r.text)).toEqual(['Calm.'])
    expect(cache.undoBox('Snore', 'rules')).toBeNull()
    expect(cache.boxesOf('Snore')).toEqual({ rules: [], gone: { rules: ['calm'] } })
    expect(cache.undoBox('Snore', 'rules')).toBe('nothing to undo')
  })

  test('Rules survives a restart in a format 8 file, and goes with its mockup', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-')), 'cache.json')
    const cache = new ScreenCache(file)
    cache.addScreen('Snore', null, ver('<h1>x</h1>'))
    cache.setBox('Snore', 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'filing')
    cache.markSeen('Snore', 'rules')
    const again = new ScreenCache(file)
    expect(JSON.parse(readFileSync(file, 'utf8')).version).toBe(8)
    expect(again.boxesOf('snore').rules).toMatchObject([{ id: 'calm', by: 'filing', seen: true }])
    again.deleteApp('Snore')
    expect(new ScreenCache(file).boxesOf('Snore').rules).toEqual([])
  })
})

const sse = (...events: object[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')
const env = { OPENROUTER_API_KEY: 'fake' }

describe('Rules in the server', () => {
  const fetch: Fetch = async () => new Response(sse({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: '<title>S</title><h1>S</h1>' }, finish_reason: 'stop' }], usage: { cost: 0.001 } }))
  async function withServer(run: (post: (p: string, b: object) => Promise<Response>, url: URL) => Promise<void>) {
    const server = createServer({ port: 0, cache: new ScreenCache(), fetch, env, log: () => {} })
    const post = (path: string, body: object) => globalThis.fetch(new URL(path, server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    try { await run(post, server.url) } finally { server.stop(true) }
  }

  test('the user adds, changes and deletes rules; a bad one is refused; Undo; looking marks Rules seen; the other boxes are gone', () => {
    return withServer(async (post, url) => {
      expect((await post('/api/box', { app: 'Snore', op: 'add', box: 'rules', text: 'Hi.' })).status).toBe(404)
      await (await post('/api/screen', { app: 'Snore' })).text()
      const add = await (await post('/api/box', { app: 'Snore', op: 'add', box: 'rules', text: 'Scores run from 0 to 10.' })).json()
      expect(add.boxes.rules).toMatchObject([{ id: 'scores-run-from', text: 'Scores run from 0 to 10.', by: 'user', seen: true }])
      expect(add.past.rules).toHaveLength(1)
      expect(Object.keys(add).sort()).toEqual(['boxes', 'entries', 'past', 'root'])
      expect((await post('/api/box', { app: 'Snore', op: 'set', box: 'rules', id: 'scores-run-from', text: 'x'.repeat(121) })).status).toBe(400)
      const del = await (await post('/api/box', { app: 'Snore', op: 'delete', box: 'rules', id: 'scores-run-from' })).json()
      expect(del.boxes).toEqual({ rules: [], gone: { rules: ['scores-run-from'] } })
      const undone = await (await post('/api/box', { app: 'Snore', op: 'undo-box', box: 'rules' })).json()
      expect(undone.boxes.rules.map((r: { id: string }) => r.id)).toEqual(['scores-run-from'])
      expect((await post('/api/box', { app: 'Snore', op: 'seen', box: 'rules' })).status).toBe(200)
      for (const b of [{ op: 'drop', box: 'rules' }, { op: 'add', box: 'data', text: 'Nights' }, { op: 'seen', box: 'components' }, { op: 'undo-box', box: 'notes' },
        { op: 'edit', box: 'rules', text: 'Calmer' }, { op: 'visit' }, { op: 'undo', at: 'x', i: 0 }]) expect((await post('/api/box', { app: 'Snore', ...b })).status).toBe(400)
      expect((await post('/api/settle', { key: 'snore' })).status).toBe(404)
      const cfg = await (await globalThis.fetch(new URL('/api/config', url))).json()
      expect(cfg.models.map((m: { id: string }) => m.id)).not.toContain('gpt-6.1-terra')
      expect((await post('/api/screen', { app: 'X', model: 'gpt-6.1-terra' })).status).toBe(200)
    })
  })
})

describe('Home picks the project\'s rules (XWZ031)', () => {
  const HOME = '<title>S</title><h1>S</h1><a data-action="@history: every night">H</a>'
  /** Screens answer with `home` for the first screen and `later` after. Every request is kept. */
  function seeded(home: string, later = HOME) {
    const screens: string[] = []
    const fetch: Fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body))
      screens.push(body.messages[1].content)
      return new Response(sse({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: screens.length === 1 ? home : later }, finish_reason: 'stop' }], usage: { cost: 0.001 } }))
    }
    const cache = new ScreenCache()
    const server = createServer({ port: 0, cache, fetch, env, log: () => {} })
    const post = (path: string, body: object) => fetch2(new URL(path, server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    return { cache, screens, post, stop: () => server.stop(true) }
  }
  const fetch2 = globalThis.fetch
  const rules = (c: ScreenCache) => c.map('Snore').boxes.rules.map((r) => `${r.id}: ${r.text}`)

  const rule = (id: string, text: string) => `<meta name="rule" content="${id}: ${text}">`
  test('rulesBefore reads the rule meta tags of the screen, in a fence too, and no rule lines (XWZ032)', () => {
    expect(rulesBefore(`Sure:\n\`\`\`html\n<title>S</title>${rule('tab-bar', 'Buttons along the bottom.')}\n${rule('Plain-Words', 'Short words.')}<h1>x</h1>\n\`\`\``)).toEqual([
      { id: 'tab-bar', text: 'Buttons along the bottom.' }, { id: 'plain-words', text: 'Short words.' }])
    expect(rulesBefore('rule one: A.\n<title>S</title><h1>x</h1>')).toEqual([])
    expect(rulesBefore(HOME)).toEqual([])
  })

  test('only the first screen\'s call gets the seed; its rule lines go to Rules as one change, and leave the mock', async () => {
    const home = `${rule('tab-bar', 'The main screens are buttons along the bottom of every screen.')}\n${rule('plain-words', 'Short everyday words.')}\n${HOME}`
    const s = seeded(home)
    try {
      const evs = (await (await s.post('/api/screen', { app: 'Snore' })).text()).trim().split('\n').map((l) => JSON.parse(l))
      expect(evs.at(-1)).toMatchObject({ type: 'done', rules: true }) // the page fetches Rules
      expect(s.screens[0]).toContain(SEED_RULES)
      expect(s.cache.get('snore')!.versions[0]!.html).toBe(home)
      expect(rules(s.cache)).toEqual(['tab-bar: The main screens are buttons along the bottom of every screen.', 'plain-words: Short everyday words.'])
      expect(s.cache.map('Snore').boxes.rules[0]).toMatchObject({ by: 'filing', seen: false })
      expect(s.cache.past('Snore').rules).toMatchObject([{ what: 'Home picked the rules' }])
      // Later mocks and Another on Home read the rules in the paper, never get the seed, and their rule tags are not taken.
      const later = (await (await s.post('/api/screen', { app: 'Snore', action: '@history: every night', from: 'snore', label: 'H' })).text()).trim().split('\n').map((l) => JSON.parse(l))
      expect(later.at(-1).rules).toBeUndefined()
      await (await s.post('/api/revise', { key: 'snore' })).text()
      expect(s.screens.slice(1).map((m) => m.includes(SEED_RULES))).toEqual([false, false])
      expect(s.screens[1]).toContain('tab-bar: The main screens are buttons along the bottom of every screen.')
      expect(rules(s.cache)).toHaveLength(2)
      // They are rules like any: one Undo takes them all back.
      expect(s.cache.undoBox('Snore', 'rules')).toBeNull()
      expect(rules(s.cache)).toEqual([])
    } finally { s.stop() }
  })

  test('a reply with no rules, ten, a malformed tag, or one too long still gives a mock; what Rules refuses is left out', async () => {
    const ten = Array.from({ length: 10 }, (_, i) => rule(`r-${i + 1}`, `Rule ${i + 1}.`)).join('\n')
    const cases: [string, string[]][] = [
      [HOME, []],
      [`${ten}\n${HOME}`, Array.from({ length: 10 }, (_, i) => `r-${i + 1}: Rule ${i + 1}.`)],
      [`${rule('ok', 'Fine.')}<meta name="rule" content=": no ID">${rule('two words', 'no dashes')}${rule('long', 'x'.repeat(121))}<meta name="rule" content="nav">\n${HOME}`, ['ok: Fine.']],
    ]
    for (const [reply, want] of cases) {
      const s = seeded(reply)
      try {
        const evs = (await (await s.post('/api/screen', { app: 'Snore' })).text()).trim().split('\n').map((l) => JSON.parse(l))
        expect(evs.at(-1).type).toBe('done')
        expect(s.cache.get('snore')!.versions[0]!.html).toBe(reply)
        expect(rules(s.cache)).toEqual(want)
      } finally { s.stop() }
    }
  })

  test('an old project has no picked rules: a Home drawn before keeps working as today', () => {
    const c = new ScreenCache()
    c.addScreen('Old', null, ver(HOME))
    expect(c.map('Old').boxes.rules).toEqual([])
    expect(drawRequest(c.paper('Old'), { id: 'home', line: 'the first screen' }, null)).not.toContain(SEED_RULES)
  })
})
