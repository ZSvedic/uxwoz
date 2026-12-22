// New project's two panels (spec/behavior.md, New project), with no page: which one opens, the closed examples' line,
// what a failed first draw puts back, where the list is cut; and the page's headings, which a screen reader reads.
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { STARTERS } from '@uxwoz/core'
import { afterFail, cutHeight, examplesLine, keepPanel, lastPanel } from '../packages/web/src/new-project.ts'

const browser = () => {
  const kept = new Map<string, string>()
  return { get: (k: string) => kept.get(k) ?? null, set: (k: string, v: string) => { kept.set(k, v) } }
}

describe('the panel New project opens on', () => {
  test('the examples the first time, then the one opened last in this browser', () => {
    const s = browser()
    expect(lastPanel(s)).toBe('examples')
    keepPanel(s, 'own')
    expect(lastPanel(s)).toBe('own')
    keepPanel(s, 'examples')
    expect(lastPanel(s)).toBe('examples')
  })

  test('projects made or samples opened do not matter', () => {
    const s = browser()
    s.set('uxwoz:app', STARTERS[0]!.prompt)
    expect(lastPanel(s)).toBe('examples')
  })
})

test('the closed examples say what is in them', () => {
  expect(examplesLine(STARTERS.map((s) => s.label))).toBe('Plant care, Recipe box and 5 more')
})

describe('after a failed first draw', () => {
  test('Describe your own has the sentence', () => {
    expect(afterFail('A cat app', '', false)).toEqual({ panel: 'own', text: 'A cat app' })
    expect(afterFail('A cat app', 'A cat app\n', false)).toEqual({ panel: 'own', text: 'A cat app' })
    expect(afterFail('Plants', '', true)).toEqual({ panel: 'own', text: 'Plants' })
  })

  test('words typed meanwhile are never lost', () => {
    expect(afterFail('A cat app', 'A dog app', false)).toEqual({ panel: 'own', text: 'A cat app\nA dog app' })
    expect(afterFail('Plants', 'A dog app', true)).toEqual({ panel: 'examples', text: 'A dog app' })
  })
})

describe('the list of examples', () => {
  const bottoms = [100, 200, 300]
  test('is cut through a row, never between two', () => {
    expect(cutHeight(150, bottoms)).toBe(150)
    for (const room of [181, 200, 210, 225]) expect(cutHeight(room, bottoms)).toBe(180)
    expect(cutHeight(290, bottoms)).toBe(280)
  })
  test('is whole where all of it fits', () => {
    expect(cutHeight(300, bottoms)).toBe(300)
    expect(cutHeight(900, bottoms)).toBe(900)
  })
})

test('each panel is a heading\'s button that says if it is open and names what it opens; one is open', () => {
  const html = readFileSync(new URL('../packages/web/src/index.html', import.meta.url), 'utf8')
  const heads = [...html.matchAll(/<h3><button type="button" id="(\w+)" class="fold-head" aria-expanded="(\w+)" aria-disabled="(\w+)" aria-controls="(\w+)"/g)].map((m) => m.slice(1))
  expect(heads).toEqual([['examplesHead', 'true', 'true', 'examplesBody'], ['ownHead', 'false', 'false', 'ownBody']])
  for (const [head, , , body] of heads) expect(html).toMatch(new RegExp(`id="${body}" class="fold-body" role="region" aria-labelledby="${head}"`))
})
