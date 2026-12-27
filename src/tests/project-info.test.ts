// The menu's Project info page (spec/behavior.md, The menu), with no page: the name's check, the size, the facts; and the
// words of its Share page.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import type { CacheEntry, Version } from '@uxwoz/core'
import { ROLES, nameWrong, projectFacts, sizeLine } from '../packages/web/src/project-info.ts'

test('a name left empty or over 60 characters says so', () => {
  expect(nameWrong('  ')).toBe('Type a name first.')
  expect([nameWrong('x'.repeat(60)), nameWrong(` ${'x'.repeat(60)}  `)]).toEqual(['', ''])
  expect(nameWrong('x'.repeat(61))).toBe('That is over 60 characters: make it shorter.')
})

test('the size by its name and pixels; a project from before sizes has a width', () => {
  expect(sizeLine('small-phone')).toBe('Small phone, 360 × 500')
  expect(sizeLine()).toBe('800 px wide')
})

const v = (model: string, costUsd: number | null, createdAt: string, more: Partial<Version> = {}) => ({ model, costUsd, createdAt, costEstimated: false, device: 'small-phone', ...more }) as Version
const e = (key: string, versions: Version[], redo?: Version[]) => ({ key, versions, ...(redo && { redo }) }) as CacheEntry
const facts = (list: CacheEntry[]) => Object.fromEntries(projectFacts(list, 'app', (id) => id.toUpperCase(), new Date('2026-12-27T12:00:00Z')))

test('the facts: Home\'s model first and each once, every version\'s cost, undone ones too, mocks not drawn left out', () => {
  expect(facts([
    e('app » @log', [v('b', 0.02, '2026-12-21T12:00:00Z')], [v('c', 0.03, '2026-12-22T12:00:00Z')]),
    e('app', [v('a', 0.01, '2026-12-20T12:00:00Z'), v('b', 0.005, '2026-12-23T12:00:00Z')]),
    e('app » @plan', []),
  ])).toEqual({ Size: 'Small phone, 360 × 500', Model: 'A, B, C', Mocks: '2 drawn, $0.065 in all', Created: 'Dec 20' })
})

test('the cost: free when nothing was paid, ~ when a part is an estimate or not known, nothing when none is', () => {
  const at = '2025-12-20T12:00:00Z'
  expect(facts([e('app', [v('a', 0, at)])])).toMatchObject({ Mocks: '1 drawn, free', Created: 'Dec 20, 2025' })
  expect(facts([e('app', [v('a', 0.01, at, { costEstimated: true })])]).Mocks).toBe('1 drawn, ~$0.010 in all')
  expect(facts([e('app', [v('a', 0.01, at), v('a', null, at)])]).Mocks).toBe('1 drawn, ~$0.010 in all')
  expect(facts([e('app', [v('a', null, at)])]).Mocks).toBe('1 drawn')
})

test('each role says what people with its link can do, in a whole sentence (XWZ095)', () => {
  expect(Object.values(ROLES).map(([name]) => name)).toEqual(['View', 'View and comment', 'Edit'])
  for (const [, can] of Object.values(ROLES)) expect(can).toMatch(/^They .*\.$/)
})

test('every hint of the menu\'s pages starts with a capital and ends with a full stop (XWZ095)', () => {
  const code = readFileSync(new URL('../packages/web/src/sharing.ts', import.meta.url), 'utf8')
  const said = [...code.matchAll(/\bhint\(([^\n)]*)/g)].flatMap((m) => [...m[1]!.matchAll(/'([^']+)'/g)].map((w) => w[1]!)).filter((w) => w.includes(' '))
  expect(said.length).toBeGreaterThan(5)
  expect(said.filter((w) => !/^[A-Z].*\.$/.test(w))).toEqual([])
})
