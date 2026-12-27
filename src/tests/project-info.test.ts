// The menu's Project info page (spec/behavior.md, The menu), with no page: the name's check, the size, the facts.
import { expect, test } from 'bun:test'
import type { CacheEntry, Version } from '@uxwoz/core'
import { cleanName, nameWrong, projectFacts, sizeLine } from '../packages/web/src/project-info.ts'

test('a name is kept with single spaces, and one left empty or over 60 characters says so', () => {
  expect(cleanName('  Cat \n  box ')).toBe('Cat box')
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
  ])).toEqual({ Size: 'Small phone, 360 × 500', Model: 'A, B, C', Mocks: '2 drawn, $0.065 in all', Made: 'Dec 20' })
})

test('the cost: free when nothing was paid, ~ when a part is an estimate or not known, nothing when none is', () => {
  const at = '2025-12-20T12:00:00Z'
  expect(facts([e('app', [v('a', 0, at)])])).toMatchObject({ Mocks: '1 drawn, free', Made: 'Dec 20, 2025' })
  expect(facts([e('app', [v('a', 0.01, at, { costEstimated: true })])]).Mocks).toBe('1 drawn, ~$0.010 in all')
  expect(facts([e('app', [v('a', 0.01, at), v('a', null, at)])]).Mocks).toBe('1 drawn, ~$0.010 in all')
  expect(facts([e('app', [v('a', null, at)])]).Mocks).toBe('1 drawn')
})
