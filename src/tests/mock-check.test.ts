import { expect, test } from 'bun:test'
import { ScreenCache, screenKey, type Version } from '@uxwoz/core'
import { TRIES, WIDE_PX, brokenWhy, drawWhole, dropNewest } from '../scripts/mock-check.ts'

test('a mock is broken by a script error at load, or by a page wider than its device by more than WIDE_PX', () => {
  expect(brokenWhy({ scriptErrors: [], overflowX: 0 })).toBeNull()
  expect(brokenWhy({ scriptErrors: [], overflowX: WIDE_PX })).toBeNull()
  expect(brokenWhy({ scriptErrors: [], overflowX: WIDE_PX + 1 })).toBe(`${WIDE_PX + 1} px wider than its device`)
  expect(brokenWhy({ scriptErrors: [], overflowX: 256 })).toBe('256 px wider than its device')
  expect(brokenWhy({ scriptErrors: ['TypeError: name.addEventListener is not a function\n    at about:srcdoc:9:7'], overflowX: 256 }))
    .toBe('script error: TypeError: name.addEventListener is not a function')
})

test('a broken design is dropped and drawn again; a whole one is kept', async () => {
  const designs = ['wide', 'ok'], dropped: string[] = [], logs: string[] = []
  const d = await drawWhole('plants (small-phone) @schedule', async () => designs.shift()!,
    async (x) => (x === 'wide' ? '154 px wider than its device' : null), (x) => dropped.push(x), (m) => logs.push(m))
  expect(d).toBe('ok')
  expect(dropped).toEqual(['wide'])
  expect(logs).toEqual(['  plants (small-phone) @schedule: broken (154 px wider than its device), try 1 of 3'])
})

test('three broken designs fail the example with the mock\'s name, each dropped', async () => {
  let draws = 0
  const dropped: number[] = []
  const run = drawWhole('podcast (small-phone) @new-episode', async () => ++draws,
    async () => 'script error: TypeError: x', (n) => dropped.push(n), () => {})
  await expect(run).rejects.toThrow('podcast (small-phone) @new-episode broken 3 times: script error: TypeError: x')
  expect(TRIES).toBe(3)
  expect(draws).toBe(3)
  expect(dropped).toEqual([1, 2, 3])
})

test('a dropped design leaves no trace: Another goes, a first design takes its screen with it', () => {
  const ver = (html: string, createdAt: string): Version => ({ html, model: 'claude-haiku-5.5', servedModel: null, createdAt, costUsd: 0, costEstimated: false, firstChunkMs: 1, totalMs: 1, finishReason: 'stop' })
  const cache = new ScreenCache()
  const home = cache.addScreen('Plant app', null, ver('<h1>A</h1>', '2026-12-09T00:00:00Z'))!.key
  cache.addVersion(home, ver('<h1>B</h1>', '2026-12-09T00:00:01Z'))
  dropNewest(cache, home)
  expect(cache.get(home)!.versions.map((v) => v.html)).toEqual(['<h1>A</h1>'])
  expect(cache.get(home)!.draws).toBe(1)
  expect(cache.get(home)!.redo).toBeUndefined()
  // The next Another follows the first design, not the dropped one.
  cache.addVersion(home, ver('<h1>C</h1>', '2026-12-09T00:00:02Z'))
  expect(cache.get(home)!.versions.map((v) => v.html)).toEqual(['<h1>A</h1>', '<h1>C</h1>'])
  const plan = cache.addScreen('Plant app', '@schedule: the week', ver('<h1>S</h1>', '2026-12-09T00:00:03Z'), { key: home, label: 'Schedule' })!.key
  expect(plan).toBe(screenKey('Plant app', '@schedule: the week'))
  dropNewest(cache, plan)
  expect(cache.get(plan)).toBeUndefined()
  expect(cache.get(home)).toBeDefined()
})
