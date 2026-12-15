// The boxes: paste by ID, the current link, filing's parse and apply with the manual's limits, the
// cache format, the box API, and a click that waits for filing (no cassette: a fake provider).
import { describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_MODEL, MODELS, LIMITS, SEED_RULES, cutParts, drawnParts, drawRequest, rulesBefore, mocksToVisit, ScreenCache, applyFiling, elementEnd, fileDecision, markCurrent, currentAsLink, numberParts, parseFiling, pasteComponents, type Fetch, type Version } from '@uxwoz/core'
import { createServer } from '@uxwoz/web/src/server.ts'
import { boxesMarkdown, countLabel, nextVisit, visitLine, workOf } from '../packages/web/src/boxes.ts'

describe('the boxes on the canvas', () => {
  test('while the fixer works, the edited box says Making the change… and Fixer says Visiting…', () => {
    expect(workOf('rules', 'rules', true)).toBe('Making the change…')
    expect(workOf('notes', 'rules', true)).toBe('Visiting…')
    expect(workOf('data', 'rules', true)).toBe('')
    expect(workOf('notes', 'notes', true)).toBe('Making the change…')
    expect(['rules', 'components', 'data', 'notes'].map((b) => workOf(b as 'rules', null, false))).toEqual(['', '', '', ''])
  })
  test('the fixer\'s notes end with the mocks left before the next visit', () => {
    const b = { rules: [], data: [], gone: { components: [], rules: [], data: [] } }
    expect([nextVisit({ ...b, settled: 2 }), nextVisit({ ...b, settled: 9, visitedAt: 5 }), nextVisit(b)])
      .toEqual(['The next visit comes after 3 more mocks.', 'The next visit comes after 1 more mock.', 'The next visit comes after 5 more mocks.'])
    // Counted from the last visit of any kind; a visit that is due (it could not start) comes with the next mock.
    expect([nextVisit({ ...b, settled: 3, visitedAt: 3 }), nextVisit({ ...b, settled: 9, visitedAt: 6 }), nextVisit({ ...b, settled: 12, visitedAt: 4 })])
      .toEqual(['The next visit comes after 5 more mocks.', 'The next visit comes after 2 more mocks.', 'The next visit comes after 1 more mock.'])
    expect([mocksToVisit({ settled: 10, visitedAt: 5 }), mocksToVisit({ settled: 9, visitedAt: 5 })]).toEqual([0, 1])
  })

  test('a visit\'s line counts its changes in words, and leaves out a time and a cost it does not have', () => {
    expect(visitLine({ screens: 5, changes: [1], ms: 2400, costUsd: 0.0012 })).toBe('Read 5 mocks, made 1 change · 2.4 s · ~$0.0012')
    expect(visitLine({ screens: 1, changes: [1, 2] })).toBe('Read 1 mock, made 2 changes')
    expect(visitLine({ screens: 4, changes: [], ms: 0, costUsd: 0 })).toBe('Read 4 mocks, changed nothing')
  })

  test('a box\'s header counts against its limit; the fixer\'s, its visits, one in the singular', () => {
    expect([countLabel(0, 'notes'), countLabel(1, 'notes'), countLabel(2, 'notes')]).toEqual(['0 visits', '1 visit', '2 visits'])
    expect(countLabel(1, 'rules')).toBe(`1 of ${LIMITS.rules}`)
  })

  test('Export the boxes writes the rules and the tables as markdown', () => {
    const md = boxesMarkdown('Snore', [], { rules: [{ id: 'calm', text: 'Calm.', by: 'user', at: '', seen: true }], data: [], gone: { components: [], rules: [], data: [] } })
    expect(md).toContain('# Boxes of Snore')
    expect(md).toContain('- **calm**: Calm.')
  })
})

const ver = (html: string): Version => ({
  html, model: DEFAULT_MODEL, servedModel: null, createdAt: '2026-11-07T00:00:00Z',
  costUsd: 0.001, costEstimated: false, firstChunkMs: 900, totalMs: 3000, finishReason: 'stop',
})
const made = { ...ver(''), model: 'gpt-6.1-terra' as const, costUsd: null }
const HOME = '<title>Home</title><h1>Tonight</h1><p>Ready.</p><nav><a data-action="@home">Tonight</a><a data-action="@history: every night">History</a></nav>'

function mockup(html = HOME) {
  const cache = new ScreenCache()
  const key = cache.addScreen('Snore', null, ver(html))!.key
  return { cache, key, file: (reply: string, filed = html) => applyFiling(cache, 'Snore', key, filed, reply, made) }
}

describe('paste by ID and the current link', () => {
  test('a placeholder becomes its component, contents and all; an ID not in the box leaves its element as it is', () => {
    const comps = { 'tab-bar': '<nav><a data-action="@home">Home</a></nav>', footer: '<footer><div data-component="tab-bar"></div></footer>' }
    expect(pasteComponents('<h1>x</h1><div data-component="tab-bar"></div><p>y</p>', comps)).toBe(`<h1>x</h1>${comps['tab-bar']}<p>y</p>`)
    expect(pasteComponents('<div data-component="tab-bar"><div>hand-drawn</div></div>!', comps)).toBe(`${comps['tab-bar']}!`)
    // A deleted component's empty placeholder shows nothing; hand-drawn contents of an unknown ID stay.
    expect(pasteComponents('<div data-component="gone"></div><nav data-component="new">x</nav>', comps)).toBe('<div data-component="gone"></div><nav data-component="new">x</nav>')
    // A component taken from a part that pasted another one pastes it too, three levels deep at most.
    expect(pasteComponents('<div data-component="footer"></div>', comps)).toBe(`<footer>${comps['tab-bar']}</footer>`)
    expect(pasteComponents('<i data-component="loop"></i>', { loop: '<b data-component="loop"></b>' })).toBe('<b data-component="loop"></b>')
    // While a screen streams, a placeholder with no end yet still shows its component.
    expect(pasteComponents('<p>a</p><div data-component="tab-bar">', comps)).toBe(`<p>a</p>${comps['tab-bar']}`)
  })

  test('an element ends at its own closing tag, past nested ones of its name, quoted > and scripts', () => {
    const html = '<div a=">"><div></div><script>"</div>"</script></div>tail'
    expect(html.slice(0, elementEnd(html, 0))).toBe(html.slice(0, -4))
    expect(elementEnd('<input value="x">rest', 0)).toBe(17)
    expect(elementEnd('<div><p>open', 0)).toBe(-1)
  })

  test('a link to the screen it sits on is marked current, wherever it is', () => {
    expect(markCurrent('<a data-action="@history">H</a><button data-action="@history: all nights">All</button><a data-action="@history-2">2</a>', 'history'))
      .toBe('<a data-action="@history" aria-current="page">H</a><button data-action="@history: all nights" aria-current="page">All</button><a data-action="@history-2">2</a>')
    expect(markCurrent(`<a data-action="@history: the user's nights">H</a>`, 'history')).toContain('aria-current')
    expect(markCurrent('<a data-action="@home">H</a>', undefined)).toBe('<a data-action="@home">H</a>')
  })

  test('a part saved as a component: its current item opens the mock it came from, and each mock pasting it marks its own', () => {
    const nav = `<nav><a aria-current="page" href="#">Home</a><a data-action="@history" aria-current='page'>History</a><li ARIA-CURRENT>x</li><a aria-current="false">No</a><a title="aria-current">T</a></nav>`
    const saved = currentAsLink(nav, 'home')
    expect(saved).toBe('<nav><a data-action="@home" href="#">Home</a><a data-action="@history">History</a><li data-action="@home">x</li><a>No</a><a title="aria-current">T</a></nav>')
    expect(markCurrent(saved, 'history')).toContain('<a data-action="@history" aria-current="page">History</a>')
    expect(markCurrent(saved, 'history')).not.toContain('<a data-action="@home" aria-current')
    expect(markCurrent(saved, 'home')).toContain('<a data-action="@home" aria-current="page" href="#">Home</a>')
    expect(currentAsLink('<input aria-current="step" />', 'sign-up')).toBe('<input data-action="@sign-up" />')
  })
})

describe('filing', () => {
  test('parts are numbered in order, not inside an svg or a script, and not a paste placeholder; numbers a model wrote go', () => {
    expect(numberParts('<div><p data-part="9">a</p><b DATA-PART=3></b><svg><g></g></svg><div data-component="x"></div><script>"<p>"</script><p>b</p></div>'))
      .toBe('<div data-part="1"><p data-part="2">a</p><b></b><svg data-part="3"><g></g></svg><div data-component="x"></div><script>"<p>"</script><p data-part="4">b</p></div>')
  })

  test('each line is read as one of the forms; anything else is bad', () => {
    expect(parseFiling('component tab-bar from part 4: every main screen\nchange rule score: Higher is worse.\ntable nights: night | score\nrow nights: Mon | 4\nnothing\nI think a rule').map((l) => [l.kind, l.change, l.id, l.part]))
      .toEqual([['component', false, 'tab-bar', 4], ['rule', true, 'score', null], ['table', false, 'nights', null], ['row', false, 'nights', null], ['nothing', false, '', null], ['bad', false, '', null]])
  })

  test('a component takes its part, and the screen pastes it there: it looks the same as before', () => {
    const { cache, key, file } = mockup()
    const out = file('component tab-bar from part 3: every main screen\nrule calm-words: Screens speak calmly.\ntable nights: night | score\nrow nights: Mon | 4\nrow nights: Tue | 6')
    expect(out).toEqual({ added: ['tab-bar', 'calm-words', 'nights'], changed: [], refused: [], undo: [{ drop: 'components', id: 'tab-bar' }, { drop: 'rules', id: 'calm-words' }, { drop: 'data', id: 'nights' }] })
    const bar = cache.component('Snore', 'tab-bar')!
    expect(bar).toMatchObject({ kind: 'component', name: 'tab-bar', action: 'every main screen', by: 'filing', seen: false, parent: { key } })
    expect(bar.versions[0]!.html).toBe('<nav><a data-action="@home">Tonight</a><a data-action="@history: every night">History</a></nav>')
    const now = cache.get(key)!.versions[0]!.html
    expect(now).toBe('<title>Home</title><h1>Tonight</h1><p>Ready.</p><div data-component="tab-bar"></div>')
    expect(pasteComponents(now, { 'tab-bar': bar.versions[0]!.html })).toBe(HOME)
    expect(cache.boxesOf('Snore').data).toMatchObject([{ id: 'nights', columns: ['night', 'score'], rows: [['Mon', '4'], ['Tue', '6']], by: 'filing', seen: false }])
  })

  test('filing a part: its current item becomes a link to the mock it came from, the mark dropped; a data-action is kept', () => {
    const html = '<title>H</title><h1>History</h1><nav><a data-action="@home">Tonight</a><a aria-current="page">History</a><a data-action="@history: every night" aria-current="page">All</a></nav>'
    const { cache, key } = mockup()
    const h = cache.addScreen('Snore', '@history: every night', ver(html), { key, label: 'History' })!
    expect(applyFiling(cache, 'Snore', h.key, html, 'component tab-bar from part 2: every main screen', made).added).toEqual(['tab-bar'])
    expect(cache.component('Snore', 'tab-bar')!.versions[0]!.html)
      .toBe('<nav><a data-action="@home">Tonight</a><a data-action="@history">History</a><a data-action="@history: every night">All</a></nav>')
  })

  test('code refuses a bad ID, a double ID, a line over the limit, a full box and a part that is not there', () => {
    const { cache, file } = mockup()
    cache.setBox('Snore', 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'user')
    const out = file([
      'rule Tab_Bar: Bad ID.', 'rule calm: Taken.', `rule long-one: ${'x'.repeat(LIMITS.line + 1)}`, 'change rule missing: No such rule.',
      'component bar from part 99: nowhere', 'component nav-bar from part 3: every screen', 'component link from part 4: inside part 3',
      'row lonely: 1 | 2', 'table wide: a | b | c | d | e | f | g', 'well, nothing much',
    ].join('\n'))
    expect(out.added).toEqual(['nav-bar'])
    expect(out.refused.map((r) => r.split('": ')[1])).toEqual([
      '"Tab_Bar" is no ID (1 to 4 lowercase words joined by dashes)', 'rules already has or had calm', 'a line must be at most 120 characters',
      'rules has no missing', 'the screen has no part 99', 'part 4 overlaps a part filed above', 'no table above it',
      'a table has 1 to 6 named columns', 'not one of the forms',
    ])
    for (let i = 1; cache.boxesOf('Snore').rules.length < LIMITS.rules; i++) cache.setBox('Snore', 'add', 'rules', { id: `r${i}`, text: 'A rule.' }, 'user')
    expect(file('rule one-more: Too many.').refused).toEqual(['"rule one-more: Too many.": rules is full (20)'])
  })

  test('a table takes at most 8 rows of its own width; a change keeps the ID and takes the rows after it', () => {
    const { cache, file } = mockup()
    const rows = Array.from({ length: LIMITS.rows + 1 }, (_, i) => `row t: n${i} | ${i}`)
    expect(file(['table t: name | value', ...rows, 'row t: one cell'].join('\n')).refused).toEqual(['"row t: n8 | 8": a table has at most 8 rows', '"row t: one cell": table t has 2 columns'])
    file('change table t: name | amount\nrow first-row: a | 1')
    expect(cache.boxesOf('Snore').data[0]).toMatchObject({ id: 't', columns: ['name', 'amount'], rows: [['a', '1']] })
    expect(file('row t: b | 2').refused).toEqual(['"row t: b | 2": no table above it'])
    expect(file('table u: a | b\nrow t: 1 | 2\nrow u-one: 3 | 4').refused).toEqual(['"row t: 1 | 2": table t is not the one above it'])
    expect(file('table u: a | b\nrow u: 5 | 6').refused).toEqual(['"table u: a | b": data already has or had u', '"row u: 5 | 6": table u was refused'])
    expect(file('change table t: name | amount').changed).toEqual(['t'])
    expect(cache.boxesOf('Snore').data[0]!.rows).toEqual([])
    file('change rule x: nope\nrule x: Once.\nchange rule x: Twice.')
    expect(cache.boxesOf('Snore').rules).toMatchObject([{ id: 'x', text: 'Twice.' }])
  })

  test('a changed component takes its new part and its new line; a bad line is refused', () => {
    const { cache, file } = mockup()
    file('component tab-bar from part 3: every screen')
    expect(file(`change component tab-bar from part 4: ${'x'.repeat(121)}`).refused).toHaveLength(1)
    expect(file('change component tab-bar from part 4: the top of every screen').changed).toEqual(['tab-bar'])
    expect(cache.component('Snore', 'tab-bar')).toMatchObject({ action: 'the top of every screen', versions: [{}, { html: '<a data-action="@home">Tonight</a>' }] })
  })

  test('a screen changed while filing ran keeps its HTML; the component still goes in the box', () => {
    const { cache, key, file } = mockup()
    cache.addVersion(key, ver('<h1>Edited meanwhile</h1>'))
    expect(file('component tab-bar from part 3: every screen').added).toEqual(['tab-bar'])
    expect(cache.get(key)!.versions.at(-1)!.html).toBe('<h1>Edited meanwhile</h1>')
  })

  /** A mock with rule calm, then an Edit filed with `reply` (`feedback` null: an Another). */
  function edited(reply: string, feedback: string | null = 'Use dark mode') {
    const { cache, key, file } = mockup()
    cache.setBox('Snore', 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'filing')
    const v = { ...ver(HOME.replace('Ready.', 'Dark.')), createdAt: '2026-11-08T00:00:00Z', ...(feedback && { feedback }) }
    cache.addVersion(key, v)
    const filed = file(reply, v.html)
    cache.noteFiling(key, { ...filed, at: v.createdAt, screen: 'home', ms: 0, costUsd: null, version: v.createdAt })
    const rules = () => cache.boxesOf('Snore').rules.map((r) => `${r.id}: ${r.text}`)
    return { cache, key, v, rules }
  }

  test('Undo of an Edit takes back what its filing added and changed, as one change; Redo does not file it again', () => {
    const { cache, key, v, rules } = edited('rule dark-mode: Use dark mode across the app.\nchange rule calm: Very calm.\ncomponent tab-bar from part 3: every screen')
    expect(rules()).toEqual(['calm: Very calm.', 'dark-mode: Use dark mode across the app.'])
    cache.undo(key)
    expect(rules()).toEqual(['calm: Calm.'])
    expect(cache.component('Snore', 'tab-bar')).toBeUndefined()
    expect(cache.get(key)!.filed).toMatchObject({ undone: true, added: ['dark-mode', 'tab-bar'] })
    expect(cache.past('Snore').rules.at(-1)!.what).toBe('You undid the Edit of home')
    // Redo shows the Edit's design whole: the part filing took for tab-bar is back in it, not a hole.
    cache.undo(key, v.createdAt)
    expect(rules()).toEqual(['calm: Calm.'])
    const html = cache.get(key)!.versions.at(-1)!.html
    expect(html).toContain('every night">History</a>')
    expect(html).not.toMatch(/data-component="tab-bar"[^>]*><\/div>/)
  })

  test('an Edit undone before its filing starts is not filed, neither it nor the version before it', async () => {
    const { cache, key } = mockup()
    const v = { ...ver(HOME.replace('Ready.', 'Dark.')), createdAt: '2026-11-08T00:00:00Z', feedback: 'Use dark mode' }
    cache.addVersion(key, v)
    cache.undo(key)
    let asked = 0
    const fetch = (async () => { asked++; throw new Error('no model call expected') }) as unknown as Fetch
    expect(await fileDecision({ cache, key, decision: { change: 'Use dark mode' }, version: v.createdAt, fetch, env: { OPENAI_API_KEY: 'x', OPENROUTER_API_KEY: 'x' } })).toBeNull()
    expect(asked).toBe(0)
    expect(cache.get(key)!.filed).toBeUndefined()
  })

  test('an entry the user rewrote since stays; Undo of an Another takes nothing back', () => {
    const a = edited('rule dark-mode: Use dark mode across the app.')
    a.cache.setBox('Snore', 'set', 'rules', { id: 'dark-mode', text: 'Dark mode, mine.' }, 'user')
    a.cache.undo(a.key)
    expect(a.rules()).toEqual(['calm: Calm.', 'dark-mode: Dark mode, mine.'])
    const b = edited('rule dark-mode: Use dark mode across the app.', null)
    b.cache.undo(b.key)
    expect(b.rules()).toEqual(['calm: Calm.', 'dark-mode: Use dark mode across the app.'])
    expect(b.cache.get(b.key)!.filed!.undone).toBeUndefined()
  })
})

describe('the boxes in the cache', () => {
  test('a deleted ID is never used again; a deleted component leaves the screens that paste it', () => {
    const { cache, key } = mockup('<h1>x</h1><div data-component="bar"></div>')
    const bar = cache.addComponent('Snore', 'bar', 'top of every screen', ver('<nav>b</nav>'), 'user') as { key: string }
    expect(cache.addComponent('Snore', 'bar', 'again', ver('<nav></nav>'), 'user')).toBe('components already has or had bar')
    expect(cache.delete(bar.key)).toEqual([bar.key])
    expect(cache.get(key)).toBeDefined()
    expect(cache.addComponent('Snore', 'bar', 'again', ver('<nav></nav>'), 'user')).toBe('components already has or had bar')
    cache.setBox('Snore', 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'user')
    cache.setBox('Snore', 'delete', 'rules', { id: 'calm' }, 'user')
    expect(cache.setBox('Snore', 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'user')).toBe('rules already has or had calm')
    expect(cache.freeId('Snore', 'rules', 'Calm screens, always and everywhere')).toBe('calm-screens-always')
    expect(cache.freeId('Snore', 'rules', 'Calm')).toBe('calm-2')
  })

  test('the boxes survive a restart in a format 6 file, and go with their mockup', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-')), 'cache.json')
    const cache = new ScreenCache(file)
    cache.addScreen('Snore', null, ver('<h1>x</h1>'))
    cache.setBox('Snore', 'add', 'data', { id: 'nights', columns: ['night'], rows: [['Mon']] }, 'filing')
    cache.markSeen('Snore', 'data')
    const again = new ScreenCache(file)
    expect(JSON.parse(readFileSync(file, 'utf8')).version).toBe(6)
    expect(again.boxesOf('snore').data).toMatchObject([{ id: 'nights', rows: [['Mon']], by: 'filing', seen: true }])
    again.deleteApp('Snore')
    expect(new ScreenCache(file).boxesOf('Snore').data).toEqual([])
  })
})

const sse = (...events: object[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')
const env = { OPENROUTER_API_KEY: 'fake', OPENAI_API_KEY: 'fake' }

/** Screens come at once; a filing waits for `open()` and files one rule. Every screen request is kept. */
function provider() {
  let open = () => {}
  const gate = new Promise<void>((r) => { open = r })
  const screens: string[] = []
  const fetch: Fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body))
    if (body.model === 'gpt-6.1-terra') {
      await gate
      return new Response(sse({ type: 'response.output_text.delta', delta: 'rule quiet-nights: Quiet nights show in green.' },
        { type: 'response.completed', response: { model: 'gpt-6.1-terra', usage: { input_tokens: 100, output_tokens: 10 } } }))
    }
    screens.push(body.messages[1].content)
    return new Response(sse({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: '<title>S</title><h1>S</h1><a data-action="@history: every night">H</a>' }, finish_reason: 'stop' }], usage: { cost: 0.001 } }))
  }
  return { fetch, open, screens }
}

async function withServer(fileWaitMs: number, run: (s: { post: (p: string, b: object) => Promise<Response>; url: URL; p: ReturnType<typeof provider>; cache: ScreenCache }) => Promise<void>) {
  const p = provider(), cache = new ScreenCache()
  const server = createServer({ port: 0, cache, fetch: p.fetch, env, log: () => {}, fileWaitMs })
  const post = (path: string, body: object) => fetch(new URL(path, server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  try { await run({ post, url: server.url, p, cache }) } finally { p.open(); server.stop(true) }
}

describe('filing in the server', () => {
  test('a click while filing runs waits for it, so the new screen reads what was filed', () => {
    return withServer(5000, async ({ post, p }) => {
      await (await post('/api/screen', { app: 'Snore' })).text()
      expect((await (await post('/api/settle', { key: 'snore' })).json()).filing).toBe(true)
      setTimeout(p.open, 200)
      const t0 = performance.now()
      await (await post('/api/screen', { app: 'Snore', action: '@history: every night', from: 'snore', label: 'H' })).text()
      expect(performance.now() - t0).toBeGreaterThan(150)
      expect(p.screens.at(-1)).toContain('quiet-nights: Quiet nights show in green.')
    })
  })

  test('a click waits at most fileWaitMs, then goes on without it; the map with wait=1 brings what was filed', () => {
    return withServer(100, async ({ post, url, p }) => {
      await (await post('/api/screen', { app: 'Snore' })).text()
      await post('/api/settle', { key: 'snore' })
      const t0 = performance.now()
      await (await post('/api/screen', { app: 'Snore', action: '@history: every night', from: 'snore', label: 'H' })).text()
      expect(performance.now() - t0).toBeLessThan(1000)
      expect(p.screens.at(-1)).not.toContain('quiet-nights')
      expect((await (await fetch(new URL('/api/map?app=Snore', url))).json()).filing).toBe(true)
      setTimeout(p.open, 50)
      const map = await (await fetch(new URL('/api/map?app=Snore&wait=1', url))).json()
      expect(map).toMatchObject({ filing: false, boxes: { rules: [{ id: 'quiet-nights', by: 'filing', seen: false }] }, past: { rules: [{ what: 'Filing after home' }] } })
      expect(map.entries[0].filed).toMatchObject({ screen: 'home', added: ['quiet-nights'] })
    })
  })

  test('Start over does not wait for the old mockup\'s filing, and drops what it files', () => {
    return withServer(5000, async ({ post, url }) => {
      await (await post('/api/screen', { app: 'Snore' })).text()
      await post('/api/settle', { key: 'snore' })
      await post('/api/delete-app', { app: 'Snore' })
      const t0 = performance.now()
      await (await post('/api/screen', { app: 'Snore' })).text()
      expect(performance.now() - t0).toBeLessThan(1000)
      expect((await (await fetch(new URL('/api/map?app=Snore', url))).json()).boxes.rules).toEqual([])
    })
  })

  test('a component the user changes is the user\'s; Terra is no screen model', () => {
    return withServer(100, async ({ post, url, cache }) => {
      await (await post('/api/screen', { app: 'Snore' })).text()
      await post('/api/settle', { key: 'snore' })
      const bar = cache.addComponent('Snore', 'bar', 'every screen', ver('<nav></nav>'), 'filing') as { key: string }
      await (await post('/api/revise', { key: bar.key, change: 'Bigger' })).text()
      expect(cache.get(bar.key)).toMatchObject({ by: 'user', seen: true, versions: [{}, { feedback: 'Bigger' }] })
      expect((await post('/api/revise', { key: bar.key })).status).toBe(400)
      const cfg = await (await fetch(new URL('/api/config', url))).json()
      expect(cfg.models.map((m: { id: string }) => m.id)).not.toContain('gpt-6.1-terra')
      expect((await post('/api/screen', { app: 'X', model: 'gpt-6.1-terra' })).status).toBe(400)
    })
  })

  test('the user adds, changes and deletes rules and tables; a bad one is refused; looking marks a box seen', () => {
    return withServer(100, async ({ post }) => {
      expect((await post('/api/box', { app: 'Snore', op: 'add', box: 'rules', text: 'Hi.' })).status).toBe(404)
      await (await post('/api/screen', { app: 'Snore' })).text()
      const add = await (await post('/api/box', { app: 'Snore', op: 'add', box: 'rules', text: 'Scores run from 0 to 10.' })).json()
      expect(add.boxes.rules).toMatchObject([{ id: 'scores-run-from', text: 'Scores run from 0 to 10.', by: 'user', seen: true }])
      expect((await post('/api/box', { app: 'Snore', op: 'set', box: 'rules', id: 'scores-run-from', text: 'x'.repeat(121) })).status).toBe(400)
      expect((await post('/api/box', { app: 'Snore', op: 'add', box: 'data', text: 'Nights', columns: ['a', 'b'], rows: [['1']] })).status).toBe(400)
      const t = await (await post('/api/box', { app: 'Snore', op: 'add', box: 'data', text: 'Nights', columns: ['night', 'score'], rows: [['Mon', '4']] })).json()
      expect(t.boxes.data).toMatchObject([{ id: 'nights', columns: ['night', 'score'] }])
      const del = await (await post('/api/box', { app: 'Snore', op: 'delete', box: 'rules', id: 'scores-run-from' })).json()
      expect(del.boxes).toMatchObject({ rules: [], gone: { rules: ['scores-run-from'] } })
      expect(await (await post('/api/box', { app: 'Snore', op: 'set', box: 'data', id: 'nights', columns: ['night', 'x'.repeat(121)], rows: [] })).json()).toMatchObject({ error: 'a value must be at most 120 characters' })
      expect((await post('/api/box', { app: 'Snore', op: 'seen', box: 'data' })).status).toBe(200)
      expect((await post('/api/box', { app: 'Snore', op: 'drop', box: 'rules' })).status).toBe(400)
    })
  })
})

describe('Home picks the project\'s rules (XWZ031)', () => {
  const HOME = '<title>S</title><h1>S</h1><a data-action="@history: every night">H</a>'
  /** Screens answer with `home` for the first screen and HOME after; a filing files `filing`. Every request is kept. */
  function seeded(home: string, filing = 'nothing', later = HOME) {
    const screens: string[] = [], filings: string[] = []
    const fetch: Fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body))
      if (body.model === 'gpt-6.1-terra') {
        filings.push(JSON.stringify(body.input))
        return new Response(sse({ type: 'response.output_text.delta', delta: filing },
          { type: 'response.completed', response: { model: 'gpt-6.1-terra', usage: { input_tokens: 100, output_tokens: 10 } } }))
      }
      screens.push(body.messages[1].content)
      return new Response(sse({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: screens.length === 1 ? home : later }, finish_reason: 'stop' }], usage: { cost: 0.001 } }))
    }
    const cache = new ScreenCache()
    const server = createServer({ port: 0, cache, fetch, env, log: () => {}, fileWaitMs: 5000 })
    const post = (path: string, body: object) => fetch2(new URL(path, server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    return { cache, screens, filings, post, stop: () => server.stop(true) }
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
      await (await s.post('/api/screen', { app: 'Snore' })).text()
      expect(s.screens[0]).toContain(SEED_RULES)
      expect(s.cache.get('snore')!.versions[0]!.html).toBe(home)
      expect(rules(s.cache)).toEqual(['tab-bar: The main screens are buttons along the bottom of every screen.', 'plain-words: Short everyday words.'])
      expect(s.cache.map('Snore').boxes.rules[0]).toMatchObject({ by: 'filing', seen: false })
      expect(s.cache.past('Snore').rules).toMatchObject([{ what: 'Home picked the rules' }])
      // Later mocks, Another on Home and the filing read the rules in the paper, and never get the seed.
      await (await s.post('/api/screen', { app: 'Snore', action: '@history: every night', from: 'snore', label: 'H' })).text()
      await (await s.post('/api/revise', { key: 'snore' })).text()
      expect(s.screens.slice(1).map((m) => m.includes(SEED_RULES))).toEqual([false, false])
      expect(s.screens[1]).toContain('tab-bar: The main screens are buttons along the bottom of every screen.')
      expect(s.filings.join('')).toContain('plain-words: Short everyday words.')
      expect(s.filings.join('')).not.toContain('a seed of ideas')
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

  test('filing adds only rules the picked ones do not cover: a picked ID is not written over', async () => {
    const s = seeded(`${rule('plain-words', 'Short everyday words.')}\n${HOME}`, 'rule plain-words: Long words.\nrule quiet-nights: Quiet nights show in green.')
    try {
      await (await s.post('/api/screen', { app: 'Snore' })).text()
      await s.post('/api/settle', { key: 'snore' })
      for (let i = 0; i < 50 && !s.cache.get('snore')!.filed; i++) await Bun.sleep(10)
      expect(rules(s.cache)).toEqual(['plain-words: Short everyday words.', 'quiet-nights: Quiet nights show in green.'])
      expect(s.cache.get('snore')!.filed).toMatchObject({ added: ['quiet-nights'], refused: [expect.stringContaining('rules already has or had plain-words')] })
    } finally { s.stop() }
  })

  test('a shared part the first Home draws under a new component ID becomes that component, Home keeping an empty paste as filing does; an empty paste gives none', async () => {
    const nav = '<nav data-component="tab-bar"><a data-action="@home" aria-current="page">Home</a><a data-action="@history: every night">History</a></nav>'
    const later = `<title>L</title><h1>L</h1><footer data-component="later-bar"><a data-action="back">Back</a></footer>`
    const s = seeded(`<title>S</title>${rule('tab-bar', 'The main screens are buttons along the bottom.')}<h1>S</h1><div data-component="ghost"></div>\n${nav}`, 'nothing', later)
    try {
      const evs = (await (await s.post('/api/screen', { app: 'Snore' })).text()).trim().split('\n').map((l) => JSON.parse(l))
      expect(evs.at(-1)).toMatchObject({ type: 'done', filing: true }) // the page fetches the boxes
      const parts = () => s.cache.map('Snore').entries.filter((e) => e.kind === 'component')
      // The part as filing would take it (the current mark dropped), less the attribute that would paste it into itself.
      expect(parts().map((c) => [c.name, c.versions[0]!.html, c.by, c.parent?.key])).toEqual([['tab-bar', '<nav><a data-action="@home">Home</a><a data-action="@history: every night">History</a></nav>', 'filing', 'snore']])
      expect(s.cache.get('snore')!.versions[0]!.html).toBe(`<title>S</title>${rule('tab-bar', 'The main screens are buttons along the bottom.')}<h1>S</h1><div data-component="ghost"></div>\n<div data-component="tab-bar"></div>`)
      expect(evs.find((e) => e.type === 'version').version.html).toContain('<div data-component="tab-bar"></div>')
      expect(s.cache.paper('Snore').components[0]).toMatchObject({ id: 'tab-bar', on: ['home'] })
      // A later mock, and Another on Home, are filing's business: nothing is adopted from them.
      await (await s.post('/api/screen', { app: 'Snore', action: '@history: every night', from: 'snore', label: 'H' })).text()
      const again = (await (await s.post('/api/revise', { key: 'snore' })).text()).trim().split('\n').map((l) => JSON.parse(l))
      expect(again.at(-1)).toMatchObject({ type: 'done', filing: false })
      expect(parts().map((c) => c.name)).toEqual(['tab-bar'])
      // A deleted component's ID is not taken again.
      expect(s.cache.removeComponent('Snore', 'tab-bar')).toBeNull()
      s.cache.setNewestHtml('snore', nav)
      expect(s.cache.adoptDrawn('snore')).toEqual([])
    } finally { s.stop() }
  })

  test('filing and adoption leave a mock the same empty paste (cutParts); drawnParts takes the outermost drawn part only', () => {
    const html = '<h1>A</h1><nav data-component="a"><div data-component="b">x</div></nav><div data-component="c"></div>'
    expect(drawnParts(html).map((p) => [p.id, p.html])).toEqual([['a', '<nav><div data-component="b">x</div></nav>']])
    expect(cutParts(html, drawnParts(html))).toBe('<h1>A</h1><div data-component="a"></div><div data-component="c"></div>')
  })

  test('an old project has no picked rules: a Home drawn before keeps working as today', () => {
    const c = new ScreenCache()
    c.addScreen('Old', null, ver(HOME))
    expect(c.map('Old').boxes.rules).toEqual([])
    expect(drawRequest(c.paper('Old'), { id: 'home', line: 'the first screen' }, null)).not.toContain(SEED_RULES)
  })
})
