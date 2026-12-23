// The cards a mock or a box flips to, worked out with no page (web/src/flip.ts): History's list and its marks, when
// Undo and Redo are live, when 🎲 asks for new words, Info's fields, the box's buttons; Rules' header.
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import type { CacheEntry, Rule, Version } from '@uxwoz/core'
import {
  REDRAW_BUTTON, ago, anotherAsks, arrived, boxButtons, boxFields, boxRows, BOX_TITLE, boxUndoLive, draftsOf, edgesOf, mockFields, oldLine, pressedOf, redoAt, redrawNext, titleOf,
  undoLive, versionRows,
} from '../packages/web/src/flip.ts'
import { countLabel } from '../packages/web/src/boxes.ts'
import { DEFAULT_MODEL, LIMITS } from '@uxwoz/core'

const NOW = Date.parse('2026-11-24T12:00:00Z')
const v = (min: number, more: Partial<Version> = {}): Version => ({
  html: '<h1>x</h1>', model: DEFAULT_MODEL, servedModel: null, createdAt: new Date(NOW - min * 60_000).toISOString(),
  costUsd: 0.001, costEstimated: false, firstChunkMs: 400, totalMs: 2900, finishReason: 'stop', ...more,
})
const mock = (more: Partial<CacheEntry> = {}): CacheEntry => ({ key: 'plants » @plant-page', app: 'Plants', action: 'A plant\'s page with a care log', name: 'plant-page', parent: { key: 'plants', label: 'Monstera' }, versions: [v(10)], ...more })
const rule = (id: string, seen = true): Rule => ({ id, text: 'x', by: 'user', at: '', seen } as Rule)

describe('History', () => {
  test('every version newest first, each with what made it and when, the one showing marked; a stored fixer\'s says Fixer', () => {
    const e = mock({ versions: [v(10), v(9), v(6, { feedback: 'put the care log under the photo' }), v(4, { feedback: 'calmer', by: 'fixer' }), v(2, { feedback: 'show the light as three sun icons' })] })
    expect(versionRows(e, NOW).map((r) => [r.label, r.when, r.showing])).toEqual([
      ['Edit: show the light as three sun icons', '2 min ago', true],
      ['Fixer: calmer', '4 min ago', false],
      ['Edit: put the care log under the photo', '6 min ago', false],
      ['Another design', '9 min ago', false],
      ['First design', '10 min ago', false],
    ])
  })

  test('after an Undo the newer versions stay in the list above the one showing; new words read so', () => {
    const e = mock({ versions: [v(10), v(5, { prompt: 'a camera with one big button' })], redo: [v(3, { feedback: 'show the tab bar' })] })
    expect(versionRows(e, NOW).map((r) => [r.label, r.showing])).toEqual([
      ['Edit: show the tab bar', false], ['New words: a camera with one big button', true], ['First design', false],
    ])
  })

  test('Undo is live with a version before the one showing, Redo with one after it, which it shows', () => {
    expect([undoLive(mock()), redoAt(mock())]).toEqual([false, null])
    const after = v(1)
    const e = mock({ versions: [v(10), v(5)], redo: [after, v(0)] })
    expect([undoLive(e), redoAt(e)]).toEqual([true, after.createdAt])
  })

  test('Rules lists its changes newest first, when in plain words, and has Undo only while one can be taken back', () => {
    const past = [{ what: 'Home picked the rules', at: new Date(NOW - 90 * 60_000).toISOString() }, { what: 'You changed score-direction', at: new Date(NOW - 30_000).toISOString() }]
    expect(boxRows('rules', past, NOW).map((r) => [r.label, r.when])).toEqual([['You changed score-direction', 'just now'], ['Home picked the rules', '1 h ago']])
    expect([boxUndoLive(past), boxUndoLive([])]).toEqual([true, false])
    expect(ago(undefined, NOW)).toBe('')
  })
})

describe('🎲 Another', () => {
  test('flips to Describe it differently after two designs from the same words; an Edit does not count', () => {
    expect(anotherAsks(mock())).toBe(false)
    expect(anotherAsks(mock({ draws: 1, versions: [v(9), v(5, { feedback: 'x' })] }))).toBe(false)
    expect(anotherAsks(mock({ draws: 2 }))).toBe(true)
    // Its card presses 🎲.
    expect([pressedOf('describe'), pressedOf('edit'), pressedOf(null)]).toEqual(['another', 'edit', null])
    expect(titleOf('describe', 'Monstera')).toBe('Describe it differently')
  })
})

describe('Info', () => {
  test('a mock: exactly Asked for, Drawn as, Link ID, Reached by, Model', () => {
    const e = mock({ versions: [v(1, { idea: 'Photo on top, light in one line' })] })
    expect(mockFields(e, { name: 'Home', label: 'A plant\'s row' }, () => 'Claude Haiku 5.5')).toEqual([
      ['Asked for', 'A plant\'s page with a care log'],
      ['Drawn as', 'Photo on top, light in one line'],
      ['Link ID', '@plant-page'],
      ['Reached by', 'A plant\'s row in Home'],
      ['Model', 'Claude Haiku 5.5 in 2.9 s for $0.0010'],
    ])
  })

  test('a mock being drawn for the first time says what its link says', () => {
    expect(mockFields(mock({ versions: [] }), { name: 'Home', label: 'A plant\'s row' }, () => '')).toEqual([
      ['Asked for', 'A plant\'s page with a care log'], ['Link ID', '@plant-page'], ['Reached by', 'A plant\'s row in Home'],
    ])
  })

  test('a design that cost nothing, as a replayed example, says free, not $0.0000', () => {
    const e = mock({ versions: [v(1, { costUsd: 0, totalMs: 3700 })] })
    expect(Object.fromEntries(mockFields(e, null, () => 'Claude Haiku 5.5')).Model).toBe('Claude Haiku 5.5 in 3.7 s, free')
  })

  test('Home asks for the project\'s sentence and is reached by nothing', () => {
    const home = mock({ key: 'plants', action: null, name: 'home', parent: null })
    const f = Object.fromEntries(mockFields(home, null, (id) => id))
    expect([f['Asked for'], f['Link ID'], f['Reached by']]).toEqual(['Plants', '@home', 'Home: the project opens here'])
  })

  test('a box: its count against its limit, a rule\'s limit, the new, and how many changes Undo can take back', () => {
    const f = Object.fromEntries(boxFields('rules', { rules: [rule('a'), rule('b', false), rule('c')] }, [{ what: 'x' }]))
    expect(f).toEqual({ Rules: '3 of 20', 'Each rule': `at most ${LIMITS.line} characters`, 'New since you looked': '1', Undo: '1 of the last 10 changes can be taken back' })
  })
})

describe('the buttons under a box', () => {
  test('Rules has Add rule, then History and Info', () => {
    expect(boxButtons('rules').map(([, icon, label]) => `${icon} ${label}`)).toEqual(['➕ Add rule', '⏪ History', 'ℹ️ Info'])
  })
})

describe('the box right of Home', () => {
  test('is Rules alone, in the bar and the dropdown too, its header counting against its limit', () => {
    const html = readFileSync(new URL('../packages/web/src/index.html', import.meta.url), 'utf8')
    expect([...html.matchAll(/data-look="(\w+)"/g)].map((m) => m[1])).toEqual(['rules', 'rules'])
    expect([BOX_TITLE, titleOf('history', BOX_TITLE)]).toEqual(['Rules', 'History of Rules'])
    expect(countLabel(1)).toBe(`1 of ${LIMITS.rules}`)
  })
})

describe('scroll corners of a card or a box\'s page', () => {
  test('an edge has more beyond it once it is more than a pixel away', () => {
    const at = (scrollTop: number, clientHeight = 300, scrollHeight = 900) => edgesOf({ scrollTop, clientHeight, scrollHeight })
    expect(at(0)).toEqual({ above: false, below: true })
    expect(at(1)).toEqual({ above: false, below: true })
    expect(at(300)).toEqual({ above: true, below: true })
    expect(at(599.5)).toEqual({ above: true, below: false })
    expect(at(0, 300, 300)).toEqual({ above: false, below: false })
    expect(at(0, 300, 301)).toEqual({ above: false, below: false })
  })
})

describe('old mocks (XWZ036)', () => {
  const home = (more: Partial<CacheEntry> = {}): CacheEntry => ({ key: 'plants', app: 'Plants', action: null, name: 'home', parent: null, versions: [v(20, { drawnFrom: { rules: 1 } })], ...more })
  const at = home().versions[0]!.createdAt
  const child = (name: string, from = 'plants', drawnFrom: Version['drawnFrom'] = { home: at, rules: 1 }): CacheEntry =>
    ({ key: `plants » @${name}`, app: 'Plants', action: name, name, parent: { key: from, label: name }, versions: [v(10, { drawnFrom })] })
  const links = (e: CacheEntry, ...names: string[]) => ({ ...e, versions: [{ ...e.versions[0]!, links: names.map((n) => ({ action: `@${n}`, label: n })) }] })

  test('Rules says how many mocks are old, and its button reads Redraw old mocks', () => {
    expect(oldLine(1)).toBe('1 mock was drawn before Home or Rules last changed.')
    expect(oldLine(6)).toBe('6 mocks were drawn before Home or Rules last changed.')
    expect(REDRAW_BUTTON).toBe('Redraw old mocks')
  })

  test('a press redraws Home alone when it is old, else up to five old mocks, nearest Home first', () => {
    const kids = ['a', 'b', 'c', 'd', 'e', 'f'].map((n) => child(n, 'plants', { home: 'older', rules: 1 }))
    const deep = child('g', 'plants » @a', { home: 'older', rules: 1 })
    const all = [links(home(), 'a', 'b', 'c', 'd', 'e', 'f'), deep, ...kids.map((k) => (k.name === 'a' ? links(k, 'g') : k))]
    expect(redrawNext(all, 1)).toEqual(['a', 'b', 'c', 'd', 'e'].map((n) => `plants » @${n}`))
    expect(redrawNext(all, 2)).toEqual(['plants'])
    expect(redrawNext([home(), child('a')], 1)).toEqual([])
    // Rules changed while Home was redrawn: Home is old again, but the run goes on with the mocks.
    expect(redrawNext(all, 2, true)).toEqual(['a', 'b', 'c', 'd', 'e'].map((n) => `plants » @${n}`))
  })

  test('an old mock\'s Info says so; Home\'s names Rules only; History names a Redraw', () => {
    expect(mockFields(mock(), null, (id) => id, true).at(-1)).toEqual(['Old', 'Drawn before Home or Rules last changed. Redraw old mocks, under Rules, draws it again.'])
    expect(mockFields(home(), null, (id) => id, true).at(-1)![1]).toStartWith('Drawn before Rules last changed.')
    expect(mockFields(mock(), null, (id) => id).map(([k]) => k)).not.toContain('Old')
    expect(versionRows(mock({ versions: [v(10), v(2, { redraw: true })] }), NOW)[0]!.label).toBe('Redrawn to match Home and Rules')
  })
})

describe('The words in an Edit through a reload', () => {
  test('are kept until a version made since has them, showing or undone; an older one with the same words does not count', () => {
    const at = (min: number) => v(min).createdAt
    const sent = { text: 'calmer ', sent: at(5) }
    expect(arrived(mock({ versions: [v(10), v(5, { feedback: 'calmer' })] }), sent)).toBe(false)
    expect(arrived(mock({ versions: [v(10), v(5), v(3, { feedback: 'calmer' })] }), sent)).toBe(true)
    expect(arrived(mock({ versions: [v(10), v(5)], redo: [v(3, { feedback: 'calmer' })] }), sent)).toBe(true)
    expect(arrived(mock({ versions: [v(5), v(3, { prompt: 'calmer' })] }), sent)).toBe(true)
    expect(arrived(mock({ versions: [v(5), v(3, { feedback: 'calmer' })] }), { text: 'calmer' })).toBe(false) // typed, not sent
  })
  test('are read from the storage; anything else there is none', () => {
    expect(draftsOf('[["plants|edit",{"text":"calmer","sent":"x"}],["bad",3]]')).toEqual(new Map([['plants|edit', { text: 'calmer', sent: 'x' }]]))
    for (const bad of [null, '', '{', '3', '{}']) expect(draftsOf(bad).size).toBe(0)
  })
})
