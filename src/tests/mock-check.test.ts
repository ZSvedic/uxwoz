import { expect, test } from 'bun:test'
import { ScreenCache, screenKey, type Version } from '@uxwoz/core'
import { HANGS, TRIES, Timeout, WIDE_PX, brokenWhy, drawWhole, dropNewest, measureTwice, type Measured } from '../scripts/mock-check.ts'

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

test('a mock whose retry times out too hangs at load: it is broken, and drawWhole draws it again', async () => {
  const whole: Measured = { scriptErrors: [], overflowX: 0, pageHeight: 800, cutOffText: 0, hasText: true, font: true }
  let restarts = 0
  const restart = async () => { restarts++ }
  const timesOut = async (): Promise<Measured> => { throw new Timeout('Runtime.evaluate: no answer in 20 s') }
  expect(await measureTwice(timesOut, restart)).toBe(HANGS)
  expect(restarts).toBe(1)
  expect(brokenWhy(HANGS)).toBe('hangs at load')
  // A first try that times out and a retry that answers: the retry's measure.
  let n = 0
  expect(await measureTwice(async () => { if (n++ === 0) throw new Timeout('x'); return whole }, restart)).toBe(whole)
  // Another error on the retry is not a hang: it escapes.
  await expect(measureTwice(async () => { throw new Error('Chrome is gone') }, restart)).rejects.toThrow('Chrome is gone')
  // The hanging design is dropped and drawn again; the second is whole.
  const designs = ['hangs', 'whole'], dropped: string[] = []
  const got = await drawWhole('Home', async () => designs.shift()!, async (d) => brokenWhy(d === 'hangs' ? HANGS : whole), (d) => dropped.push(d), () => {})
  expect(got).toBe('whole')
  expect(dropped).toEqual(['hangs'])
})
