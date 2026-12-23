// The red pill and the hint (spec/behavior.md, Canvas): a failure in plain words, and a pill that covers no button.
import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { Said, couldNot, pillBottom } from '../packages/web/src/plain.ts'

test('a failure says what could not be done and why: words meant for people as they are, never an error\'s own text', () => {
  expect(couldNot('open the project', new TypeError('Failed to fetch'))).toBe('Could not open the project: no answer from the server, try again')
  expect(couldNot('undo')).toBe('Could not undo: no answer from the server, try again')
  expect(couldNot('draw this mock', new Said('the model is busy, try again in a minute.'))).toBe('Could not draw this mock: the model is busy, try again in a minute.')
})

test('no part of the app\'s page puts an error\'s own text in the red pill', () => {
  const dir = new URL('../packages/web/src/', import.meta.url)
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
    expect([f, readFileSync(new URL(f, dir), 'utf8').match(/showError\((String\(|.*\b(e|err)\.message).*/)?.[0] ?? null]).toEqual([f, null])
  }
})

test('a pill stands under the buttons, closer to the edge when tight, above them when there is no room; none in its way, at its place', () => {
  const acts = [{ top: 672, bottom: 717 }]
  expect(pillBottom(32, 780, acts)).toBe(14)
  expect(pillBottom(50, 780, acts)).toBe(13)
  expect(pillBottom(69, 780, acts)).toBe(116) // its bottom at 664
  expect(pillBottom(69, 780, [])).toBe(14)
})
