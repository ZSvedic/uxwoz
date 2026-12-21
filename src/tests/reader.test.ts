// The reader (core/src/reader.ts): a finished reply read once, on the server. On every recorded reply it finds what
// the searches it replaced find (screenName, screenIdea, screenRules, linksIn); the cache stores what it reads and
// reads it again where a version's HTML changes; a file of format 6 gets its links at load.
import { describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  DEFAULT_MODEL, ScreenCache, currentAsLink, cutParts, drawnParts, linksIn, pasteComponents, readReply, recordedHtml, recordings, screenIdea, screenName, screenRules,
  screenTree, shownLinks, type Link, type Version,
} from '@uxwoz/core'

const ver = (html: string, at = '2026-12-21T00:00:00Z'): Version => ({
  html, model: DEFAULT_MODEL, servedModel: null, createdAt: at, costUsd: 0.001, costEstimated: false, firstChunkMs: 900, totalMs: 4000, finishReason: 'stop',
})

describe('the reader against the searches it replaced', () => {
  test('all 228 recorded replies give the same name, summary, rules and links', () => {
    let n = 0
    const differ: string[] = []
    for (const rec of recordings().values()) for (const [screen, s] of Object.entries(rec.screens)) s.designs.forEach((d, i) => {
      // Links as the tree takes them with no component known: each place's own links where it is (linksIn on raw HTML).
      const html = recordedHtml(d), read = readReply(html), r = { ...read, links: shownLinks(read.links) }
      const today = { name: screenName(html), idea: screenIdea(html), rules: screenRules(html), links: linksIn(html) }
      n++
      // Only which field differs is said: the replies themselves stay unprinted.
      for (const k of ['name', 'idea', 'rules', 'links'] as const) if (!Bun.deepEquals(r[k], today[k])) differ.push(`${rec.starter}.${rec.device} ${screen} ${i}: ${k}`)
    })
    expect(n).toBe(228)
    expect(differ).toEqual([])
  })

  test('every recorded Home, its drawn parts adopted as components, links through them as its pasted HTML does', () => {
    let places = 0
    for (const rec of recordings().values()) for (const d of rec.screens.home!.designs) {
      const html = recordedHtml(d), parts = drawnParts(html)
      const comps = Object.fromEntries(parts.map((p) => [p.id, currentAsLink(p.html, 'home')]))
      const adopted = cutParts(html, parts)
      places += parts.length
      expect(shownLinks(readReply(adopted).links, shown(comps))).toEqual(linksIn(pasteComponents(adopted, comps)))
    }
    expect(places).toBeGreaterThan(0)
  })

  test('the replies hold links, names and rules, so the comparison compares something', () => {
    const all = [...recordings().values()].flatMap((rec) => Object.values(rec.screens).flatMap((s) => s.designs.map((d) => readReply(recordedHtml(d)))))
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

  test('a place that pastes a component holds its own action first, then the links inside it; words that hold a place are kept', () => {
    const html = '<button data-action="@a">A</button><nav data-component="Tab-Bar" data-action="@n">'
      + '<button data-action="@b">B</button><div data-component="inner"><a data-action="@c">C</a></div></nav><a data-action="@d">D</a>'
    expect(readReply(html).links).toEqual([
      { action: '@a', label: 'A' },
      { component: 'tab-bar', links: [{ action: '@n', label: 'B C', words: '<button data-action="@b">B</button><div data-component="inner"><a data-action="@c">C</a></div></nav', tag: 'nav' }, { action: '@b', label: 'B' }, { component: 'inner', links: [{ action: '@c', label: 'C' }] }] },
      { action: '@d', label: 'D' },
    ])
  })
})

/** What the tree pastes, for components given by HTML. */
const shown = (comps: Record<string, string>) => ({ links: Object.fromEntries(Object.entries(comps).map(([id, h]) => [id, readReply(h).links])), html: comps })

// The critic's cases (none is in the 228 recordings): where a browser's parser and the old search disagree, the
// reader does what the old search did, so no link, label or rule the user sees changes.
describe('the reader finds what the old search found where a parser would not', () => {
  const same = (html: string, comps: Record<string, string> = {}) =>
    expect(shownLinks(readReply(html).links, shown(comps))).toEqual(linksIn(pasteComponents(html, comps)))

  test('1. a link in a script\'s text counts (the frame makes it clickable once the script runs)', () => {
    const html = '<ul id="l"></ul><script>l.innerHTML = `<li><button data-action="@detail: a walker">Ana</button></li>`</script><a data-action="@b">B</a>'
    expect(shownLinks(readReply(html).links)).toEqual([{ action: '@detail: a walker', label: 'Ana' }, { action: '@b', label: 'B' }])
    same(html)
  })

  test('2. links and rules in a comment, a <textarea> or a <noscript> count', () => {
    const html = '<!-- <meta name="rule" content="tabs: Tabs at the bottom."> <a data-action="@c">C</a> -->'
      + '<textarea><button data-action="@t">T</button></textarea><noscript><a data-action="@n">N</a></noscript>'
    const r = readReply(html)
    expect(r.rules).toEqual(screenRules(html))
    expect(r.rules).toEqual([{ id: 'tabs', text: 'Tabs at the bottom.' }])
    expect(shownLinks(r.links).map((l) => l.action)).toEqual(['@c', '@t', '@n'])
    same(html)
  })

  test('3. a link whose words hold a component is labelled with the pasted words', () => {
    const html = '<button data-action="@cart"><div data-component="badge"></div></button><a data-action="@x">X</a>'
    const comps = { badge: '<span>Cart (2)</span>' }
    expect(shownLinks(readReply(html).links, shown(comps))).toEqual([{ action: '@cart', label: 'Cart (2)' }, { action: '@x', label: 'X' }])
    same(html, comps)
    same(html)
    // A pasted part that ends the control early, and a placeholder whose own content held the end tag.
    same('<b data-action="@b">one <div data-component="p"></div> two</b>', { p: '<b>in</b> out' })
    same('<button data-action="@k"><div data-component="q"><button>old</button></div> after</button>', { q: '<i>new</i>' })
    // In a component, pasted one level less deep.
    same('<div data-component="bar"></div>', { bar: '<a data-action="@cart"><div data-component="badge"></div></a>', badge: 'Cart <b>3</b>' })
  })

  test('4. a place with no end tag inside a closed parent pastes over its tag only: what follows stays', () => {
    const html = '<main><div data-component="nav"><a data-action="@q">Q</a></main>'
    const comps = { nav: '<a data-action="@n">N</a>' }
    expect(shownLinks(readReply(html).links, shown(comps)).map((l) => l.action)).toEqual(['@n', '@q'])
    same(html, comps)
    same(html)
  })

  test('6. a <meta> is read only with `name` before `content`, as before', () => {
    const html = '<meta content="Cards first" name="idea"><meta content="a: A." name="rule"><meta name="rule" content="b: B.">'
    const r = readReply(html)
    expect([r.idea, r.rules]).toEqual([screenIdea(html), screenRules(html)])
    expect([r.idea, r.rules]).toEqual(['', [{ id: 'b', text: 'B.' }]])
  })
})

describe('the tree from stored links, components pasted', () => {
  // Every case: the controls of the pasted HTML (today's way) and of the stored links (the new) are the same.
  const cases: [string, Record<string, string>][] = [
    ['<h1>x</h1><div data-component="tab-bar"></div><a data-action="@d">D</a>', { 'tab-bar': '<nav><a data-action="@home">Home</a><a data-action="@log">Log</a></nav>' }],
    ['<div data-component="missing" data-action="@m"><a data-action="@in">In</a></div>', {}],
    ['<div data-component="outer"></div>', { outer: '<b data-action="@o">O</b><div data-component="mid">x</div>', mid: '<i data-action="@m">M</i><div data-component="leaf"><a data-action="@kept">K</a></div>', leaf: '<a data-action="@leaf">L</a>' }],
    ['<div data-component="loop"></div>', { loop: '<a data-action="@l">L</a><div data-component="loop"><a data-action="@raw">R</a></div>' }],
    ['<div data-component="cut"><a data-action="@gone">G</a></div><a data-action="@after">A</a>', { cut: '' }],
  ]
  test.each(cases)('%p', (html, comps) => {
    expect(shownLinks(readReply(html).links, shown(comps))).toEqual(linksIn(pasteComponents(html, comps)))
  })

  test('a screen links through the component it pastes', () => {
    const cache = new ScreenCache()
    const home = cache.addScreen('Cafe', null, ver('<title>Home</title><div data-component="tab-bar"></div>'))!
    expect(cache.addComponent('Cafe', 'tab-bar', 'every screen', ver('<nav><a data-action="@menu">Menu</a></nav>'), 'filing')).not.toBeString()
    const menu = cache.addScreen('Cafe', '@menu: The menu', ver('<title>Menu</title>'))!
    expect(screenTree(cache.map('Cafe').entries).get(menu.key)).toEqual({ level: 2, parent: home.key, label: 'Menu' })
  })
})

describe('the cache stores the links', () => {
  test('every version gets its links when stored, and again when its HTML changes', () => {
    const cache = new ScreenCache()
    const home = cache.addScreen('Cafe', null, ver('<title>Home</title><nav data-component="bar"><a data-action="@menu">Menu</a></nav>'))!
    expect(home.versions[0]!.links).toEqual([{ component: 'bar', links: [{ action: '@menu', label: 'Menu' }] }])
    cache.setNewestHtml(home.key, '<title>Home</title><a data-action="@cart">Cart</a>')
    expect(home.versions[0]!.links).toEqual([{ action: '@cart', label: 'Cart' }])
  })

  test('removing a component pastes its HTML into the screens, and their links with it', () => {
    const cache = new ScreenCache()
    const home = cache.addScreen('Cafe', null, ver('<title>Home</title><div data-component="bar"></div>'))!
    cache.addComponent('Cafe', 'bar', 'every screen', ver('<a data-action="@menu">Menu</a>'), 'filing')
    expect(cache.removeComponent('Cafe', 'bar')).toBeNull()
    expect(home.versions[0]!.links).toEqual([{ action: '@menu', label: 'Menu' }])
  })

  test('a format 6 file loads with every version\'s links read, and is saved as format 7', () => {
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
    // A screen never settled stays so: format 6 entries are not taken for format 5 ones.
    expect(home.settled).toBeUndefined()
    // Name and idea stay as stored, so no label changes.
    expect(home.versions[0]!.name).toBeUndefined()
    cache.save()
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    expect(saved.version).toBe(7)
    expect(saved.entries[0].versions[0].links).toEqual([{ action: '@menu', label: 'Menu' }])
  })

  test('links stored by a model reply are not read again', () => {
    const cache = new ScreenCache()
    const kept: Link[] = [{ action: '@as-read', label: 'Read once' }]
    const home = cache.addScreen('Cafe', null, { ...ver('<a data-action="@other">Other</a>'), links: kept })!
    cache.save()
    expect(home.versions[0]!.links).toBe(kept)
  })
})
