// The reader (core/src/reader.ts): a finished reply read once, on the server. On every recorded reply it finds what
// the searches it replaced find (screenName, screenIdea, screenRules, linksIn); the cache stores what it reads; a file
// of format 6 gets its links at load.
import { describe, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  DEFAULT_MODEL, ScreenCache, generateScreen, linksIn, readReply, recordedHtml, recordedReply, recordings, screenIdea, screenName, screenRules, type Link, type Version,
} from '@uxwoz/core'

const ver = (html: string, at = '2026-12-21T00:00:00Z'): Version => ({
  html, model: DEFAULT_MODEL, servedModel: null, createdAt: at, costUsd: 0.001, costEstimated: false, firstChunkMs: 900, totalMs: 4000, finishReason: 'stop',
})

describe('the reader against the searches it replaced', () => {
  test('all 228 recorded replies give the same name, summary, rules and links', () => {
    let n = 0
    const differ: string[] = []
    for (const rec of recordings().values()) for (const [screen, s] of Object.entries(rec.screens)) s.designs.forEach((d, i) => {
      const html = recordedReply(d), r = readReply(html)
      const today = { name: screenName(html), idea: screenIdea(html), rules: screenRules(html), links: linksIn(html) }
      n++
      // Only which field differs is said: the replies themselves stay unprinted.
      for (const k of ['name', 'idea', 'rules', 'links'] as const) if (!Bun.deepEquals(r[k], today[k])) differ.push(`${rec.starter}.${rec.device} ${screen} ${i}: ${k}`)
    })
    expect(n).toBe(228)
    expect(differ).toEqual([])
  })

  test('the replies hold links, names and rules, so the comparison compares something', () => {
    const all = [...recordings().values()].flatMap((rec) => Object.values(rec.screens).flatMap((s) => s.designs.map((d) => readReply(recordedReply(d)))))
    expect(all.filter((r) => r.name).length).toBe(all.length)
    expect(all.filter((r) => r.links.length).length).toBeGreaterThan(200)
    expect(all.filter((r) => r.rules.length).length).toBeGreaterThan(0)
  })
})

describe('readReply', () => {
  test('reads a control\'s words as linksIn does: aria-label, value, then text up to its end tag; entities read', () => {
    const html = '<title>Cafe &amp; Bar</title><meta name="idea" content="One  list &amp; a map"><meta name="rule" content="Tab-Bar: Buttons along the bottom.">'
      + '<button data-action="@menu: The menu" class="x">See <b>the</b>\n menu</button><a data-action=\'Help &amp; FAQ\' aria-label="Help">?</a>'
      + '<input type="submit" data-action="@pay" value="Pay now"><button aria-label="Back" data-action="back">←</button><button data-action="@x"/>'
    const r = readReply(html)
    expect(r).toEqual({
      name: 'Cafe & Bar', idea: 'One list & a map', rules: [{ id: 'tab-bar', text: 'Buttons along the bottom.' }],
      links: [{ action: '@menu: The menu', label: 'See the menu' }, { action: 'Help & FAQ', label: 'Help' }, { action: '@pay', label: 'Pay now' }, { action: 'back', label: 'Back' }, { action: '@x', label: '' }],
    })
    expect(r.links).toEqual(linksIn(html))
    expect(readReply('<h1>No title</h1>')).toEqual({ name: '', idea: '', rules: [], links: [] })
  })

  test('data-component is an attribute like any other now: the links inside such a part are read in their order', () => {
    const html = '<button data-action="@a">A</button><nav data-component="Tab-Bar" data-action="@n">'
      + '<button data-action="@b">B</button><div data-component="inner"><a data-action="@c">C</a></div></nav><a data-action="@d">D</a>'
    expect(readReply(html).links).toEqual([
      { action: '@a', label: 'A' }, { action: '@n', label: 'B C' }, { action: '@b', label: 'B' }, { action: '@c', label: 'C' }, { action: '@d', label: 'D' },
    ])
    expect(readReply(html).links).toEqual(linksIn(html))
  })
})

// The critic's cases, none of them in the 228 recordings. The reader reads as a browser does (Zel, 2026-12-21), so
// some differ from the old search; each test says what the old search found.
describe('the reader reads as a browser does', () => {
  test('1. a link in a script\'s text counts, as the old search: markup a script writes is clickable once it runs', () => {
    const html = '<ul id="l"></ul><script>l.innerHTML = `<li><button data-action="@detail: a walker">Ana</button></li>`</script><a data-action="@b">B</a>'
    expect(readReply(html).links).toEqual([{ action: '@detail: a walker', label: 'Ana' }, { action: '@b', label: 'B' }])
    expect(readReply(html).links).toEqual(linksIn(html))
  })

  test('2. links and rules in a comment, a <textarea> or a <noscript> are text, no longer found (the old search found @c, @t, @n and the rule)', () => {
    const html = '<!-- <meta name="rule" content="tabs: Tabs at the bottom."> <a data-action="@c">C</a> -->'
      + '<textarea><button data-action="@t">T</button></textarea><noscript><a data-action="@n">N</a></noscript><a data-action="@real">R</a>'
    const r = readReply(html)
    expect(r.rules).toEqual([])
    expect(r.links).toEqual([{ action: '@real', label: 'R' }])
    expect(linksIn(html).map((l) => l.action)).toEqual(['@c', '@t', '@n', '@real'])
    expect(screenRules(html)).toHaveLength(1)
  })

  test('6. a <meta> gives its attributes in any order (the old search needed name before content)', () => {
    const html = '<meta content="Cards first" name="idea"><meta content="a: A." name="rule"><meta name="rule" content="b: B.">'
    const r = readReply(html)
    expect([r.idea, r.rules]).toEqual(['Cards first', [{ id: 'a', text: 'A.' }, { id: 'b', text: 'B.' }]])
    expect([screenIdea(html), screenRules(html)]).toEqual(['', [{ id: 'b', text: 'B.' }]])
  })
})

describe('the cache stores the links', () => {
  test('every version gets its links when stored', () => {
    const cache = new ScreenCache()
    const home = cache.addScreen('Cafe', null, ver('<title>Home</title><nav data-component="bar"><a data-action="@menu">Menu</a></nav>'))!
    expect(home.versions[0]!.links).toEqual([{ action: '@menu', label: 'Menu' }])
    cache.addVersion(home.key, ver('<title>Home</title><a data-action="@cart">Cart</a>', '2026-12-22T00:00:00Z'))
    expect(home.versions[1]!.links).toEqual([{ action: '@cart', label: 'Cart' }])
  })

  test('a format 6 file loads with every version\'s links read, and is saved as format 8', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-reader-')), 'cache.json')
    const old = { ...ver('<title>Old</title><button data-action="@menu">Menu</button>', '2026-12-01T00:00:00Z') }
    const newer = ver('<title>New</title><a data-action="back">Back</a>')
    writeFileSync(file, JSON.stringify({
      version: 6, boxes: {}, states: {}, shared: {},
      entries: [{ key: 'cafe', app: 'Cafe', action: null, name: 'home', parent: null, versions: [old], redo: [newer] }],
    }))
    const cache = new ScreenCache(file)
    const home = cache.get('cafe')!
    expect(home.versions[0]!.links).toEqual([{ action: '@menu', label: 'Menu' }])
    expect(home.redo![0]!.links).toEqual([{ action: 'back', label: 'Back' }])
    // Name and idea stay as stored, so no label changes.
    expect(home.versions[0]!.name).toBeUndefined()
    cache.save()
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    expect(saved.version).toBe(8)
    expect(saved.entries[0].versions[0].links).toEqual([{ action: '@menu', label: 'Menu' }])
  })

  test('a version whose HTML is no string gets no links, and the rest of the file loads', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-reader-')), 'cache.json')
    writeFileSync(file, JSON.stringify({
      version: 6, boxes: {}, states: {}, shared: {},
      entries: [{ key: 'cafe', app: 'Cafe', action: null, name: 'home', parent: null, versions: [{ ...ver('x'), html: null }, ver('<a data-action="@m">M</a>')] }],
    }))
    const cache = new ScreenCache(file)
    expect(cache.warning).toBeNull()
    expect(cache.get('cafe')!.versions.map((v) => v.links)).toEqual([undefined, [{ action: '@m', label: 'M' }]])
    expect(existsSync(file)).toBe(true)
  })

  test('a model\'s finished design carries the links read from its reply, before any save', async () => {
    const d = [...recordings().values()][0]!.screens.home!.designs[0]!
    let done: Version | undefined
    for await (const ev of generateScreen({ user: 'x', model: DEFAULT_MODEL, recorded: d, sleep: async () => {} })) if (ev.type === 'done') done = ev.version
    expect(done!.links).toEqual(readReply(recordedHtml(d)).links)
    expect(done!.links!.length).toBeGreaterThan(0)
  })

  test('links stored by a model reply are not read again', () => {
    const cache = new ScreenCache()
    const kept: Link[] = [{ action: '@as-read', label: 'Read once' }]
    const home = cache.addScreen('Cafe', null, { ...ver('<a data-action="@other">Other</a>'), links: kept })!
    cache.save()
    expect(home.versions[0]!.links).toBe(kept)
  })
})
