// The focus ring's one switch (spec/behavior.md, From the keyboard), on a made-up page: off by hand, on with a key.
import { afterAll, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { byKeys, initFocus, put } from '../packages/web/src/focus.ts'

const world = globalThis as Record<string, unknown>
const real = Object.fromEntries(['addEventListener', 'document', 'MutationObserver', 'matchMedia'].map((n) => [n, world[n]]))
afterAll(() => { for (const [n, v] of Object.entries(real)) if (v === undefined) delete world[n]; else world[n] = v })

/** The page as focus.ts sees it: `fire` an event, `ring()` whether the ring may show. */
function page(mouse: boolean) {
  const on = new Map<string, ((e: unknown) => void)[]>(), classes = new Set<string>()
  Object.assign(globalThis, {
    addEventListener: (type: string, f: (e: unknown) => void) => on.set(type, [...on.get(type) ?? [], f]),
    document: { getElementById: () => null, activeElement: null, body: null,
      documentElement: { classList: { toggle: (c: string, yes: boolean) => (yes ? classes.add(c) : classes.delete(c)) } } },
    MutationObserver: class { observe() {} },
    matchMedia: () => ({ matches: !mouse }),
  })
  initFocus()
  const fire = (type: string, e: object) => on.get(type)!.forEach((f) => f({ isTrusted: true, type, target: at('button'), ...e }))
  return { fire, ring: () => !classes.has('by-hand') }
}
const at = (tag: string) => ({ closest: () => null, matches: (s: string) => s.split(', ').includes(tag), focus() {} })
let x = 0
const press = (p: ReturnType<typeof page>) => p.fire('pointerdown', { screenX: ++x, screenY: 0 })

test('a press takes the ring away, the next key brings it back', () => {
  const p = page(true)
  expect(p.ring()).toBe(true)
  press(p)
  expect([p.ring(), byKeys()]).toEqual([false, false])
  p.fire('keydown', { key: 'Tab' })
  expect([p.ring(), byKeys()]).toEqual([true, true])
  press(p)
  p.fire('keydown', { key: 'ArrowDown' })
  expect(p.ring()).toBe(true)
})

test('Tab out of a mock, heard only as the key comes up, brings the ring back', () => {
  const p = page(true)
  p.fire('message', { data: { uxwoz: 'touch' } })
  expect(p.ring()).toBe(false)
  p.fire('keyup', { key: 'Tab' })
  expect([p.ring(), byKeys()]).toEqual([true, true])
})

test('typing in a field after a press leaves it off, Tab out of the field turns it on', () => {
  const p = page(true)
  press(p)
  p.fire('keydown', { key: 'a', target: at('input') })
  expect(p.ring()).toBe(false)
  p.fire('keydown', { key: 'Tab', target: at('input') })
  expect(p.ring()).toBe(true)
})

test('a mouse nudged leaves the ring where the keyboard is; what is given the focus next has none', () => {
  const p = page(true)
  p.fire('keydown', { key: 'Tab' })
  p.fire('pointermove', { screenX: ++x, screenY: 0 })
  expect([p.ring(), byKeys()]).toEqual([true, false])
  put(at('button') as unknown as Element)
  expect(p.ring()).toBe(false)
})

test('a press in a mock counts, and a phone starts with no ring', () => {
  const p = page(true)
  p.fire('keydown', { key: 'Tab' })
  p.fire('message', { data: { uxwoz: 'scroll' } })
  expect(p.ring()).toBe(true)
  p.fire('message', { data: { uxwoz: 'touch' } })
  expect([p.ring(), byKeys()]).toEqual([false, false])
  expect(page(false).ring()).toBe(false)
})

test('the look has one rule for it, and every ring is made of the two colours it clears', () => {
  const css = (f: string) => readFileSync(new URL(`../packages/web/src/design/${f}.css`, import.meta.url), 'utf8')
  expect(css('base')).toContain('.by-hand :focus-visible:not(input, textarea) { --focus: transparent; --focus-in: transparent; }')
  for (const f of ['base', 'canvas', 'cards', 'panel']) for (const [rule] of css(f).matchAll(/^[^{}\n]*:focus-visible[^{}]*\{[^}]*\}/gm)) {
    if (/box-shadow/.test(rule) && !rule.includes('li:is(')) expect(rule).toContain('var(--focus-in)')
  }
})
