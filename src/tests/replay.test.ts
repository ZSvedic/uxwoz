// A starter's mockup replays its recording wherever drawing.ts would call a model (spec/public.md,
// Recordings): the plants recording at the small phone, a fetch that throws when called, a clock that does not wait.
import { describe, expect, test } from 'bun:test'
import { DEFAULT_MODEL, HOME_NAME, ScreenCache, STARTERS, readReply, recordedHtml, recordedReply, recordingFor, type CacheEntry, type Device, type Recording } from '@uxwoz/core'
import { drawing, type ScreenEvent } from '../packages/web/src/drawing.ts'

const APP = STARTERS.find((s) => s.id === 'plants')!.prompt
const rec = recordingFor(APP, 'small-phone') as Recording
const design = (name: string, n: number) => recordedHtml(rec.screens[name]!.designs[n]!)
const linked = Object.keys(rec.screens).filter((n) => n !== HOME_NAME)

function desk() {
  const cache = new ScreenCache(), calls: string[] = []
  const fetch = (async (url: string) => { calls.push(String(url)); throw new Error('no network in this test') }) as any
  const d = drawing(cache, { fetch, env: { OPENROUTER_API_KEY: 'k' }, sleep: async () => {} }, () => {})
  return { cache, calls, ...d }
}
type Desk = ReturnType<typeof desk>

async function all(events: AsyncIterable<ScreenEvent>) {
  const out: ScreenEvent[] = []
  for await (const ev of events) out.push(ev)
  return out
}
const signal = () => new AbortController().signal
const versions = (evs: ScreenEvent[]) => evs.filter((e) => e.type === 'version').map((e) => (e as { version: { html: string; costUsd: number | null } }).version)

/** Draw a screen as /api/screen does (Home at `device`), clicked from `from`. */
async function draw(d: Desk, action: string | null, from?: CacheEntry, device: Device = 'small-phone') {
  const evs = await all(d.screenEvents(APP, action, DEFAULT_MODEL, device, from ? { from: from.key, label: action! } : null, signal()))
  return { evs, entry: d.cache.find(APP, action)! }
}
/** Another on a screen, as /api/revise with neither change nor prompt does. */
const another = async (d: Desk, key: string) => versions(await all(d.reviseEvents(d.cache.get(key)!, null, DEFAULT_MODEL, signal())))
describe('a starter replays its recording', () => {
  test('Home\'s first design is design 0 and Another design 1, free, with no call; design 0\'s rules go to Rules', async () => {
    for (const n of [0, 1]) {
      const d = desk()
      expect(d.replayed('/api/screen', { app: APP, device: 'small-phone' })).toBe(true)
      const { evs, entry } = await draw(d, null)
      expect(evs.filter((e) => e.type === 'chunk').length).toBeGreaterThan(2)
      expect(versions(evs).map((v) => [v.html, v.costUsd])).toEqual([[design(HOME_NAME, 0), 0]])
      // The reply's rule tags went to Rules and left the stored design.
      const picked = readReply(recordedReply(rec.screens[HOME_NAME]!.designs[0]!)).rules.map((r) => r.id)
      expect(design(HOME_NAME, 0)).not.toContain('name="rule"')
      expect(picked.length).toBeGreaterThan(0)
      expect(d.cache.boxesOf(APP).rules.map((r) => r.id)).toEqual(picked)
      if (n) {
        expect(d.replayed('/api/revise', { key: entry.key })).toBe(true)
        // A Redraw is a live Edit, never the recorded Another: it goes through the gate and the budget.
        expect(d.replayed('/api/revise', { key: entry.key, redraw: true })).toBe(false)
        expect((await another(d, entry.key)).map((v) => [v.html, v.costUsd])).toEqual([[design(HOME_NAME, 1), 0]])
        // Another picks no rules: Rules is Home's first reply's.
        expect(d.cache.boxesOf(APP).rules.map((r) => r.id)).toEqual(picked)
      }
      expect(d.calls).toEqual([])
    }
  })

  test('a linked screen replays its two designs; a third design, Draw again and an Edit are live', async () => {
    const d = desk()
    const home = (await draw(d, null)).entry
    const name = linked[0]!, action = rec.screens[name]!.action!
    expect(d.replayed('/api/screen', { app: APP, action })).toBe(true)
    const { evs, entry } = await draw(d, action, home)
    expect(versions(evs).map((v) => v.html)).toEqual([design(name, 0)])
    expect((await another(d, entry.key)).map((v) => v.html)).toEqual([design(name, 1)])
    expect(d.calls).toEqual([])
    // A third design is live (here: the fetch throws), and so are Draw again and an Edit.
    expect(d.replayed('/api/revise', { key: entry.key })).toBe(false)
    expect(d.replayed('/api/revise', { key: entry.key, prompt: 'a plant page with a big photo' })).toBe(false)
    expect(d.replayed('/api/revise', { key: entry.key, change: 'Bigger title' })).toBe(false)
    expect((await all(d.reviseEvents(d.cache.get(entry.key)!, null, DEFAULT_MODEL, signal()))).at(-1)!.type).toBe('error')
    expect(d.calls.length).toBe(1)
  })

  test('an Edit and a screen with no recording stay live; after a live call a recorded screen still replays', async () => {
    const d = desk()
    const home = (await draw(d, null)).entry
    expect(d.replayed('/api/revise', { key: home.key, change: 'Bigger title' })).toBe(false)
    const edit = await all(d.reviseEvents(home, { change: 'Bigger title' }, DEFAULT_MODEL, signal()))
    expect(edit.at(-1)!.type).toBe('error')
    expect(d.calls.length).toBe(1)
    expect(d.replayed('/api/screen', { app: APP, action: '@nowhere: a page nobody recorded' })).toBe(false)
    await all(d.screenEvents(APP, '@nowhere: a page nobody recorded', DEFAULT_MODEL, 'small-phone', null, signal()))
    expect(d.calls.length).toBe(2)
    const name = linked[0]!, action = rec.screens[name]!.action!
    expect(d.replayed('/api/screen', { app: APP, action })).toBe(true)
    const { evs } = await draw(d, action, home)
    expect(versions(evs).map((v) => [v.html, v.costUsd])).toEqual([[design(name, 0), 0]])
    expect(d.calls.length).toBe(2)
  })

  test('`replayed` is false at a size with no recording, for another mockup, an unknown key or path', async () => {
    const d = desk()
    expect(d.replayed('/api/screen', { app: APP, device: 'desktop' })).toBe(false)
    expect(d.replayed('/api/screen', { app: 'A habit tracker' })).toBe(false)
    expect(d.replayed('/api/revise', { key: 'nope' })).toBe(false)
    const home = (await draw(d, null)).entry
    expect(d.replayed('/api/settle', { key: home.key })).toBe(false)
    expect(d.replayed('/api/undo', { key: home.key })).toBe(false)
    // A laptop mockup of the same starter draws live.
    const laptop = desk()
    await draw(laptop, null, undefined, 'desktop')
    expect(laptop.calls.length).toBe(1)
  })
})
