import { describe, expect, test } from 'bun:test'
import { DEFAULT_MODEL, MODELS, RETIRED_LABELS, VERSIONS, isModelId, mocksToVisit, modelLabel } from '@uxwoz/core'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { AI_LINE, ALTERNATIVE_REQUEST, ScreenCache, drawRequest, editRequest, isBack, nameFrom, normalizePrompt, paperText, screenIdea, screenKey, screenTree, type CacheEntry, type Paper, type Version } from '@uxwoz/core'

const ver = (html: string, createdAt = '2026-10-23T00:00:00Z'): Version => ({
  html, model: DEFAULT_MODEL, servedModel: null, createdAt,
  costUsd: 0.001, costEstimated: false, firstChunkMs: 900, totalMs: 4000, finishReason: 'stop',
})

/** A drawn screen: its first design. */
function screen(cache: ScreenCache, app: string, action: string | null, html: string, parent: { key: string; label: string } | null = null, at?: string) {
  return cache.addScreen(app, action && `@${nameFrom(action)}: ${action}`, ver(html, at), parent)!
}

describe('screen cache', () => {
  test('a key is the normalized product prompt, plus the name of a screen opened by name', () => {
    expect(normalizePrompt('  A Coffee   shop app!! ')).toBe('a coffee shop app')
    expect(screenKey('Coffee app!', '@cart: Show the cart')).toBe('coffee app » @cart')
    expect(screenKey('Coffee app', '@Cart')).toBe(screenKey('coffee app', '@cart: other words'))
  })

  test('a new screen is made by its first design, shown at once; a second first design is refused', () => {
    const cache = new ScreenCache()
    const e = cache.addScreen('Coffee app', null, ver('<h1>A</h1>'))!
    expect(e).toMatchObject({ name: 'home', versions: [{ html: '<h1>A</h1>' }], draws: 1 })
    expect(e.settled).toBeUndefined()
    expect(cache.addScreen('coffee app', null, ver('<h1>late</h1>'))).toBeUndefined()
    expect(cache.get(e.key)!.versions).toHaveLength(1)
  })

  test('versions stack up; Undo shows the one before and keeps the newer for Redo, never past the first', () => {
    const cache = new ScreenCache()
    const { key } = screen(cache, 'Cafe', null, '<h1>v1</h1>')
    cache.addVersion(key, { ...ver('<h1>v2</h1>'), feedback: 'Bigger title' })
    expect(cache.get(key)!.versions.map((v) => v.html)).toEqual(['<h1>v1</h1>', '<h1>v2</h1>'])
    expect(cache.undo(key)!.versions.map((v) => v.html)).toEqual(['<h1>v1</h1>'])
    expect(cache.get(key)!.redo!.map((v) => v.html)).toEqual(['<h1>v2</h1>'])
    expect(cache.undo(key)).toBeUndefined()
    // No version for a screen that is not there.
    expect(cache.addVersion('cafe » @cart', ver('<h1>x</h1>'))).toBeUndefined()
  })

  test('"home" and "@home" as an action mean the first screen; words with no @ open no screen', () => {
    expect(screenKey('Coffee app', 'Home')).toBe(screenKey('Coffee app', '@home: start'))
    expect(new ScreenCache().addScreen('Coffee app', 'home', ver('<h1>Menu</h1>'))!.action).toBeNull()
    expect(new ScreenCache().addScreen('Coffee app', 'Show the cart', ver('<h1>Cart</h1>'))).toBeUndefined()
  })

  test('the paper lists the app, its device, the titles and lines, and the three boxes in full', () => {
    const p: Paper = {
      app: 'Coffee app', device: 'phone', titles: ['home: the first screen', 'cart: the cart (no drawing yet)'], lines: ['home -> cart'],
      components: [{ id: 'tab-bar', where: 'every screen', html: '<nav>…</nav>' }], rules: [{ id: 'prices', text: 'Prices show in euros.' }],
      data: [{ id: 'drinks', columns: ['name', 'price'], rows: [['Latte', '3.20']] }],
    }
    expect(paperText(p)).toBe(['App: Coffee app', 'Device: a phone screen, 390 px wide.', '',
      'Screens, the first screen first (id: what it is for):', 'home: the first screen', 'cart: the cart (no drawing yet)', '',
      'Lines (a control on the first screen opens the second):', 'home -> cart', '',
      'Components (1 of 20), each with its ID, where it belongs, and its HTML:', 'tab-bar: every screen', '<nav>…</nav>', '',
      'Rules (1 of 20):', 'prices: Prices show in euros.', '',
      'Data (1 of 10 tables):', 'drinks', 'name | price', 'Latte | 3.20'].join('\n'))
    expect(paperText({ ...p, titles: [], lines: [], components: [], rules: [], data: [] })).toContain('Rules (0 of 20):\n(none)')
  })

  test('a Draw sends the paper, the screen the click came from and the screen to draw; one side asks for a different design', () => {
    const p: Paper = { app: 'Coffee app', titles: [], lines: [], components: [], rules: [], data: [] }
    const from = { id: 'home', line: 'the first screen', html: '<h1>Menu</h1>', label: 'Cart' }
    const msg = drawRequest(p, { id: 'cart', line: 'the cart' }, from, true)
    expect(msg).toEndWith(`The screen the click came from, home (the first screen):\n<h1>Menu</h1>\n\n${AI_LINE}\n\nDraw this screen: cart: the cart\nThe click came from "Cart" on home.\n\n${ALTERNATIVE_REQUEST}`)
    expect(drawRequest(p, { id: 'home', line: 'the first screen' }, null)).toEndWith(`(none)\n\n${AI_LINE}\n\nDraw this screen: home: the first screen`)
  })

  test('an Edit sends the screen or component as it is now and the change, last', () => {
    const p: Paper = { app: 'Coffee app', titles: [], lines: [], components: [], rules: [], data: [] }
    expect(editRequest(p, { id: 'home', line: 'the first screen', html: '<h1>Menu</h1>' }, 'Add prices'))
      .toMatch(/The screen as it is now, home \(the first screen\):\n<h1>Menu<\/h1>\n\nReply with the HTML of this screen again with one change;.* The change: Add prices$/)
    expect(editRequest(p, { id: 'tab-bar', line: 'every screen', html: '<nav></nav>' }, 'Bigger', true)).toContain('The component as it is now, tab-bar')
    expect(editRequest(p, { id: 'home', line: 'the first screen', html: '<h1>Menu</h1>' }, 'Add prices')).not.toContain(AI_LINE)
  })

  test('only the action back goes back; a label never decides where a click goes', () => {
    expect(isBack('back')).toBe(true)
    expect(isBack(' Back. ')).toBe(true)
    expect(isBack('@home')).toBe(false)
    expect(isBack('Back to cats')).toBe(false)
  })

  test('the idea is read from its meta tag', () => {
    expect(screenIdea('<title>Home</title><meta name="idea" content="One big  button &amp; a list">')).toBe('One big button & a list')
    expect(screenIdea("<meta name='idea' content='Cards first'>")).toBe('Cards first')
    expect(screenIdea('<h1>No idea</h1>')).toBe('')
  })

  test('a new screen takes its parent from the click, only from a drawn screen of the same mockup', () => {
    const cache = new ScreenCache()
    const menu = screen(cache, 'Cafe', null, '<h1>Menu</h1>')
    const cart = screen(cache, 'Cafe', 'Cart', '<h1>Cart</h1>', { key: menu.key, label: 'Cart' })
    expect(cart.parent).toEqual({ key: menu.key, label: 'Cart' })
    const tea = screen(cache, 'Tea', null, '<h1>T</h1>')
    expect(cache.addScreen('Cafe', '@x', ver('<h1>x</h1>'), { key: tea.key, label: 'x' })!.parent).toBeNull()
    expect(cache.addScreen('Cafe', '@y', ver('<h1>y</h1>'), { key: 'cafe » @gone', label: 'y' })!.parent).toBeNull()
  })

  test('the cache serves one mockup at a time', () => {
    const cache = new ScreenCache()
    const menu = screen(cache, 'Cafe', null, '<h1>Menu</h1>').key
    const cart = screen(cache, 'Cafe', 'Cart', '<h1>Cart</h1>', { key: menu, label: 'Cart' }).key
    screen(cache, 'Bakery', null, '<h1>Bread</h1>')
    expect(cache.map('cafe').entries.map((e) => e.key)).toEqual([menu, cart])
  })

  test('the history lists each mockup once, as first typed, most recently changed first', () => {
    const cache = new ScreenCache()
    const menu = screen(cache, 'Coffee app', null, '<h1>Menu</h1>', null, '2026-10-20T00:00:00Z')
    screen(cache, 'Tea app', null, '<h1>Tea</h1>', null, '2026-10-21T00:00:00Z')
    screen(cache, 'coffee APP', 'Cart', '<h1>Cart</h1>', { key: menu.key, label: 'Cart' }, '2026-10-22T00:00:00Z')
    expect(cache.apps()).toEqual([
      { app: 'Coffee app', id: cache.get('coffee app')!.mid, screens: 2, updatedAt: '2026-10-22T00:00:00Z' },
      { app: 'Tea app', id: cache.get('tea app')!.mid, screens: 1, updatedAt: '2026-10-21T00:00:00Z' },
    ])
    // With the name the model gave Home, for the menu's Recent.
    cache.get('tea app')!.versions.at(-1)!.name = 'Tea time'
    expect(cache.apps().find((a) => a.app === 'Tea app')!.name).toBe('Tea time')
  })

  test('each mockup gets a short ID and each entry one within it, made once and kept in the file; an old cache gets them on load', () => {
    const dir = mkdtempSync(join(tmpdir(), 'uxwoz-ids-'))
    const file = join(dir, 'cache.json')
    const cache = new ScreenCache(file)
    const menu = screen(cache, 'Coffee app', null, '<h1>Menu</h1>', null, '2026-10-20T00:00:00Z')
    const cart = screen(cache, 'Coffee app', 'Cart', '<h1>Cart</h1>', { key: menu.key, label: 'Cart' })
    const tea = screen(cache, 'Tea app', null, '<h1>Tea</h1>')
    expect(menu.mid).toMatch(/^[a-z0-9]{6}$/)
    expect(cart.mid).toBeUndefined()
    expect(tea.mid).not.toBe(menu.mid)
    for (const e of [menu, cart, tea]) expect(e.sid).toMatch(/^[a-z0-9]{2,4}$/)
    expect(cart.sid).not.toBe(menu.sid)
    // Kept: the same after a new version, and after a reload.
    cache.addVersion(menu.key, ver('<h1>Menu 2</h1>'))
    expect(cache.get(menu.key)!.mid).toBe(menu.mid!)
    const again = new ScreenCache(file)
    expect([again.get(menu.key)!.mid, again.get(cart.key)!.sid]).toEqual([menu.mid, cart.sid])
    expect(again.apps().map((a) => a.id).sort()).toEqual([menu.mid, tea.mid].sort())
    // An old cache with no IDs gets them on load, the same on every load before it is saved.
    const old = JSON.parse(readFileSync(file, 'utf8'))
    for (const e of old.entries) { delete e.mid; delete e.sid }
    writeFileSync(file, JSON.stringify(old))
    const a = new ScreenCache(file), b = new ScreenCache(file)
    expect(a.get(menu.key)!.mid).toMatch(/^[a-z0-9]{6}$/)
    expect([b.get(menu.key)!.mid, b.get(cart.key)!.sid]).toEqual([a.get(menu.key)!.mid, a.get(cart.key)!.sid])
    // Two entries of one mockup that came in with the same ID: the second gets another.
    old.entries.find((e: any) => e.key === cart.key).sid = 'zz'
    old.entries.find((e: any) => e.key === menu.key).sid = 'zz'
    writeFileSync(file, JSON.stringify(old))
    const c = new ScreenCache(file)
    expect(c.get(menu.key)!.sid).toBe('zz')
    expect(c.get(cart.key)!.sid).not.toBe('zz')
  })

  test('a mockup taken in at a sign-in keeps its IDs, unless this cache already has its mockup ID', () => {
    const mine = new ScreenCache(), theirs = new ScreenCache()
    const coffee = screen(mine, 'Coffee app', null, '<h1>Menu</h1>')
    const tea = screen(theirs, 'Tea app', null, '<h1>Tea</h1>')
    const tea2 = screen(theirs, 'Green tea app', null, '<h1>Green</h1>')
    tea2.mid = coffee.mid
    mine.takeIn(theirs)
    expect(mine.get(tea.key)!.mid).toBe(tea.mid!)
    expect(mine.get(coffee.key)!.mid).toBe(coffee.mid!)
    expect(mine.get(tea2.key)!.mid).not.toBe(coffee.mid)
  })

  test('deleting a screen takes the screens only it reached; one a button elsewhere reaches stays, under that screen', () => {
    const cache = new ScreenCache()
    const menu = screen(cache, 'Cafe', null, '<title>Menu</title>').key
    const cart = screen(cache, 'Cafe', 'Cart', '<title>Cart</title>', { key: menu, label: 'Cart' }).key
    const pay = screen(cache, 'Cafe', 'Pay', '<title>Pay</title>', { key: cart, label: 'Pay' }).key
    const help = screen(cache, 'Cafe', 'Help', '<title>Help</title>', { key: cart, label: 'Help' }).key
    const faq = screen(cache, 'Cafe', 'FAQ', '<title>FAQ</title>', { key: help, label: 'FAQ' }).key
    // The first screen links to Help too, by its name.
    cache.addVersion(menu, ver('<title>Menu</title><button data-action="@help">Help</button>'))
    expect(cache.delete(cart)!.sort()).toEqual([cart, pay].sort())
    expect(cache.get(help)!.parent).toEqual({ key: menu, label: 'Help' })
    expect(screenTree(cache.map('Cafe').entries).get(faq)).toEqual({ level: 3, parent: help, label: 'FAQ' })
    expect(cache.delete('no such screen')).toBeUndefined()
  })

  test('deleting the first screen deletes the mockup', () => {
    const cache = new ScreenCache()
    const menu = screen(cache, 'Cafe', null, '<h1>Menu</h1>').key
    const cart = screen(cache, 'Cafe', 'Cart', '<h1>Cart</h1>', { key: menu, label: 'Cart' }).key
    screen(cache, 'Bakery', null, '<h1>Bread</h1>')
    expect(cache.delete(menu)!.sort()).toEqual([menu, cart].sort())
    expect(cache.apps().map((a) => a.app)).toEqual(['Bakery'])
  })

  test('deleting a mockup removes all its screens, and no other', () => {
    const cache = new ScreenCache()
    const menu = screen(cache, 'Cafe', null, '<h1>Menu</h1>').key
    screen(cache, 'Cafe', 'Cart', '<h1>Cart</h1>', { key: menu, label: 'Cart' })
    screen(cache, 'Bakery', null, '<h1>Bread</h1>')
    expect(cache.deleteApp('CAFE')).toBe(2)
    expect(cache.map('Cafe').entries).toEqual([])
    expect(cache.apps().map((a) => a.app)).toEqual(['Bakery'])
  })

  test('a file from before names (format 2, or before versions) is moved aside, and the cache starts empty', () => {
    for (const data of [{ entries: [{ key: 'cafe', app: 'Cafe', action: null, chosen: 0, candidates: [ver('<h1>Menu</h1>')] }], links: [] },
      { version: 2, entries: [{ key: 'cafe', app: 'Cafe', action: null, level: 1, parent: null, versions: [ver('<h1>Menu</h1>')] }] }]) {
      const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-')), 'cache.json')
      writeFileSync(file, JSON.stringify(data))
      expect(new ScreenCache(file).size).toBe(0)
      expect(readdirSync(dirname(file)).some((f) => f.includes('.corrupt-'))).toBe(true)
    }
  })

  test('a file from a newer app is left alone, and nothing is saved', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-')), 'cache.json')
    const text = JSON.stringify({ version: 99, entries: [] })
    writeFileSync(file, text)
    const cache = new ScreenCache(file)
    expect(cache.warning).toContain('newer version')
    screen(cache, 'Cafe', null, '<h1>Menu</h1>')
    expect(readFileSync(file, 'utf8')).toBe(text)
  })

  test('format 3 and 4 files load with empty boxes; the spec feature\'s boxes go at the next save', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-')), 'cache.json')
    const entry = { key: 'cafe', app: 'Cafe', action: null, name: 'home', parent: null, versions: [{ ...ver('<h1>Menu</h1>'), spec: {}, misses: [], plan: 'x' }] }
    for (const version of [3, 4]) {
      writeFileSync(file, JSON.stringify({ version, entries: [entry], specs: { cafe: {} }, reviews: { cafe: {} } }))
      const cache = new ScreenCache(file)
      expect(cache.get('cafe')?.versions[0]?.html).toBe('<h1>Menu</h1>')
      expect(cache.boxesOf('Cafe')).toMatchObject({ rules: [], data: [] })
      screen(cache, 'Cafe', 'Cart', '<h1>Cart</h1>', { key: 'cafe', label: 'Cart' })
      const saved = JSON.parse(readFileSync(file, 'utf8'))
      expect(Object.keys(saved)).toEqual(['version', 'entries', 'boxes', 'states', 'shared'])
    }
    // An old screen with no name yet goes; a first screen with none is home.
    writeFileSync(file, JSON.stringify({ version: 4, entries: [{ ...entry, name: undefined }, { key: 'cafe » cart', app: 'Cafe', action: 'Cart', parent: null, versions: [], proposals: [null, null] }] }))
    expect(new ScreenCache(file).map('Cafe').entries.map((e) => [e.key, e.name])).toEqual([['cafe', 'home']])
  })

  test('a cache file survives a restart', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-')), 'cache.json')
    const cache = new ScreenCache(file)
    const menu = screen(cache, 'Coffee app', null, '<h1>Menu</h1>')
    cache.addScreen('Coffee app', '@cart', ver('<h1>Cart</h1>'), { key: menu.key, label: 'Cart' })
    const again = new ScreenCache(file)
    expect(again.get(menu.key)?.versions[0]?.html).toBe('<h1>Menu</h1>')
    expect(again.get(screenKey('coffee app', '@cart'))?.versions).toEqual([{ ...ver('<h1>Cart</h1>'), links: [] }])
  })
})

describe('versions, Redo, draws and settling', () => {
  const at = (n: number) => `2026-10-23T00:00:${String(n).padStart(2, '0')}Z`
  const htmls = (vs?: Version[]) => (vs ?? []).map((v) => v.html)

  test('Undo with a time shows that version, back or forward; the versions after it wait in redo', () => {
    const cache = new ScreenCache()
    const { key } = screen(cache, 'Cafe', null, 'v1', null, at(1))
    cache.addVersion(key, ver('v2', at(2)))
    cache.addVersion(key, ver('v3', at(3)))
    let e = cache.undo(key, at(1))!
    expect([htmls(e.versions), htmls(e.redo)]).toEqual([['v1'], ['v2', 'v3']])
    // Redo sends the next one's time.
    e = cache.undo(key, at(2))!
    expect([htmls(e.versions), htmls(e.redo)]).toEqual([['v1', 'v2'], ['v3']])
    e = cache.undo(key, at(3))!
    expect([htmls(e.versions), e.redo]).toEqual([['v1', 'v2', 'v3'], undefined])
    // The one showing: nothing changes. No such version: undefined.
    expect(htmls(cache.undo(key, at(3))!.versions)).toEqual(['v1', 'v2', 'v3'])
    expect(cache.undo(key, at(9))).toBeUndefined()
    expect(cache.undo('no such screen')).toBeUndefined()
  })

  test('a new version puts the redo ones back first and goes last; the oldest go past VERSIONS', () => {
    const cache = new ScreenCache()
    const { key } = screen(cache, 'Cafe', null, 'v1', null, at(1))
    cache.addVersion(key, ver('v2', at(2)))
    cache.addVersion(key, ver('v3', at(3)))
    cache.undo(key, at(1))
    const e = cache.addVersion(key, ver('v4', at(4)))!
    expect([htmls(e.versions), e.redo]).toEqual([['v1', 'v2', 'v3', 'v4'], undefined])
    for (let n = 5; n <= 12; n++) cache.addVersion(key, ver(`v${n}`, at(n)))
    expect(cache.get(key)!.versions).toHaveLength(VERSIONS)
    expect(cache.get(key)!.versions[0]!.html).toBe('v3')
    // With some in redo, versions and redo together keep VERSIONS.
    cache.undo(key, at(5))
    cache.addVersion(key, ver('v13', at(13)))
    expect(htmls(cache.get(key)!.versions)).toEqual(['v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10', 'v11', 'v12', 'v13'])
  })

  test('a component gets Undo and Redo too, each a change of its box', () => {
    const cache = new ScreenCache()
    const c = cache.addComponent('Cafe', 'tab-bar', 'bottom of every screen', ver('<nav>1</nav>', at(1)), 'user') as CacheEntry
    cache.addVersion(c.key, { ...ver('<nav>2</nav>', at(2)), feedback: 'Bigger' })
    expect(htmls(cache.undo(c.key)!.versions)).toEqual(['<nav>1</nav>'])
    expect(htmls(cache.undo(c.key, at(2))!.versions)).toEqual(['<nav>1</nav>', '<nav>2</nav>'])
    expect(cache.past('Cafe').components.map((p) => p.what)).toEqual(['Added tab-bar', 'Edit of tab-bar: Bigger', 'You undid a version of tab-bar', 'You redid a version of tab-bar'])
  })

  test('draws counts the designs from the current prompt: Another adds one, an Edit none, a Draw again starts at 1', () => {
    const cache = new ScreenCache()
    const { key } = screen(cache, 'Cafe', null, 'v1', null, at(1))
    expect(cache.get(key)!.draws).toBe(1)
    cache.addVersion(key, ver('v2', at(2)))
    expect(cache.get(key)!.draws).toBe(2)
    cache.addVersion(key, { ...ver('v3', at(3)), feedback: 'Bigger' })
    expect(cache.get(key)!.draws).toBe(2)
    cache.addVersion(key, { ...ver('v4', at(4)), prompt: 'a menu with photos' })
    expect(cache.get(key)!.draws).toBe(1)
  })

  test('settling: the first time counts in the boxes, again only after a new design, never for an Edit', () => {
    const cache = new ScreenCache()
    const home = cache.addScreen('Cafe', null, ver('v1', at(1)))!
    expect(cache.settle('cafe » @nowhere')).toBeNull()
    expect(cache.settle(home.key)).toBe('first')
    expect([cache.get(home.key)!.settled, cache.boxesOf('Cafe').settled]).toEqual([at(1), 1])
    expect(cache.settle(home.key)).toBeNull()
    cache.addVersion(home.key, { ...ver('v2', at(2)), feedback: 'Bigger' })
    expect(cache.settle(home.key)).toBeNull()
    cache.addVersion(home.key, ver('v3', at(3)))
    expect(cache.settle(home.key)).toBe('again')
    expect([cache.get(home.key)!.settled, cache.boxesOf('Cafe').settled]).toEqual([at(3), 1])
    // Undo and Redo show versions no newer than the one filed: nothing to file.
    cache.undo(home.key, at(1))
    expect(cache.wouldSettle(home.key)).toBeNull()
    expect(cache.settle(home.key)).toBeNull()
    cache.undo(home.key, at(3))
    expect(cache.settle(home.key)).toBeNull()
    const cart = cache.addScreen('Cafe', '@cart', ver('c', at(4)), { key: home.key, label: 'Cart' })!
    expect(cache.settle(cart.key)).toBe('first')
    expect(cache.boxesOf('Cafe').settled).toBe(2)
  })

  test('rename moves every key of the project and keeps its address IDs; a name in use throws', () => {
    const cache = new ScreenCache()
    const home = screen(cache, 'Cafe', null, '<a data-action="@cart">Cart</a>')
    const cart = screen(cache, 'Cafe', 'cart', '<h1>Cart</h1>', { key: home.key, label: 'Cart' })
    cache.addComponent('Cafe', 'tab-bar', 'bottom', ver('<nav></nav>'), 'user')
    cache.setBox('Cafe', 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'user')
    cache.noteVisit('Cafe', { at: at(9), ms: 1, costUsd: 0, screens: 1, refused: [], seen: false, changes: [{ text: 'redrew cart', undo: { key: cart.key, createdAt: cart.versions[0]!.createdAt } }] })
    cache.ownShared('Cafe').feedback.push({ id: 'f'.repeat(16), at: at(1), visitor: 'v', name: 'V', screen: cart.key, title: 'Cart', kind: 'comment', text: 'Hi' })
    screen(cache, 'Bakery', null, '<h1>Bread</h1>')
    const ids = [home.mid, home.sid, cart.sid]

    expect(() => cache.rename('Cafe', 'bakery!')).toThrow()
    cache.rename('Cafe', 'A Coffee Bar')
    const m = cache.map('a coffee bar')
    expect(m.entries.map((e) => [e.key, e.app])).toEqual([['a coffee bar', 'A Coffee Bar'], ['a coffee bar » @cart', 'A Coffee Bar'], ['a coffee bar » #tab-bar', 'A Coffee Bar']])
    expect(cache.get('a coffee bar » @cart')!.parent).toEqual({ key: 'a coffee bar', label: 'Cart' })
    expect([cache.get('a coffee bar')!.mid, cache.get('a coffee bar')!.sid, cache.get('a coffee bar » @cart')!.sid]).toEqual(ids)
    expect(m.boxes.rules.map((r) => r.id)).toEqual(['calm'])
    expect(m.boxes.visits![0]!.changes[0]!.undo).toMatchObject({ key: 'a coffee bar » @cart' })
    expect(cache.past('A coffee bar').rules).toHaveLength(1)
    expect(cache.sharedOf('a coffee bar').feedback[0]!.screen).toBe('a coffee bar » @cart')
    expect(cache.map('Cafe').entries).toEqual([])
    expect(cache.boxesOf('Cafe').rules).toEqual([])
    expect(cache.apps().map((a) => a.app).sort()).toEqual(['A Coffee Bar', 'Bakery'])
    // Undo of a component still finds it under its new key.
    expect(cache.undoBox('A coffee bar', 'rules')).toBeNull()
    expect(cache.undoBox('A coffee bar', 'components')).toBeNull()
    expect(cache.component('A coffee bar', 'tab-bar')).toBeUndefined()
  })

  test('a version 5 file: an open A OR B loads as versions B then A, one side as that one, none not at all', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-')), 'cache.json')
    const home = { key: 'cafe', app: 'Cafe', action: null, name: 'home', parent: null, versions: [ver('home', at(1))] }
    const open = (name: string, proposals: (Version | null)[]) => ({ key: `cafe » @${name}`, app: 'Cafe', action: name, name, parent: { key: 'cafe', label: name }, versions: [], proposals })
    writeFileSync(file, JSON.stringify({ version: 5, entries: [home, open('both', [ver('A', at(2)), ver('B', at(3))]), open('one', [null, ver('B', at(4))]), open('none', [null, null])],
      boxes: { cafe: { rules: [], data: [], gone: { components: [], rules: [], data: [] }, picks: 7 } } }))
    const cache = new ScreenCache(file)
    expect(htmls(cache.get('cafe » @both')!.versions)).toEqual(['B', 'A'])
    expect(cache.get('cafe » @both')!.proposals).toBeUndefined()
    expect(cache.get('cafe » @both')!.settled).toBeUndefined()
    expect(htmls(cache.get('cafe » @one')!.versions)).toEqual(['B'])
    expect(cache.get('cafe » @none')).toBeUndefined()
    expect(cache.get('cafe')!.settled).toBe(at(1))
    expect(cache.boxesOf('Cafe').settled).toBe(7)
    // No count of the last visit stored: it is taken as the last automatic one, at 5, so 3 mocks are left as before.
    expect(cache.boxesOf('Cafe').visitedAt).toBe(5)
    expect(mocksToVisit(cache.boxesOf('Cafe'))).toBe(3)
    cache.save()
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    expect(saved.version).toBe(7)
    expect(saved.boxes.cafe.picks).toBeUndefined()
  })
})

test('takeIn: another cache\'s mockups come in whole; a prompt this cache has is skipped', () => {
  const from = new ScreenCache(), to = new ScreenCache()
  const home = screen(from, 'Dog walks', null, '<a href="@map">Map</a>')
  screen(from, 'Dog walks', 'map', '<h1>Map</h1>', { key: home.key, label: 'Map' })
  from.addComponent('Dog walks', 'bar', 'top of every screen', ver('<nav>b</nav>'), 'user')
  from.setBox('Dog walks', 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'user')
  from.ownShared('Dog walks').shares.push({ token: 'ab'.repeat(16), role: 'view', createdAt: '2026-11-11T00:00:00Z', used: 0, opens: 1 })
  screen(from, 'A cafe', null, '<h1>visitor cafe</h1>')
  screen(to, 'a  cafe!', null, '<h1>account cafe</h1>')

  expect(to.takeIn(from)).toEqual(['Dog walks'])
  expect(to.map('dog walks').entries.map((e) => e.name).sort()).toEqual(['bar', 'home', 'map'])
  expect(to.boxesOf('Dog walks').rules.map((r) => r.id)).toEqual(['calm'])
  expect(to.past('Dog walks').rules).toHaveLength(1)
  expect(to.share('ab'.repeat(16))?.root).toBe('dog walks')
  expect(to.find('a cafe', null)!.versions[0]!.html).toBe('<h1>account cafe</h1>')
  // Copies: a change in one cache leaves the other as it was.
  to.setBox('Dog walks', 'add', 'rules', { id: 'warm', text: 'Warm.' }, 'user')
  expect(from.boxesOf('Dog walks').rules).toHaveLength(1)
  expect(to.takeIn(from)).toEqual([])
})

test('a cache drawn with a model no longer offered opens; its versions keep the id and show the old label', () => {
  const [old, label] = Object.entries(RETIRED_LABELS)[0]!
  expect(isModelId(old)).toBe(false)
  const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-retired-')), 'cache.json')
  const home = new ScreenCache(file).addScreen('Old shop', null, { ...ver('<h1>Shop</h1>'), model: old })!
  const again = new ScreenCache(file).get(home.key)!
  expect(again.versions.at(-1)!.model).toBe(old)
  expect(modelLabel(again.versions.at(-1)!.model)).toBe(label)
  expect(modelLabel(DEFAULT_MODEL)).toBe(MODELS[DEFAULT_MODEL].label)
  expect(modelLabel('never-a-model')).toBe('never-a-model')
})
