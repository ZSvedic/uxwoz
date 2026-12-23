// The red pill and the hint (spec/behavior.md, Canvas): a failure in plain words, and a pill that covers no button.
import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { Said, couldNot, pillBottom, whyNot } from '../packages/web/src/plain.ts'

test('a failure says what could not be done and why: words meant for people as they are, never an error\'s own text', () => {
  expect(couldNot('open the project', new TypeError('Failed to fetch'))).toBe('Could not open the project: no answer from the server, try again')
  expect(couldNot('undo')).toBe('Could not undo: no answer from the server, try again')
  expect(couldNot('draw this mock', new Said('the model is busy, try again in a minute.'))).toBe('Could not draw this mock: the model is busy, try again in a minute.')
})

test('a request not done says the server\'s own words, else ours: no status, nothing the browser says', () => {
  expect([whyNot(null, null), whyNot({}, null), whyNot({}, { error: 'one at a time' })]).toEqual(['no answer from the server, try again', 'the server had a problem, try again', 'one at a time'])
})

test('no page shows an error\'s own text or a status: the app, the player, the account card, the admin\'s', () => {
  const dir = new URL('../packages/web/src/', import.meta.url)
  const pages = readdirSync(dir).filter((f) => f.endsWith('.ts') && /document\.|\$\('/.test(readFileSync(new URL(f, dir), 'utf8')))
  expect(pages).toEqual(expect.arrayContaining(['account-ui.ts', 'admin-page.ts', 'app.ts', 'comments.ts', 'player.ts']))
  for (const f of pages) {
    const lines = readFileSync(new URL(f, dir), 'utf8').split('\n').filter((l) => !/throw new Error\(/.test(l)) // `failed` says those in our words
    expect([f, lines.filter((l) => /(showError|note|toast)\(.*(String\(e|\.message)|(textContent|error) = .*\.message|`(HTTP|Error) \$\{/.test(l))]).toEqual([f, []])
  }
})

test('a pill stands under the buttons, closer to the edge when tight, above them when there is no room; none in its way, at its place', () => {
  const acts = [{ top: 672, bottom: 717 }]
  expect(pillBottom(32, 780, acts)).toBe(14)
  expect(pillBottom(50, 780, acts)).toBe(13)
  expect(pillBottom(69, 780, acts)).toBe(116) // its bottom at 664
  expect(pillBottom(69, 780, [])).toBe(14)
})
