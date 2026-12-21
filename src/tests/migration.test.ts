// A cache file of format 7 made one box at load (core/src/migration.ts, XWZ036 step 2a): components pasted into the
// versions that paste them, the mock's own item marked current, links read again, and what filing and the fixer
// kept dropped; Rules stays. Saved as format 8.
import { describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_MODEL, ScreenCache, migrateToOneBox, oldMocks, pasteOld, screenTree } from '@uxwoz/core'
import { versionRows } from '../packages/web/src/flip.ts'
import { convertOldFiles } from '../packages/web/src/desks.ts'

const ver = (html: string, at: string, more: object = {}) => ({
  html, model: DEFAULT_MODEL, servedModel: null, createdAt: at, costUsd: 0.001, costEstimated: false, firstChunkMs: 900, totalMs: 4000, finishReason: 'stop', ...more,
})
const T = (n: number) => `2026-12-${String(n).padStart(2, '0')}T00:00:00Z`
const NAV_OLD = '<nav><a data-action="@home">Home</a><a data-action="@log">Log</a></nav>'
const NAV = '<nav><a data-action="@home">Home</a><a data-action="@log">Log</a><a data-action="@stats">Stats</a></nav>'
const PLACE = '<div data-component="tab-bar"></div>'

/** A format 7 file: Home and Log paste the tab bar; a component, Data, notes, settle and filing as filing left them. */
function format7() {
  return {
    version: 7,
    entries: [
      {
        key: 'habits', app: 'Habits', action: null, name: 'home', parent: null, settled: T(1), filed: { screen: 'home', at: T(1) },
        versions: [ver(`<title>Old</title><h1>Old</h1>${PLACE}`, T(1), { links: [{ component: 'tab-bar', links: [] }] }), ver(`<title>Home</title><h1>Today</h1>${PLACE}`, T(2), { by: 'fixer', feedback: 'Show today first' })],
        redo: [ver(`<title>Later</title>${PLACE}<a data-action="@x">X</a>`, T(3))],
      },
      { key: 'habits » @log', app: 'Habits', action: '@log: the log', name: 'log', parent: { key: 'habits', label: 'Log' }, versions: [ver(`<title>Log</title>${PLACE}<p>${PLACE.replace('tab-bar', 'unknown')}</p>`, T(4))] },
      { key: 'habits » @stats', app: 'Habits', action: '@stats', name: 'stats', parent: { key: 'habits', label: 'Stats' }, versions: [ver('<title>Stats</title><p>No paste</p>', T(5))] },
      { key: 'habits » #tab-bar', app: 'Habits', action: null, name: 'tab-bar', kind: 'component', parent: { key: 'habits', label: 'tab-bar' }, by: 'filing', at: 'every screen', seen: false,
        versions: [ver(NAV_OLD, T(1)), ver(NAV, T(6), { feedback: 'Add stats' })] },
      { key: 'other', app: 'Other', action: null, name: 'home', parent: null, versions: [ver(`<title>Other</title>${PLACE}`, T(7))] },
    ],
    boxes: {
      habits: {
        rules: [{ id: 'calm', text: 'Calm words.', by: 'user', at: T(1), seen: true }],
        data: [{ id: 'habits', columns: ['name'], rows: [['Walk']] }], visits: [{ at: T(8), changes: [] }], settled: 2, visitedAt: 2,
        gone: { components: ['old-bar'], rules: ['loud'], data: [] },
      },
    },
    states: { habits: { rules: [{ list: [], gone: ['loud'], what: 'You added calm', at: T(1) }], components: [{ list: [], gone: [], what: 'Added tab-bar' }], data: [] } },
    shared: {},
  }
}

describe('a format 7 file made one box', () => {
  test('each version that pastes a component gets its newest HTML in place, its own item marked current; links read again', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-migrate-')), 'cache.json')
    writeFileSync(file, JSON.stringify(format7()))
    const cache = new ScreenCache(file)
    expect(cache.warning).toBeNull()
    const home = cache.get('habits')!, log = cache.get('habits » @log')!
    const homeNav = '<nav><a data-action="@home" aria-current="page">Home</a><a data-action="@log">Log</a><a data-action="@stats">Stats</a></nav>'
    // The showing version, the one in History and the one waiting for Redo: all pasted, all with the newest tab bar.
    expect(home.versions.map((v) => v.html)).toEqual([`<title>Old</title><h1>Old</h1>${homeNav}`, `<title>Home</title><h1>Today</h1>${homeNav}`])
    expect(home.redo![0]!.html).toBe(`<title>Later</title>${homeNav}<a data-action="@x">X</a>`)
    // Log marks its own item; an ID no component had stays as it was.
    expect(log.versions[0]!.html).toBe(`<title>Log</title><nav><a data-action="@home">Home</a><a data-action="@log" aria-current="page">Log</a><a data-action="@stats">Stats</a></nav><p><div data-component="unknown"></div></p>`)
    // A mock that pasted nothing and has no link to itself is left byte for byte.
    expect(cache.get('habits » @stats')!.versions[0]!.html).toBe('<title>Stats</title><p>No paste</p>')
    // The links are the pasted HTML's, read again: the old component places are gone.
    expect(home.versions[0]!.links).toEqual([{ action: '@home', label: 'Home' }, { action: '@log', label: 'Log' }, { action: '@stats', label: 'Stats' }])
    expect(home.redo![0]!.links!.map((l) => l.action)).toEqual(['@home', '@log', '@stats', '@x'])
    expect(screenTree(cache.map('Habits').entries).get('habits » @stats')).toMatchObject({ parent: 'habits', level: 2 })
    // Another project's place is not filled by this project's component.
    expect(cache.get('other')!.versions[0]!.html).toBe(`<title>Other</title>${PLACE}`)
  })

  test('components, Data, the fixer\'s notes and what filing kept go; Rules, its gone IDs and its Undo stay; saved as format 8', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-migrate-')), 'cache.json')
    writeFileSync(file, JSON.stringify(format7()))
    const cache = new ScreenCache(file)
    expect(cache.map('Habits').entries.map((e) => e.name)).toEqual(['home', 'log', 'stats'])
    expect(cache.boxesOf('Habits')).toEqual({ rules: [{ id: 'calm', text: 'Calm words.', by: 'user', at: T(1), seen: true }], gone: { rules: ['loud'] } })
    expect(cache.past('Habits').rules.map((p) => p.what)).toEqual(['You added calm'])
    expect(cache.undoBox('Habits', 'rules')).toBeNull()
    expect(cache.boxesOf('Habits')).toMatchObject({ rules: [], gone: { rules: ['loud', 'calm'] } })
    cache.save()
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    expect(saved.version).toBe(8)
    expect(Object.keys(saved.states.habits)).toEqual(['rules'])
    for (const e of saved.entries) for (const k of ['kind', 'filed', 'settled', 'by', 'at', 'seen']) expect(e).not.toHaveProperty(k)
    // Only the fixer's version keeps its `by`.
    expect(saved.entries.flatMap((e: any) => [...e.versions, ...e.redo ?? []]).filter((v: any) => 'by' in v).map((v: any) => [v.by, v.feedback])).toEqual([['fixer', 'Show today first']])
    // Loaded again, format 8 is not migrated twice: the HTML stays as saved.
    const again = new ScreenCache(file)
    expect(again.get('habits')!.versions.at(-1)!.html).toBe(cache.get('habits')!.versions.at(-1)!.html)
  })

  test('a file of format 6 or older is made one box too, after the earlier steps', () => {
    const data = format7()
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-migrate-')), 'cache.json')
    writeFileSync(file, JSON.stringify({ ...data, version: 6 }))
    const cache = new ScreenCache(file)
    expect(cache.get('habits')!.versions.at(-1)!.html).toContain('aria-current="page">Home</a>')
    expect(cache.map('Habits').entries).toHaveLength(3)
  })
})

describe('migrateToOneBox and pasteOld, frozen', () => {
  test('a place nested in a component pastes three levels deep; a component pasting itself stops there; every own item is marked', () => {
    const data = {
      entries: [
        { key: 'a', app: 'A', name: 'home', versions: [{ html: '<div data-component="outer"></div>' }] },
        { key: 'a » #outer', app: 'A', name: 'outer', kind: 'component', versions: [{ html: '<b>O</b><div data-component="inner"></div>' }] },
        { key: 'a » #inner', app: 'A', name: 'inner', kind: 'component', versions: [{ html: '<a data-action="@home">I</a><div data-component="inner">x</div>' }] },
      ],
    }
    migrateToOneBox(data)
    expect(data.entries.map((e) => e.key)).toEqual(['a'])
    expect(data.entries[0]!.versions[0]!.html).toBe('<b>O</b><a data-action="@home" aria-current="page">I</a><a data-action="@home" aria-current="page">I</a><div data-component="inner">x</div>')
  })

  test('its own items are marked whether it pasted or not, as the page marked them', () => {
    const html = '<a data-action="@home">Home</a>'
    expect(pasteOld(html, { bar: '<nav></nav>' }, 'home')).toBe('<a data-action="@home" aria-current="page">Home</a>')
    expect(pasteOld(`${html}<div data-component="bar"></div>`, { bar: '<nav></nav>' }, 'home')).toBe('<a data-action="@home" aria-current="page">Home</a><nav></nav>')
    expect(pasteOld('<a data-action="@other">O</a>', {}, 'home')).toBe('<a data-action="@other">O</a>')
  })

  test('a file with no boxes or states loads; boxes left with other boxes only get an empty Rules', () => {
    const data: any = { entries: [], boxes: { x: { data: [], gone: { data: ['t'] } } } }
    migrateToOneBox(data)
    expect(data.boxes.x).toEqual({ rules: [], gone: { rules: [] } })
    expect(() => migrateToOneBox({})).not.toThrow()
  })
})

describe('the critic\'s three cases', () => {
  const load = (data: object) => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-migrate-')), 'cache.json')
    writeFileSync(file, JSON.stringify(data))
    return new ScreenCache(file)
  }

  test('1. a mock that pastes nothing still has its link to itself marked current, as the old page showed it', () => {
    const cache = load({ version: 7, boxes: {}, states: {}, shared: {}, entries: [
      { key: 'solo app', app: 'Solo app', action: null, name: 'home', parent: null, versions: [ver('<title>Home</title><a data-action="@solo">Solo</a>', T(1))] },
      { key: 'solo app » @solo', app: 'Solo app', action: 'solo', name: 'solo', parent: { key: 'solo app', label: 'Solo' }, versions: [ver('<title>Solo</title><a data-action="@solo">me</a>', T(2))] },
    ] })
    expect(cache.get('solo app » @solo')!.versions[0]!.html).toBe('<title>Solo</title><a data-action="@solo" aria-current="page">me</a>')
    expect(cache.get('solo app')!.versions[0]!.html).toBe('<title>Home</title><a data-action="@solo">Solo</a>')
  })

  test('2. a format 5 Home with no name gets its own item in a pasted tab bar marked, as home', () => {
    const cache = load({ version: 5, boxes: {}, entries: [
      { key: 'old app', app: 'Old app', action: null, parent: null, versions: [ver(`<title>Home</title>${PLACE}`, T(1))] },
      { key: 'old app » #tab-bar', app: 'Old app', action: 'every screen', name: 'tab-bar', kind: 'component', parent: { key: 'old app', label: 'tab-bar' }, versions: [ver(NAV_OLD, T(1))] },
    ] })
    const home = cache.get('old app')!
    expect(home.name).toBe('home')
    expect(home.versions[0]!.html).toBe('<title>Home</title><nav><a data-action="@home" aria-current="page">Home</a><a data-action="@log">Log</a></nav>')
  })

  test('3. a version the fixer made keeps by: fixer, and History says Fixer: …, not Edit: …', () => {
    const cache = load({ version: 7, boxes: {}, states: {}, shared: {}, entries: [
      { key: 'fix app', app: 'Fix app', action: null, name: 'home', parent: null, versions: [
        ver('<title>Home</title>', T(1)), ver('<title>Home</title><h2>Calmer</h2>', T(2), { feedback: 'Make it calmer', by: 'fixer' }),
        ver('<title>Home</title><h2>Bigger</h2>', T(3), { feedback: 'Bigger title' })] },
    ] })
    const home = cache.get('fix app')!
    expect(home.versions.map((v) => v.by)).toEqual([undefined, 'fixer', undefined])
    expect(versionRows(home, Date.parse(T(4))).map((r) => r.label)).toEqual(['Edit: Bigger title', 'Fixer: Make it calmer', 'First design'])
  })
})

describe('a migrated project and old mocks (XWZ036 step 2b)', () => {
  test('Home\'s old rule tags go; each showing version is taken as drawn from Home and Rules as they are, and turns old at the next change', () => {
    const dir = mkdtempSync(join(tmpdir(), 'uxwoz-mig-old-'))
    const file = join(dir, 'cache.json'), data = format7()
    data.entries[0]!.versions[1]!.html = `<title>Home</title>\n<meta name="rule" content="calm: Calm words.">\n<h1>Today</h1>${PLACE}`
    writeFileSync(file, JSON.stringify(data))
    const c = new ScreenCache(file)
    expect(c.get('habits')!.versions.at(-1)!.html).not.toContain('name="rule"')
    expect(c.paper('Habits').home).not.toContain('name="rule"')
    expect(c.get('habits')!.versions.at(-1)!.drawnFrom).toEqual({ rules: 0 })
    expect(c.get('habits » @log')!.versions.at(-1)!.drawnFrom).toEqual({ home: T(2), rules: 0 })
    const old = () => oldMocks(c.map('Habits').entries, c.rulesRev('Habits')).map((e) => e.name)
    expect(old()).toEqual([])
    c.setBox('Habits', 'set', 'rules', { id: 'calm', text: 'Very calm words.' }, 'user')
    expect(old()).toEqual(['home', 'log', 'stats'])
  })

  test('the paper leaves out rule tags a Home still holds', () => {
    const c = new ScreenCache()
    c.addScreen('Cafe', null, ver('<title>Menu</title><meta name="rule" content="calm: Calm."><h1>Menu</h1>', T(1)))
    expect(c.paper('Cafe').home).toBe('<title>Menu</title><h1>Menu</h1>')
  })
})

describe('the start-up pass (XWZ038 step 1)', () => {
  test('the owner\'s file and every person\'s older than format 8 are saved as 8, one log line each; the rest are left as they are', () => {
    const dir = mkdtempSync(join(tmpdir(), 'uxwoz-convert-')), users = join(dir, 'users')
    mkdirSync(users)
    const owner = join(dir, 'screen-cache.json'), ana = join(users, 'a'.repeat(32) + '.json'), bo = join(users, 'b'.repeat(32) + '.json')
    const newer = join(users, 'c'.repeat(32) + '.json'), broken = join(users, 'd'.repeat(32) + '.json'), notJson = join(users, 'notes.txt')
    writeFileSync(owner, JSON.stringify(format7()))
    writeFileSync(ana, JSON.stringify({ ...format7(), version: 6 }))
    const current = JSON.stringify({ version: 8, entries: [], boxes: {}, states: {}, shared: {} })
    writeFileSync(bo, current)
    writeFileSync(newer, JSON.stringify({ version: 9, entries: [] }))
    writeFileSync(broken, '{ half')
    writeFileSync(notJson, '{"version": 7}')
    const said: string[] = []
    expect(convertOldFiles(owner, users, (m) => said.push(m))).toEqual([owner, ana])
    expect(said).toEqual([`converted ${owner} from format 7 to 8`, `converted ${ana} from format 6 to 8`])
    for (const f of [owner, ana]) {
      const saved = JSON.parse(readFileSync(f, 'utf8'))
      expect(saved.version).toBe(8)
      expect(saved.entries.map((e: { key: string }) => e.key)).toContain('habits » @log')
      expect(saved.boxes.habits.gone).toEqual({ rules: ['loud'] })
    }
    expect(readFileSync(bo, 'utf8')).toBe(current)
    expect(readFileSync(newer, 'utf8')).toBe('{"version":9,"entries":[]}')
    expect(readFileSync(broken, 'utf8')).toBe('{ half')
    expect(readFileSync(notJson, 'utf8')).toBe('{"version": 7}')
    // Run again, nothing is left to convert.
    expect(convertOldFiles(owner, users, (m) => said.push(m))).toEqual([])
    expect(said).toHaveLength(2)
  })

  test('no owner\'s file and no users folder: nothing to do', () => {
    const dir = mkdtempSync(join(tmpdir(), 'uxwoz-convert-'))
    expect(convertOldFiles(join(dir, 'screen-cache.json'), join(dir, 'users'), () => { throw new Error('no log') })).toEqual([])
    expect(existsSync(join(dir, 'screen-cache.json'))).toBe(false)
  })
})
