// Android's Back (spec/behavior.md, From the keyboard): what it closes, in which order, and that Esc never goes by it.
import { expect, test } from 'bun:test'
import { Back, type Watcher } from '../packages/web/src/back.ts'

/** A page with layers, the top one first: `press` is Back (false: the browser's own), `esc` the key. */
function page(...names: string[]) {
  const open = new Set<string>(), closed: string[] = [], timers: (() => void)[] = []
  let live: Watcher | null = null, made = 0
  const back = new Back(names.map((n) => ({ open: () => open.has(n), close: () => { closed.push(n); open.delete(n); back.check() } })), () => {
    expect(live).toBeNull() // two at once would share one Back
    made++
    const w: Watcher = { onclose: null, destroy: () => { if (live === w) live = null } }
    return (live = w)
  }, (f) => timers.push(f))
  const ask = () => { const w = live; live = null; w?.onclose?.(); return !!w }
  return {
    closed, press: ask, made: () => made, watched: () => !!live,
    show: (n: string) => { open.add(n); back.check() }, hide: (n: string) => { open.delete(n); back.check() },
    esc: (own = () => {}) => { back.escape(); own(); ask(); for (const f of timers.splice(0)) f() },
  }
}

test('nothing open: Back is the browser\'s', () => {
  const p = page('menu')
  expect(p.press()).toBe(false)
  p.show('menu')
  p.hide('menu') // by ✕
  expect([p.press(), p.closed]).toEqual([false, []])
})

test('Back closes what is open, and the next Back is the browser\'s again', () => {
  const p = page('menu')
  p.show('menu')
  expect([p.press(), p.closed, p.press()]).toEqual([true, ['menu'], false])
  p.show('menu')
  expect(p.press()).toBe(true)
})

test('one at a time, the top one first, whichever opened first', () => {
  const p = page('menu', 'account', 'card')
  p.show('card')
  p.show('menu')
  expect(p.made()).toBe(1)
  expect([p.press(), p.closed]).toEqual([true, ['menu']])
  expect([p.press(), p.closed]).toEqual([true, ['menu', 'card']])
  expect(p.press()).toBe(false)
})

test('one gives way to another (the menu to New project): Back closes the new one', () => {
  const p = page('menu', 'new')
  p.show('menu')
  p.hide('menu')
  p.show('new')
  expect([p.press(), p.closed, p.press()]).toEqual([true, ['new'], false])
})

test('Esc closes only what the page\'s own listeners close, and what stays open still has its Back', () => {
  const p = page('menu', 'card')
  p.show('card')
  p.esc() // Esc in a rule's field: it puts the words back, the card stays
  expect([p.closed, p.watched()]).toEqual([[], true])
  expect([p.press(), p.closed]).toEqual([true, ['card']])
  p.show('menu')
  p.esc(() => p.hide('menu'))
  expect([p.closed, p.watched()]).toEqual([['card'], false])
})
