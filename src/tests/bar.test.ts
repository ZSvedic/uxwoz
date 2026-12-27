// The top bar (spec/behavior.md, Top bar and New project), with no DOM: the dropdown's rows, the size a window is
// offered, when the boxes fit the bar.
import { describe, expect, test } from 'bun:test'
import type { CacheEntry } from '@uxwoz/core'
import { NAME_ROOM, projectLabel, projectName, recentLabels, boxesShow, keyOf, sizeFor, treeRows } from '../packages/web/src/bar.ts'

describe('the dropdown\'s tree', () => {
  // Home → Monstera → Care log (planned); Home → Schedule; Home → Add a plant → Scan a label (planned).
  const parent: Record<string, string | null> = { home: null, monstera: 'home', care: 'monstera', schedule: 'home', add: 'home', scan: 'add' }
  const list = [{ key: 'home' }, { key: 'monstera' }, { key: 'schedule' }, { key: 'add' }, { key: 'care', planned: true }, { key: 'scan', planned: true }]
  const rows = treeRows(list, (k) => parent[k] ?? null, 'monstera')

  test('Home first, a step in a level deeper, each mock under the one it hangs from', () => {
    expect(rows.map((r) => [r.key, r.depth])).toEqual([['home', 0], ['monstera', 1], ['care', 2], ['schedule', 1], ['add', 1], ['scan', 2]])
  })

  test('the current mock is marked, planned mocks are planned', () => {
    expect(rows.filter((r) => r.current).map((r) => r.key)).toEqual(['monstera'])
    expect(rows.filter((r) => r.planned).map((r) => r.key)).toEqual(['care', 'scan'])
    expect(treeRows(list, (k) => parent[k] ?? null, null).some((r) => r.current)).toBe(false)
  })

  test('a mock whose parent is not listed is a tree of its own after Home\'s', () => {
    const r = treeRows([{ key: 'home' }, { key: 'lost' }, { key: 'kid' }], (k) => ({ lost: 'gone', kid: 'lost' } as Record<string, string>)[k] ?? null, null)
    expect(r.map((x) => [x.key, x.depth])).toEqual([['home', 0], ['lost', 0], ['kid', 1]])
  })
})

describe('Design for', () => {
  test('starts at this window\'s size: under 400 a small phone, 400 to 719 a large one, 720 to 1599 a laptop, wider a monitor', () => {
    expect([320, 399, 400, 719, 720, 1599, 1600, 2560].map(sizeFor)).toEqual(['small-phone', 'small-phone', 'large-phone', 'large-phone', 'laptop', 'laptop', 'monitor', 'monitor'])
  })
})

describe('Rules in a wide bar', () => {
  test('with its word while the other buttons, it and the name\'s room fit the bar, else its icon, else not at all', () => {
    expect(boxesShow(1280, 420, 420, 40)).toBe('words')
    expect(boxesShow(420 + 420 + NAME_ROOM, 420, 420, 40)).toBe('words')
    expect(boxesShow(420 + 420 + NAME_ROOM - 1, 420, 420, 40)).toBe('icons')
    expect(boxesShow(420 + 40 + NAME_ROOM - 1, 420, 420, 40)).toBe('none')
  })
})

describe('the keys', () => {
  const k = (key: string, more: object = {}) => ({ key, code: '', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...more })
  test('zoom and step on the canvas, and do nothing inside a text field', () => {
    expect(keyOf(k('=', { metaKey: true }), false)).toBe('in')
    expect(keyOf(k('-', { ctrlKey: true }), false)).toBe('out')
    expect(keyOf(k('0', { metaKey: true }), false)).toBe('1')
    expect(keyOf(k('!', { shiftKey: true, code: 'Digit1' }), false)).toBe('all')
    expect(keyOf(k('[', { metaKey: true }), false)).toBe('back')
    for (const e of [k('=', { metaKey: true }), k('0', { metaKey: true }), k('!', { shiftKey: true, code: 'Digit1' }), k(']', { metaKey: true })]) expect(keyOf(e, true)).toBeNull()
  })
})

test('a project is labelled by the name the model gave Home, else by the sentence typed', () => {
  expect(projectLabel('an app for tracking how many glasses of water I drink each day', 'Water log')).toBe('Water log')
  expect(projectLabel('an app for tracking water', null)).toBe('an app for tracking water')
  expect(projectLabel('an app for tracking water', '  ')).toBe('an app for tracking water')
  expect(projectLabel('An app for tracking water. [small-phone]')).toBe('An app for tracking water.') // never its id
})

test('a project\'s own name goes before Home\'s, whichever version of Home shows', () => {
  const versions = [{ name: 'Water log' }, { name: 'Today' }] as CacheEntry['versions']
  expect(projectName('A water app', { project: 'Sip', versions })).toBe('Sip')
  expect(projectName('A water app', { versions })).toBe('Today')
  expect(projectName('A water app [laptop]', { versions: [] })).toBe('A water app')
  expect(projectName('A water app')).toBe('A water app')
})

const rows = (list: Parameters<typeof recentLabels>[0]) => recentLabels(list).map((l) => l.text + (l.size && ` · ${l.size}`))
test('in Recent, projects with one name show the size too when that tells them apart, else their sentences', () => {
  const pod = 'A podcast editor.', name = 'Podcast editor'
  const mon = { app: pod, name, device: 'monitor' as const }, phone = { app: `${pod} [small-phone]`, name, device: 'small-phone' as const }
  expect(rows([mon, phone, { app: 'A bee app', name: 'Bees', device: 'laptop' }])).toEqual(['Podcast editor · Monitor', 'Podcast editor · Small phone', 'Bees'])
  // Another sentence with the name, at a size one of them has.
  const other = { app: 'Cut my show', name: 'podcast editor', device: 'small-phone' as const }
  expect(rows([mon, phone, other])).toEqual(['Podcast editor · Monitor', pod + ' · Small phone', 'Cut my show'])
  // Never two rows alike.
  expect(rows([mon, phone, other, { ...other, app: 'Edit audio', device: 'monitor' }])).toEqual([pod + ' · Monitor', pod + ' · Small phone', 'Cut my show', 'Edit audio'])
  // One from before sizes has no size to say.
  expect(rows([{ app: 'Old', name }, phone])).toEqual(['Old', 'Podcast editor · Small phone'])
})

test('in Recent, projects with one name and no size show their sentences instead, the others their names', () => {
  const list = [{ app: 'A hotel app', name: 'Home' }, { app: 'A water log', name: 'Water log' }, { app: 'An insurance claim', name: 'home ' }, { app: 'A bee app' }]
  expect(rows(list)).toEqual(['A hotel app', 'Water log', 'An insurance claim', 'A bee app'])
  expect(rows(list.slice(0, 2))).toEqual(['Home', 'Water log'])
})
