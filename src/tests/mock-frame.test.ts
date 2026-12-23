// XWZ064: another page in a mock's frame adds no step to the tab's history. A frame that has a page is never given
// another; a fresh one loads under it and takes its place.
import { afterAll, beforeAll, expect, test } from 'bun:test'
import { framePage } from '@uxwoz/core/frame'
import { showPage } from '../packages/web/src/mock-frame.ts'

/** As much of an iframe as showPage uses, in a list that stands for the page's elements. */
class Frame {
  static page: Frame[] = []
  style: Record<string, string> = {}
  pages: string[] = []
  heard: (() => void)[] = []
  set srcdoc(p: string) { this.pages.push(p) }
  hasAttribute = () => this.pages.length > 0
  cloneNode = () => new Frame()
  addEventListener = (_: string, f: () => void) => this.heard.push(f)
  get nextElementSibling() { return Frame.page[Frame.page.indexOf(this) + 1] ?? null }
  get isConnected() { return Frame.page.includes(this) }
  before(f: Frame) { Frame.page.splice(Frame.page.indexOf(this), 0, f) }
  remove() { Frame.page = Frame.page.filter((x) => x !== this) }
  focused = 0
  focus() { this.focused++ }
  load() { for (const f of this.heard) f() }
}
const g = globalThis as Record<string, unknown>, before = { ...g }
const doc = { activeElement: null as unknown }
beforeAll(() => { Object.assign(g, { HTMLIFrameElement: Frame, document: doc, requestAnimationFrame: (f: () => void) => f() }) })
afterAll(() => { for (const k of ['HTMLIFrameElement', 'document', 'requestAnimationFrame']) if (k in before) g[k] = before[k]; else delete g[k] })

test('each page after the first gets a fresh frame, and the old one shows until it has loaded', () => {
  let loads = 0
  const show = (old: Frame, page: string) => showPage(old as never, page, () => { loads++ }) as unknown as Frame
  const one = new Frame()
  Frame.page = [one]
  expect(show(one, 'streaming')).toBe(one)
  const two = show(one, 'final')
  // Two pages at once (a theme switch right after): the one never seen goes, the one that shows stays on top.
  const three = show(two, 'other theme')
  expect(Frame.page).toEqual([three, one])
  doc.activeElement = one
  three.load()
  expect(Frame.page).toEqual([three])
  expect([one, two, three].map((f) => f.pages)).toEqual([['streaming'], ['final'], ['other theme']])
  expect([three.focused, loads]).toEqual([1, 1])
})

test('a mock\'s script neither adds a step to the tab\'s history nor walks it', () => {
  const line = framePage('', '', true).match(/try \{ history\.pushState[^\n]*/)![0]
  const calls: string[] = []
  const history = Object.fromEntries(['pushState', 'replaceState', 'back', 'forward', 'go'].map((k) => [k, () => { calls.push(k) }])) as unknown as History
  new Function('history', line)(history)
  history.pushState(null, '')
  history.back()
  history.go(-1)
  history.forward()
  expect(calls).toEqual(['replaceState'])
})
