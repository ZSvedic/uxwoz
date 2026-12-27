// The owner's Comments tab, worked out: which comments a screen shows and in what order, the count, the line for a
// dead control, a comment whose part is gone, and nothing through an edit link.
import { expect, test } from 'bun:test'
import type { Feedback } from '@uxwoz/core'
import { aboutOf, byLine, commentRows, openCount } from '../packages/web/src/pins.ts'

const f = (id: string, at: string, more: Partial<Feedback> = {}): Feedback =>
  ({ id, at, visitor: 'v', name: 'Ana', screen: 'home', title: 'Home', kind: 'comment', text: id, ...more })

const list = [
  f('late', '2026-11-03', { about: 'Record', tag: 'button' }),
  f('fixed', '2026-11-01', { resolved: '2026-11-04' }),
  f('first', '2026-11-02'),
  f('thumb', '2026-11-01', { kind: 'thumb', up: true }),
  f('other', '2026-11-01', { screen: 'nights' }),
]

test('a screen shows its open comments, then the resolved ones, each numbered by time among all; no thumbs, no other screens', () => {
  expect(commentRows(list, 'home', null).map((r) => [r.f.id, r.n, r.open])).toEqual([['first', 2, true], ['late', 3, true], ['fixed', 1, false]])
})

test('under a comment: who said it and about what, the whole screen, or a control not designed yet; an old answer says who', () => {
  expect(byLine(f('a', '1', { about: 'Finding Your Voice' }))).toBe('Ana, about Finding Your Voice')
  expect(byLine(f('b', '1'))).toBe('Ana, about the whole screen')
  expect(byLine(f('c', '1', { label: 'Pair watch', about: 'Pair watch' }))).toBe('Ana, about Pair watch, not designed yet')
  expect(byLine(f('d', '1', { kind: 'dead', label: 'Export' }))).toBe('Ana, about Export, not designed yet')
  expect(byLine(f('e', '1', { kind: 'done' }))).toBe('Ana')
  // A field with no words was once called by its tag.
  expect(['textarea', 'input', 'Input your name'].map((about) => aboutOf({ about }))).toEqual(['Text field', 'Text field', 'Input your name'])
})

test('a comment whose part the frame did not find is about an earlier version; one on the whole screen never is', () => {
  const row = (located: Set<string> | null) => commentRows(list, 'home', located).find((r) => r.f.id === 'late')!
  expect([row(null).earlier, row(new Set(['late'])).earlier, row(new Set()).earlier]).toEqual([false, false, true])
  expect(commentRows(list, 'home', new Set()).find((r) => r.f.id === 'first')!.earlier).toBe(false)
})

test('XWZ096: a comment its reviewer deleted is not listed or counted, and the others keep their numbers', () => {
  const left = list.map((x) => (x.id === 'first' ? { ...x, kind: 'gone' as const, text: undefined } : x))
  expect(commentRows(left, 'home', null).map((r) => [r.f.id, r.n])).toEqual([['late', 3], ['fixed', 1]])
  expect(openCount(left, 'home')).toBe(1)
})

test('an edit link shows no comments and no count', () => {
  expect(commentRows(list, 'home', new Set(['late']), true)).toEqual([])
  expect(openCount(list, 'home', true)).toBe(0)
})

test('Info counts a mock\'s open comments; a reopened one counts again and keeps its number', () => {
  expect([openCount(list, 'home'), openCount(list, 'nights'), openCount(list, 'settings')]).toEqual([2, 1, 0])
  const reopened = list.map((x) => (x.id === 'fixed' ? { ...x, resolved: undefined } : x))
  expect(openCount(reopened, 'home')).toBe(3)
  expect(commentRows(reopened, 'home', null).map((r) => [r.f.id, r.n])).toEqual([['fixed', 1], ['first', 2], ['late', 3]])
})
