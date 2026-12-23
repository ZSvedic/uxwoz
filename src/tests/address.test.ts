// The address in the browser (spec/behavior.md, Navigation: The address), with no DOM.
import { describe, expect, test } from 'bun:test'
import type { CacheEntry } from '@uxwoz/core'
import { addStep, addressOf, addressStep, cameFrom, entryAt, landing, readAddress, restoreTrail, stepTo, stepOf, undrawnStep } from '../packages/web/src/address.ts'
import { DEFAULT_MODEL } from '@uxwoz/core'

const v = { html: '', model: DEFAULT_MODEL, servedModel: null, createdAt: '', costUsd: 0, costEstimated: false, firstChunkMs: null, totalMs: 0, finishReason: 'stop' } as const
const entry = (key: string, sid: string, extra: Partial<CacheEntry> = {}): CacheEntry => ({ key, app: 'Sleep', action: null, parent: null, versions: [{ ...v }], sid, ...extra })
const map = (...es: CacheEntry[]) => new Map(es.map((e) => [e.key, e]))
const home = entry('sleep', 'h1', { mid: 'k3f9x2', name: 'home' }), nights = entry('sleep » @nights', 'a7', { name: 'nights' })

describe('the address', () => {
  test('names a project and a mock by their IDs, a box by its name, a tour mock by its name; any other path is `/`', () => {
    expect(readAddress('/m/k3f9x2/a7')).toEqual({ mid: 'k3f9x2', at: 'a7', box: null })
    expect(readAddress('/m/k3f9x2')).toEqual({ mid: 'k3f9x2', at: null, box: null })
    expect(readAddress('/m/k3f9x2/')).toEqual({ mid: 'k3f9x2', at: null, box: null })
    expect(readAddress('/m/k3f9x2/box-rules')).toEqual({ mid: 'k3f9x2', at: null, box: 'rules' })
    expect(readAddress('/tour')).toEqual({ mid: null, at: null, box: null })
    expect(readAddress('/tour/meet-woz')).toEqual({ mid: null, at: 'meet-woz', box: null })
    expect(readAddress('/tour/box-rules')).toEqual({ mid: null, at: null, box: 'rules' })
    for (const p of ['/', '/s/abcd', '/m/', '/m/K3F/a7', '/m/k3f9x2/a7/x', '/m/a%20b', '/m/k3f9x2/box-nope', '/tours']) expect(readAddress(p)).toBeNull()
  })

  test('is written from the IDs, never the sentence; a box by its name; none while Home is not stored', () => {
    const es = map(home, nights)
    expect(addressOf('Sleep', es, nights.key)).toBe('/m/k3f9x2/a7')
    expect(addressOf('Sleep', es, null)).toBe('/m/k3f9x2')
    expect(addressOf('Sleep', es, nights.key, 'rules')).toBe('/m/k3f9x2/box-rules')
    expect(addressOf(null, es, null)).toBe('/')
    expect(addressOf('Sleep', new Map(), null)).toBeNull()
    // A new mock while its first design is drawn: the address stays as it is.
    expect(addressOf('Sleep', map(home, entry('sleep » @stats', 'q2', { versions: [] })), 'sleep » @stats')).toBeNull()
  })

  test('the tour\'s is /tour/<mock> by name, and a box\'s /tour/box-…', () => {
    const es = map(home, nights)
    expect(addressOf('Sleep', es, nights.key, null, true)).toBe('/tour/nights')
    expect(addressOf('Sleep', es, home.key, null, true)).toBe('/tour/home')
    expect(addressOf('Sleep', es, null, 'rules', true)).toBe('/tour/box-rules')
    expect(entryAt('Sleep', es, 'nights', true)).toBe(nights)
    expect(entryAt('Sleep', es, 'a7', true)).toBeUndefined()
  })

  test('lands on the mock its ID names, Home when it names none; one deleted since lands on Home, with a word why', () => {
    expect(entryAt('Sleep', map(home, nights), 'zz')).toBeUndefined()
    expect(landing('Sleep', map(home, nights), 'a7')).toEqual({ entry: nights, why: null })
    expect(landing('Sleep', map(home, nights), null)).toEqual({ entry: home, why: null })
    expect(landing('Sleep', map(home), 'a7')).toEqual({ entry: home, why: 'That mock is not here.' })
    expect(landing('Sleep', new Map(), 'a7')).toBeNull()
  })

  test('changes as a new step whenever what shows changes, in place for a reload or Back, not at all when it merely redraws', () => {
    // A, B, Rules, then B again from the dropdown: a step of its own.
    const steps = ['/m/k3f9x2/aa']
    for (const want of ['/m/k3f9x2/bb', '/m/k3f9x2/box-rules', '/m/k3f9x2/bb', '/m/k3f9x2/bb']) if (addressStep(steps.at(-1)!, want, false) === 'push') steps.push(want)
    expect(steps).toEqual(['/m/k3f9x2/aa', '/m/k3f9x2/bb', '/m/k3f9x2/box-rules', '/m/k3f9x2/bb'])
    expect(addressStep('/m/k3f9x2/h1', '/m/k3f9x2/a7', false)).toBe('push')
    expect(addressStep('/m/k3f9x2/h1', '/m/k3f9x2/a7', true)).toBe('replace')
    expect(addressStep('/m/k3f9x2/a7', '/m/k3f9x2/a7', false)).toBeNull()
    expect(addressStep('/', null, false)).toBeNull()
  })
})

describe('← and →', () => {
  test('a reload keeps the steps when it shows the mock they were on, so ← is not grey', () => {
    const saved = JSON.stringify({ steps: ['home', 'stats'], at: 1 })
    expect(restoreTrail(saved, 'stats')).toEqual({ steps: ['home', 'stats'], at: 1 })
    expect(restoreTrail(saved, 'home')).toEqual({ steps: ['home'], at: 0 })
    expect(restoreTrail(null, 'home')).toEqual({ steps: ['home'], at: 0 })
    expect(restoreTrail('not json', null)).toEqual({ steps: [], at: -1 })
    expect(restoreTrail(JSON.stringify({ steps: [1], at: 0 }), 'home')).toEqual({ steps: ['home'], at: 0 })
    // Opened from the menu (P, then Q, then P again): the steps start over, so ← cannot lead into Q's history.
    expect(restoreTrail(saved, 'stats', false)).toEqual({ steps: ['stats'], at: 0 })
  })

  test('XWZ065: a reload or another project while a new mock is drawn keeps the steps, at the mock clicked in', () => {
    const saved = JSON.stringify({ steps: ['home', 'stats', 'new'], at: 2 }), there = (s: string) => s !== 'new'
    expect(restoreTrail(saved, 'stats', true, there)).toEqual({ steps: ['home', 'stats', 'new'], at: 1 })
    // Stored after all: its own step.
    expect(restoreTrail(saved, 'new')).toEqual({ steps: ['home', 'stats', 'new'], at: 2 })
    expect(restoreTrail(saved, 'home', true, there)).toEqual({ steps: ['home'], at: 0 })
  })

  test('are the browser\'s steps: one per mock or box reached, the ones after cut by a new one, a deleted mock skipped', () => {
    let t = { steps: [] as string[], at: -1 }
    for (const s of ['home', 'a', 'box:rules', 'b', 'b']) t = addStep(t, s)
    expect(t).toEqual({ steps: ['home', 'a', 'box:rules', 'b'], at: 3 })
    const all = () => true
    // ← from b: Rules, one entry of the history back.
    expect(stepTo(t, -1, 'b', all)).toBe(2)
    // Rules gone: a, two entries back (history.go(-2)), the same as Back twice.
    expect(stepTo(t, -1, 'b', (s) => s !== 'box:rules')! - t.at).toBe(-2)
    expect(stepTo(t, 1, 'b', all)).toBeNull()
    // Back at a, then a new mock: what came after a goes.
    t = addStep({ ...t, at: 1 }, 'c')
    expect(t).toEqual({ steps: ['home', 'a', 'c'], at: 2 })
  })
  test('XWZ065: a mock whose draw failed is no step: the one before it is there in its place', () => {
    const t = undrawnStep({ steps: ['home', 'new', 'new', 'stats'], at: 3 }, 'new')
    expect(t).toEqual({ steps: ['home', 'home', 'home', 'stats'], at: 3 })
    // ← from Stats is Home, on the nearest of its entries.
    expect(stepTo(t, -1, 'stats', () => true)).toBe(2)
  })

  test('XWZ083: a mock\'s own Back retraces the clicks that led to it, never bounces, and else leaves it to the tree', () => {
    const all = () => true
    let t = { steps: ['home'], at: 0 } as Parameters<typeof cameFrom>[0]
    for (const s of ['orders', 'mia']) t = addStep(t, s, true)
    expect(cameFrom(t, all)).toBe(1)
    expect(cameFrom({ ...t, at: 1 }, all)).toBe(0)
    expect(cameFrom({ ...t, at: 0 }, all)).toBeNull()
    // Orders deleted since: Home. A step reached by the tree, a box or an address came from no click.
    expect(cameFrom(t, (s) => s !== 'orders')).toBe(0)
    expect(cameFrom(addStep(t, 'stats'), all)).toBeNull()
    expect(cameFrom(addStep(addStep(t, 'box:rules'), 'mia'), all)).toBeNull()
    // Back, then another way on: the steps ahead go, with what led to them.
    expect(addStep({ ...t, at: 1 }, 'stats')).toEqual({ steps: ['home', 'orders', 'stats'], at: 2, links: [1] })
    // A reload keeps it.
    expect(restoreTrail(JSON.stringify(t), 'mia')).toEqual(t)
    const long = Array.from({ length: 250 }, (_, i) => `m${i}`).reduce((a, s) => addStep(a, s, true), { steps: [], at: -1 } as typeof t)
    const kept = restoreTrail(JSON.stringify(long), 'm249')
    expect([kept.steps.length, kept.at, cameFrom(kept, all), cameFrom({ ...kept, at: 0 }, all)]).toEqual([200, 199, 198, null])
  })

  test('Back and Forward know which of two steps on the same mock they are on', () => {
    const t = { steps: ['home', 'a', 'home', 'b'], at: 1 }
    expect(stepOf(t, 'home', [null, 0])).toBe(0)
    expect(stepOf(t, 'home', [2, 0])).toBe(2)
    // An entry from before, or one of another project's steps.
    expect(stepOf(t, 'home', [null, undefined])).toBe(2)
    expect(stepOf(t, 'home', [null, 3])).toBe(2)
    expect(stepOf(t, 'c', [null, 1])).toBe(-1)
  })
})
