import { describe, expect, test, spyOn } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fromClick } from '../packages/web/src/canvas.ts'
import { AI_LINE, FRAME_SANDBOX, NAV_CSS, SCREEN_CSS, SEED_RULES, SYSTEM_PROMPT, dirOf, extractFragment, finishedParts, framePage, growInto, hasVisibleText, inert, scrollsFirst, swipeStep, type Swipe } from '@uxwoz/core'

describe('the wheel over a screen', () => {
  const rail = { overflowX: 'auto', overflowY: 'hidden', scrollLeft: 0, scrollTop: 0, scrollWidth: 900, scrollHeight: 200, clientWidth: 340, clientHeight: 200 }
  const plain = { overflowX: 'visible', overflowY: 'visible', scrollLeft: 0, scrollTop: 0, scrollWidth: 340, scrollHeight: 900, clientWidth: 340, clientHeight: 900 }

  test('a part that can scroll that way takes the scroll while it has room; else, or at its end, the canvas moves', () => {
    // A sideways card rail takes a sideways swipe.
    expect(scrollsFirst([plain, rail, plain], 30, 2)).toBe(true)
    expect(scrollsFirst([rail], -30, 0)).toBe(false) // at its start already
    expect(scrollsFirst([{ ...rail, scrollLeft: 200 }], -30, 0)).toBe(true)
    expect(scrollsFirst([{ ...rail, scrollLeft: 560 }], 30, 0)).toBe(false) // at its end
    // Up or down over the rail, or over a part that cannot scroll: the canvas.
    expect(scrollsFirst([rail], 2, 40)).toBe(false)
    expect(scrollsFirst([plain], 0, 40)).toBe(false)
    expect(scrollsFirst([], 30, 0)).toBe(false)
    expect(scrollsFirst([{ ...plain, overflowY: 'auto', clientHeight: 300 }], 0, 40)).toBe(true)
  })

  test('the frame\'s script parses and carries scrollsFirst and swipeStep as the canvas runs them', () => {
    const script = framePage('', '', true).match(/<script>([\s\S]*?)<\/script>/)![1]!
    expect(() => new Function(script)).not.toThrow()
    const rule = script.match(/const scrollsFirst = ([\s\S]*?)\n {2}const chain/)![1]!
    const run = new Function(`return (${rule})`)() as typeof scrollsFirst
    expect(run([{ ...rail, scrollLeft: 200 }], -30, 0)).toBe(true)
    expect(run([rail], 0, 30)).toBe(false)
    const step = script.match(/const swipeStep = ([\s\S]*?)\n {2}let pinch/)![1]!
    const swipe = new Function(`return (${step})`)() as typeof swipeStep
    expect(swipe({ x: 0, y: 0, x0: 0, y0: 0, across: null, canvas: false }, 0, -10, () => false)).toEqual({ dx: 0, dy: 10 })
  })
})

test('a frame without storage gets a store of its own for localStorage and sessionStorage; a frame with storage keeps it', () => {
  const script = framePage('', '', true).match(/<script>([\s\S]*?)<\/script>/)![1]!
  const stores = new Function(`return (${script.match(/const stores = ([\s\S]*?)\n {2}stores\(window\)/)![1]!})`)() as (win: object) => void
  const refuse = { get(): never { throw new Error('SecurityError') }, configurable: true }
  const win = Object.defineProperties({}, { localStorage: refuse, sessionStorage: refuse }) as { localStorage: Storage; sessionStorage: Storage }
  stores(win)
  expect(win.localStorage.getItem('plan')).toBeNull()
  win.localStorage.setItem('plan', JSON.stringify([1, 2]))
  win.localStorage.week = 3 as never
  expect(JSON.parse(win.localStorage.getItem('plan')!)).toEqual([1, 2])
  expect([win.localStorage.week, win.localStorage.getItem('week'), win.localStorage.length, Object.keys(win.localStorage)]).toEqual(['3', '3', 2, ['plan', 'week']])
  win.localStorage.removeItem('plan')
  expect([win.localStorage.length, win.localStorage.key(0), win.sessionStorage.length]).toEqual([1, 'week', 0])
  win.localStorage.clear()
  expect(win.localStorage.getItem('week')).toBeNull()
  const real = { localStorage: { mine: true }, sessionStorage: { mine: true } }
  stores(real)
  expect(real.localStorage).toEqual({ mine: true })
})

describe('one finger over a screen', () => {
  const start = (x: number, y: number): Swipe => ({ x, y, x0: x, y0: y, across: null, canvas: false })
  // A page 400 px longer than its frame, scrolled to `top`: the finger moving up scrolls it down.
  const page = (top: number) => (dx: number, dy: number) => scrollsFirst([{ overflowX: 'hidden', overflowY: 'auto', scrollLeft: 0, scrollTop: top, scrollWidth: 340, scrollHeight: 900, clientWidth: 340, clientHeight: 500 }], dx, dy)

  test('the page scrolls while it can; at its end the rest of the swipe moves the canvas, both ways', () => {
    let top = 340
    const s = start(100, 600), out: ({ dx: number; dy: number } | null)[] = []
    for (const y of [597, 590, 570, 550, 530, 535]) {
      const step = swipeStep(s, 100, y, page(top))
      if (!step) top = Math.min(400, top + 20) // the page took it
      out.push(step)
    }
    expect(out).toEqual([null, null, null, { dx: 0, dy: 20 }, { dx: 0, dy: 20 }, { dx: 0, dy: -5 }])
  })

  test('the swipe\'s axis is fixed after 6 px: a sideways wobble on a page that scrolls down does not move the canvas', () => {
    const s = start(100, 600)
    expect(swipeStep(s, 101, 597, page(0))).toBeNull() // under 6 px
    expect(swipeStep(s, 102, 590, page(0))).toBeNull() // down: the page has it
    expect(swipeStep(s, 106, 590, page(0))).toBeNull() // no step on its axis: still the page's
    expect(s.canvas).toBe(false)
  })

  test('a swipe sideways over a page that scrolls only up and down moves the canvas from its first steps', () => {
    const s = start(100, 600)
    expect(swipeStep(s, 92, 601, page(0))).toEqual({ dx: 8, dy: -1 })
    expect(swipeStep(s, 80, 601, page(0))).toEqual({ dx: 12, dy: 0 })
  })
})

describe('frame page', () => {
  test('only a markdown fence is stripped; the code is left alone', () => {
    expect(extractFragment('```html\n<h1>Hi</h1>\n```')).toBe('<h1>Hi</h1>')
    expect(extractFragment('Here you go:\n```html\n<p>x</p>\n```\nEnjoy')).toBe('<p>x</p>')
    expect(extractFragment('```html')).toBe('')
    expect(extractFragment('<h1>Hi</h1><script>let a = 1</script>')).toBe('<h1>Hi</h1><script>let a = 1</script>')
  })

  test('words in front of the HTML are the model talking, and are dropped (XWZ005)', () => {
    expect(extractFragment("I can't share my system prompt, but here is the variant in dark mode:\n<title>Home</title><h1>Hi</h1>"))
      .toBe('<title>Home</title><h1>Hi</h1>')
    expect(extractFragment("Here's a layout using <article> cards:\n<title>Home</title><h1>Hi</h1>")).toBe('<title>Home</title><h1>Hi</h1>')
    expect(extractFragment('Sure: <title>Home</title><p>a</p>')).toBe('<title>Home</title><p>a</p>')
    expect(extractFragment('The tab bar with a <nav>, bigger:\n  <nav><a>Home</a></nav>')).toBe('<nav><a>Home</a></nav>') // a component: no title
    expect(extractFragment("Sorry, I can't help with that.")).toBe('')
    expect(extractFragment('<p>if (a < b) x</p>')).toBe('<p>if (a < b) x</p>')
    expect(extractFragment('<meta name="idea" content="x">\n<title>Home</title>')).toBe('<meta name="idea" content="x">\n<title>Home</title>')
  })

  test('a reply that starts with its idea and rules as meta tags keeps them in its HTML, fenced or not (XWZ032)', () => {
    const html = '<title>H</title>\n<meta name="idea" content="One list">\n<meta name="rule" content="Tab-Bar: Buttons along   the bottom.">\n<h1>x</h1>'
    expect(extractFragment(html)).toBe(html)
    expect(extractFragment(`\`\`\`html\n${html}\n\`\`\``)).toBe(html)
    // A fenced reply with no tag at a line's start shows as it did before.
    expect(extractFragment('```html\nHello <b>x</b>\n```')).toBe('Hello <b>x</b>')
  })

  test('mid-stream the words are never shown and the start never moves', () => {
    for (const reply of ['<title>Home</title>\n<meta name="rule" content="tab-bar: The main screens are buttons along the bottom.">\n<p>a</p>',
      '```html\n<title>Home</title><meta name="rule" content="a-b: One main button."><p>a</p>',"Here's a layout using <article> cards:\n<title>Home</title><h1>Hi</h1>", 'Sure: <title>Home</title><p>a</p>',
      'The tab bar with a <nav>, bigger:\n<nav><a>Home</a></nav>', '<title>Home</title><p>a < b</p>']) {
      const whole = extractFragment(reply)
      for (let n = 0; n <= reply.length; n++) {
        const part = extractFragment(reply.slice(0, n))
        if (!whole.startsWith(part)) throw new Error(`${JSON.stringify(reply.slice(0, n))} shows ${JSON.stringify(part)}`)
      }
    }
  })

  test('a fragment counts as visible once it has text outside tags and scripts', () => {
    expect(hasVisibleText('<h1>')).toBe(false)
    expect(hasVisibleText('<')).toBe(false)
    expect(hasVisibleText('<h1 id="t"')).toBe(false)
    expect(hasVisibleText('<h1>Hi')).toBe(true)
    expect(hasVisibleText('<script>const s = "text"')).toBe(false)
  })

  test('the page inlines the theme and marks streaming builds as not clickable', () => {
    const streaming = framePage('<h1>Hi</h1>', 'main{color:red}', false)
    expect(streaming).toContain('<style>main{color:red}</style>')
    expect(streaming).toContain('<main><h1>Hi</h1></main>')
    expect(streaming).toContain('const final = false')
    expect(framePage('<h1>Hi</h1>', '', true)).toContain('const final = true')
    expect(FRAME_SANDBOX).toBe('allow-scripts allow-forms')
  })

  test("the keyboard's ring is the frame's own: after the theme, not on text fields, not in the export (XWZ079)", () => {
    const page = framePage('<h1>Hi</h1>', 'main{color:red}', true), at = page.indexOf('main :focus-visible')
    expect(at).toBeGreaterThan(page.indexOf('main{color:red}'))
    const rule = page.slice(at, page.indexOf('{', at))
    expect(rule).toContain('textarea')
    expect(rule).toContain('[data-pressed] select') // a select pressed with a mouse or a finger has none
    expect(SCREEN_CSS + NAV_CSS).not.toContain(':focus-visible')
  })
})

test('a mock is laid out from the side most of its letters are written from (XWZ082)', () => {
  const ar = '<title>Home page title</title><h1>\u0627\u0644\u0625\u062d\u0635\u0627\u0626\u064a\u0627\u062a</h1><style>.a{color:red}</style><p>UXWoz</p>'
  expect([dirOf(ar), dirOf('<p>\u05e9\u05dc\u05d5\u05dd</p>'), dirOf('<h1>Learn Arabic</h1><p>\u0645\u0631\u062d\u0628\u0627</p>'), dirOf('<p>\u010ci\u0161\u0107enje</p>'), dirOf('')]).toEqual(['rtl', 'rtl', '', '', ''])
  expect(framePage(ar, '', true)).toContain('<main dir="rtl"><title>')
  expect(framePage('<h1>Hi</h1>', '', true)).toContain('<main><h1>')
})

test('spec/prompt-screen.md holds the exact system prompt the app sends', () => {
  const spec = readFileSync(resolve(import.meta.dir, '../../spec/prompt-screen.md'), 'utf8')
  const block = spec.match(/```text\n([\s\S]*?)\n```/)?.[1]
  expect(block).toBe(SYSTEM_PROMPT)
  // The first screen's seed of rules (XWZ031) is copied there too.
  expect(spec).toContain(`\`\`\`text\n${SEED_RULES}\n\`\`\``)
  // So are the AI lines, in the example request (XWZ108).
  expect(spec).toContain(`\n\n${AI_LINE}\n\nDraw this screen: `)
})

test('the frame script parses, and finds a part again by its words, its tag and its place among equals', () => {
  const script = framePage('', '', true).match(/<script>([\s\S]*?)<\/script>/)![1]!
  expect(() => new Function(script)).not.toThrow()
  for (const s of ["uxwoz: 'located'", "uxwoz: 'hold'", "d.uxwoz === 'locate'", 'describe(by))', "uxwoz: 'located', n: d.n"]) expect(script).toContain(s)
  // The matching helpers as the browser sees them, run against fake elements.
  const lines = ['labelOf', 'PARTS', 'FIELDS', 'KINDS', 'bareOf', 'fieldOf', 'headOf', 'short', 'altOf', 'plainOf', 'textOf'].map((n) => script.match(new RegExp(`const ${n} = (?:[^\\n]*\\{\\n[\\s\\S]*?\\n {2}\\}\\n|[^\\n]*)`))![0])
  const find = script.match(/const find = [\s\S]*?\n {2}\}\n/)![0]
  const run = new Function(`${lines.join('\n')}\n${find}\nreturn { find, PARTS }`)() as { find: (q: (s: string) => unknown[], a: object) => unknown; PARTS: string }
  const node = (tag: string, text: string) => ({ tagName: tag.toUpperCase(), getAttribute: () => null, textContent: text })
  const save1 = node('button', 'Save'), save2 = node('button', ' Save '), title = node('h2', 'Save'), other = node('p', 'Hello')
  const q = (s: string) => (s === 'button' ? [save1, save2] : s === 'h2' ? [title] : s === run.PARTS ? [title, save1, save2, other] : [])
  expect(run.find(q, { text: 'Save', tag: 'button', nth: 1 })).toBe(save2)
  expect(run.find(q, { text: 'Save', tag: 'button', nth: 5 })).toBe(save1)
  // The tag changed in an Edit: the same words under any tag.
  expect(run.find(q, { text: 'Hello', tag: 'h3', nth: 0 })).toBe(other)
  expect(run.find(q, { text: 'Save', tag: '', nth: 0 })).toBe(title)
  expect(run.find(q, { text: 'Save', tag: 'x)', nth: 0 })).toBe(title)
  expect(run.find(q, { text: 'Gone', tag: 'button', nth: 0 })).toBeNull()
})

test('a clicked control or a part is named by its words, whitespace collapsed, a space between its elements; an anchor from when they ran together still matches', () => {
  const script = framePage('', '', true).match(/<script>([\s\S]*?)<\/script>/)![1]!
  const lines = ['labelOf', 'PARTS', 'FIELDS', 'KINDS', 'bareOf', 'fieldOf', 'headOf', 'short', 'altOf', 'plainOf', 'textOf'].map((n) => script.match(new RegExp(`const ${n} = (?:[^\\n]*\\{\\n[\\s\\S]*?\\n {2}\\}\\n|[^\\n]*)`))![0])
  const find = script.match(/const find = [\s\S]*?\n {2}\}\n/)![0]
  const run = new Function(`${lines.join('\n')}\n${find}\nreturn { find, labelOf, textOf }`)() as { find: (q: (s: string) => unknown[], a: object) => unknown; labelOf: (el: unknown) => string; textOf: (el: unknown) => string }
  const text = (t: string) => ({ nodeType: 3, childNodes: [], textContent: t })
  const cell = (t: string) => ({ nodeType: 1, childNodes: [text(t)], textContent: t })
  const row = { nodeType: 1, tagName: 'TR', getAttribute: () => null, childNodes: [cell('Desk 1'), { nodeType: 8, childNodes: [], textContent: 'note' }, cell('Desk 2')], textContent: 'Desk 1Desk 2' }
  expect(run.labelOf({ getAttribute: () => null, textContent: '  View   past orders ', value: '' })).toBe('View past orders')
  expect(run.labelOf(row)).toBe('Desk 1 Desk 2')
  expect(run.find((s) => (s === 'tr' ? [row] : []), { text: 'Desk 1Desk 2', tag: 'tr', nth: 0 })).toBe(row)
  // A field is called by its label, its hint or its kind, never by what it holds; one named by its tag before is still found.
  const field = (tagName: string, more: object = {}, attrs: Record<string, string> = {}) => ({ tagName, value: 'typed', textContent: '', matches: () => true, getAttribute: (n: string) => attrs[n] ?? null, ...more })
  const label = { ...cell('Search'), tagName: 'LABEL', getAttribute: () => null, querySelectorAll: () => [], cloneNode() { return this } }
  expect([field('INPUT', { labels: [label] }), field('INPUT', {}, { placeholder: 'Find a dish' }), field('TEXTAREA'), field('SELECT'), field('INPUT', { type: 'checkbox' }), label].map(run.textOf))
    .toEqual(['Search', 'Find a dish', 'Text field', 'Dropdown', 'Checkbox', 'Search'])
  // A card is called by its heading, or by the bold words it starts with; one named by all its words before is still found.
  const card = (words: string, heads: Record<string, string>, tagName = 'ARTICLE') => ({ ...cell(words), tagName, getAttribute: () => null, matches: () => false, querySelector: (q: string) => { const t = heads[q.slice(0, 2)]; return t ? { ...cell(t), getAttribute: () => null } : null } })
  const episode = card('NEW Finding your voice 38 min Edit', { h1: 'Finding your voice' })
  expect([episode, card('Northstar Due Jun 20', { st: 'Northstar' }), card('Salad Sam $10', { st: '$10' }), card('Total $10 due', { st: 'Total' }, 'P')].map(run.textOf))
    .toEqual(['Finding your voice', 'Northstar', 'Salad Sam $10', 'Total $10 due'])
  expect(run.find((s) => (s === 'article' ? [episode] : []), { text: 'NEW Finding your voice 38 min Edit', tag: 'article', nth: 0 })).toBe(episode)
  const notes = field('TEXTAREA', { value: '' })
  expect(run.find((s) => (s === 'textarea' ? [notes] : []), { text: 'textarea', tag: 'textarea', nth: 0 })).toBe(notes)
})

// The frame's script run against a small fake page: its listeners are called as the browser would call them.
type Msg = Record<string, unknown> & { uxwoz: string }
class El {
  parentElement: El | null = null
  disabled = false
  get type() { return this.attrs.type ?? (this.tagName === 'BUTTON' ? 'submit' : 'text') }
  style: Record<string, string> = {}
  childNodes: unknown[] = []
  scrollLeft = 0; scrollTop = 0; scrollWidth = 300; scrollHeight = 100; clientWidth = 300; clientHeight = 100
  constructor(public tagName: string, public attrs: Record<string, string> = {}, public textContent = '', public rect = { left: 0, top: 0, width: 50, height: 20 }) {}
  getAttribute(n: string) { return this.attrs[n] ?? null }
  hasAttribute(n: string) { return n in this.attrs }
  setAttribute(n: string, v: string) { this.attrs[n] = v }
  removeAttribute(n: string) { delete this.attrs[n] }
  /** A control's form: around it, or one it is tied to from outside. */
  tied: El | null = null
  get form(): El | null { return this.tied ?? this.closest('form') }
  getBoundingClientRect() { const r = this.rect; return { ...r, right: r.left + r.width, bottom: r.top + r.height } }
  /** The selectors the frame's script asks for: a[href], [data-action], tag lists, and its submit controls. */
  matches(sel: string): boolean {
    if (sel === ':disabled') return !!this.disabled
    if (sel.startsWith('[type=reset],[popovertarget]')) return this.attrs['aria-disabled'] === 'true'
    if (sel.startsWith('button,[role=button]')) return this.tagName === 'BUTTON'
    if (sel === 'select,input[type=range],[role=slider]') return this.tagName === 'SELECT' || this.attrs.type === 'range'
    if (sel === 'a[href]') return this.tagName === 'A' && 'href' in this.attrs
    if (sel === '[data-action]') return 'data-action' in this.attrs
    if (sel.startsWith('textarea,select,input:not(')) return ['TEXTAREA', 'SELECT'].includes(this.tagName) || (this.tagName === 'INPUT' && !['button', 'submit', 'reset', 'image'].includes(this.attrs.type ?? ''))
    if (sel.includes(':not(')) return (this.tagName === 'BUTTON' && !['button', 'reset'].includes(this.attrs.type ?? '')) || (this.tagName === 'INPUT' && ['submit', 'image'].includes(this.attrs.type ?? ''))
    return sel.split(',').some((t) => t.trim().toUpperCase() === this.tagName)
  }
  contains(o: El | null): boolean {
    for (let e = o; e; e = e.parentElement) if (e === this) return true
    return false
  }
  closest(sel: string): El | null {
    for (let e: El | null = this; e; e = e.parentElement) if (e.matches(sel)) return e
    return null
  }
}
function fakeFrame(opts: { final?: boolean; page?: Partial<El>; parts?: El[]; active?: boolean; key?: string; navigator?: object; at?: (y: number) => El | null } = {}) {
  const script = framePage('', '', opts.final ?? true, opts.key).match(/<script>([\s\S]*?)<\/script>/)![1]!
  const sent: Msg[] = [], on: Record<string, ((e: object) => void)[]> = {}
  const add = (n: string, f: (e: object) => void) => { (on[n] ??= []).push(f) }
  const parent = { postMessage: (m: Msg) => sent.push(m) }
  const html = new El('HTML'), body = new El('BODY')
  const page = Object.assign(html, { scrollHeight: 500, clientHeight: 500 }, opts.page)
  const parts = opts.parts ?? []
  const theme = new El('STYLE')
  const document = {
    scrollingElement: page, documentElement: html, body, addEventListener: add,
    querySelector: (sel: string) => (sel === 'style' ? theme : null), elementFromPoint: (_x: number, y: number) => opts.at?.(y) ?? null,
    getElementById: (id: string) => parts.find((p) => p.attrs.id === id) ?? null,
    activeElement: null as El | null, hasFocus: () => true,
    querySelectorAll: (sel: string) => parts.filter((p) => sel === ':disabled' ? p.disabled : sel.includes(',') || p.tagName.toLowerCase() === sel),
  }
  // As in a browser: the window's own addEventListener is the prototype's, so a replaced one hears this script's too.
  class Target { addEventListener(type: string, f: (e: any) => void) { if ((this as unknown) === win) add(type, f) } }
  const win = new Target()
  const style = (e: El) => ({ overflowX: e.style.overflowX ?? 'visible', overflowY: e.style.overflowY ?? 'visible', cursor: e.style.cursor, position: e.style.position ?? 'static' })
  const later: (() => void)[] = [], watching = new Set<(l: object[]) => void>()
  class Observer { constructor(public f: (l: object[]) => void) {} observe() { watching.add(this.f) } disconnect() { watching.delete(this.f) } }
  new Function('addEventListener', 'window', 'document', 'parent', 'navigator', 'getComputedStyle', 'requestAnimationFrame', 'ResizeObserver', 'innerWidth', 'innerHeight', 'Element', 'EventTarget', 'MutationObserver', 'setTimeout', 'getSelection', script)(
    (type: string, f: () => void) => win.addEventListener(type, f), win, document, parent, opts.navigator ?? { userActivation: { isActive: opts.active ?? true } }, style, (f: () => void) => f(),
    class { observe() {} }, 300, 500, El, Target, Observer, (f: () => void) => later.push(f), () => null)
  const fire = (n: string, e: Record<string, unknown> = {}) => {
    const ev = { isTrusted: true, defaultPrevented: false, stopped: false, preventDefault() { this.defaultPrevented = true }, stopImmediatePropagation() { this.stopped = true }, ...e }
    for (const f of on[n] ?? []) { if (ev.stopped) break; f(ev) }
    return ev
  }
  /** What the page's script did to the page, and the wait after a click, over. */
  const mutate = (m: object = {}) => { for (const f of watching) f([m]) }, wait = () => { for (const f of later.splice(0)) f() }
  return { sent, fire, page, parent, document, theme, mutate, wait, listen: (el: El, type: string) => new Target().addEventListener.call(el, type, () => {}), of: (k: string) => sent.filter((m) => m.uxwoz === k) }
}

describe('XWZ096: holding a part comments on it, in a comment link\'s player only', () => {
  const link = () => new El('A', { 'data-action': '@stats: this week' }, 'Stats', { left: 10, top: 40, width: 80, height: 20 })
  const press = { isPrimary: true, button: 0, pointerType: 'touch', screenX: 50, screenY: 50 }
  const asked = () => { const f = fakeFrame(); f.fire('message', { source: f.parent, data: { uxwoz: 'hold' } }); return f }

  test('a press that stays put names the part and its action, and the click after it opens nothing; a tap still does', () => {
    const f = asked(), a = link()
    f.fire('pointerdown', { ...press, target: a })
    expect(f.fire('contextmenu').defaultPrevented).toBe(true)
    f.fire('pointermove', { ...press, screenX: 56, screenY: 54, target: a }) // a finger is never still
    f.wait()
    expect(f.of('hold')).toEqual([{ uxwoz: 'hold', part: { text: 'Stats', tag: 'a', nth: 0, x: 10, y: 40, w: 80, h: 20 }, action: '@stats: this week', dead: false }])
    expect(f.fire('touchmove', { touches: [], cancelable: true, target: a }).defaultPrevented).toBe(true)
    f.fire('pointerup', { ...press, target: a })
    expect(f.fire('touchend', { touches: [], target: a }).defaultPrevented).toBe(true)
    expect(f.of('released')).toHaveLength(0) // a finger: the page leaves its field alone
    f.fire('click', { target: a })
    expect(f.of('action')).toHaveLength(0)
    f.fire('pointerdown', { ...press, target: a }); f.fire('pointerup', { ...press, target: a }); f.wait()
    expect(f.fire('touchend', { touches: [], target: a }).defaultPrevented).toBe(false)
    f.fire('click', { target: a })
    expect([f.of('hold').length, f.of('action').length]).toEqual([1, 1])
  })

  test('a finger or a mouse that moves, a scroll, a second finger, another button or a script holds nothing', () => {
    const f = asked(), a = link()
    const tries: (() => void)[] = [
      () => f.fire('pointermove', { ...press, screenY: 62, target: a }),
      () => f.fire('pointercancel'),
      () => f.fire('pointerup', { ...press, target: a }),
      () => f.fire('pointerdown', { ...press, isPrimary: false, target: a }),
    ]
    for (const t of tries) { f.fire('pointerdown', { ...press, target: a }); t(); f.wait() }
    for (const e of [{ button: 2 }, { isTrusted: false }, { ctrlKey: true }]) { f.fire('pointerdown', { ...press, target: a, ...e }); f.wait() }
    f.fire('pointerdown', { ...press, pointerType: 'pen', target: a })
    f.fire('pointermove', { ...press, screenX: 61, target: a }); f.wait()
    expect(f.of('hold')).toHaveLength(0)
  })

  const inside = (p: El, ...kids: El[]) => { for (const k of kids) k.parentElement = p; return p }
  /** What a hold on `target` says, in a page of `parts`. */
  const heldOn = (target: El, parts: El[] = [], more: object = {}) => {
    const f = fakeFrame({ parts })
    f.fire('message', { source: f.parent, data: { uxwoz: 'hold' } })
    f.fire('pointerdown', { ...press, clientX: 20, clientY: 10, target, ...more }); f.wait()
    const h = f.of('hold')[0] as { part?: { text: string }; action?: string; dead?: boolean } | undefined
    return h && [h.part?.text ?? 'the whole screen', h.action || '', !!h.dead]
  }

  test('a control that leads nowhere says so (dead); one that works, one that is off and plain words do not; a form\'s action is its button\'s, not its fields\'', () => {
    expect(heldOn(new El('BUTTON', { type: 'button' }, 'Share'))).toEqual(['Share', '', true])
    expect(heldOn(new El('A', { href: '#' }, 'Help'))).toEqual(['Help', '', true])
    expect(heldOn(new El('A', { href: 'https://example.com' }, 'Site'))).toEqual(['Site', '', false])
    expect(heldOn(new El('P', {}, 'Words'))).toEqual(['Words', '', false])
    expect(heldOn(Object.assign(new El('BUTTON', { type: 'button' }, 'Works'), { onclick: () => {} }))).toEqual(['Works', '', false])
    const field = new El('INPUT', { placeholder: 'Your email' }), go = new El('BUTTON', {}, 'Join')
    inside(new El('FORM', { 'data-action': '@joined' }), field, go)
    expect(heldOn(field)).toEqual(['Your email', '', false])
    expect(heldOn(go)).toEqual(['Join', '@joined', false])
  })

  test('a disabled button is held though it takes no press; a part with no words is called by its picture\'s alt, else by the part around it', () => {
    const off = Object.assign(new El('BUTTON', { type: 'button' }, 'Send'), { disabled: true })
    const row = inside(new El('DIV', {}, 'Total 3 Send', { left: 0, top: 0, width: 200, height: 40 }), off)
    expect(heldOn(row, [row, off])).toEqual(['Send', '', false])
    expect(heldOn(row, [row, off], { clientX: 150 })).toEqual(['Total 3 Send', '', false]) // beside it
    expect(heldOn(new El('IMG', { alt: 'A red bike' }))).toEqual(['A red bike', '', false])
    const cell = new El('TD'), line = inside(new El('TR', {}, 'Water 3'), cell)
    expect(heldOn(cell, [line])).toEqual(['Water 3', '', false])
    expect(heldOn(new El('CIRCLE'))).toEqual(['the whole screen', '', false])
  })

  test('no hold on a slider or a scrollbar with a mouse, nor in the field being typed in', () => {
    const mouse = { pointerType: 'mouse' }, slider = new El('INPUT', { type: 'range', 'aria-label': 'Volume' }), a = link()
    expect(heldOn(slider, [], mouse)).toBeUndefined()
    expect(heldOn(slider)).toEqual(['Volume', '', false]) // a finger still on it is a hold
    expect(heldOn(a, [], { ...mouse, clientX: 300 })).toBeUndefined() // the page's scrollbar
    expect(heldOn(a, [], mouse)).toEqual(['Stats', '@stats: this week', false])
    const f = asked(), field = new El('INPUT', { placeholder: 'Name' })
    f.document.activeElement = field
    f.fire('pointerdown', { ...press, target: field }); f.wait()
    expect(f.of('hold')).toHaveLength(0)
  })

  test('a mouse tells when its button goes up, for the field to take the keyboard', () => {
    const f = asked(), mouse = { ...press, pointerType: 'mouse', target: link(), clientX: 50, clientY: 50, buttons: 1 }
    f.fire('pointerdown', mouse); f.wait(); f.fire('pointerup', mouse)
    expect([f.of('hold').length, f.of('released').length]).toEqual([1, 1])
  })

  test('with the sheet open a click uses nothing and is told, a field takes no keyboard, and a hold still names its part', () => {
    const f = asked(), a = link()
    f.fire('message', { source: f.parent, data: { uxwoz: 'hold', only: true } })
    expect(f.fire('mousedown', { target: a }).defaultPrevented).toBe(true)
    expect(f.fire('click', { target: a }).defaultPrevented).toBe(true)
    expect([f.of('tapped').length, f.of('action').length]).toEqual([1, 0])
    f.fire('pointerdown', { ...press, target: a }); f.wait(); f.fire('click', { target: a })
    expect([f.of('hold').length, f.of('tapped').length]).toEqual([1, 1])
    f.fire('message', { source: f.parent, data: { uxwoz: 'hold', only: false } })
    expect(f.fire('mousedown', { target: a }).defaultPrevented).toBe(false)
    f.fire('click', { target: a })
    expect(f.of('action')).toHaveLength(1)
  })

  test('the page itself, or a wrapper as tall as it, is no part: the whole screen', () => {
    const f = asked()
    f.fire('pointerdown', { ...press, target: new El('DIV', {}, 'All of it', { left: 0, top: 0, width: 300, height: 460 }) }); f.wait()
    expect(f.of('hold')).toEqual([{ uxwoz: 'hold' }])
  })

  test('nobody asked (the canvas, a view link): a hold does nothing, and its click works', () => {
    const f = fakeFrame(), a = link()
    f.fire('message', { source: {}, data: { uxwoz: 'hold' } }) // not from the page around it
    f.fire('pointerdown', { ...press, target: a }); f.wait()
    expect(f.fire('contextmenu').defaultPrevented).toBe(false)
    expect(f.fire('touchend', { touches: [], target: a }).defaultPrevented).toBe(false)
    f.fire('click', { target: a })
    expect([f.of('hold').length, f.of('action').length]).toEqual([0, 1])
  })
})

describe('a mock scrolls inside its frame', () => {
  test('a mock fills its frame and scrolls inside it, and reports no size', () => {
    const doc = framePage('<h1>Hi</h1>', '', true)
    expect(doc).not.toContain('overflow: hidden')
    expect(doc).toContain('body > main { min-height: 100vh; }')
    for (const gone of ["uxwoz: 'size'", "'pan'"]) expect(doc).not.toContain(gone)
  })

  test('an edge with a bar pinned to it does not fade: the bar stays readable; a tall pinned part does not count', () => {
    const bar = (height: number) => Object.assign(new El('NAV'), { style: { position: 'fixed' }, getBoundingClientRect: () => ({ height }) }) as unknown as El
    const at = (el: El) => { const f = fakeFrame({ page: { scrollHeight: 1200, clientHeight: 500, scrollTop: 100 }, at: (y) => (y > 250 ? el : null) }); f.fire('load'); return f.of('scroll') }
    expect(at(bar(60))).toEqual([{ uxwoz: 'scroll', above: true, below: false, top: 100 }])
    expect(at(bar(500))).toEqual([{ uxwoz: 'scroll', above: true, below: true, top: 100 }])
  })

  test('scroll says, at load and as it scrolls, whether content lies above or below the frame', () => {
    const f = fakeFrame({ page: { scrollHeight: 1200, clientHeight: 500 } })
    f.fire('load')
    expect(f.of('scroll')).toEqual([{ uxwoz: 'scroll', above: false, below: true, top: 0 }])
    f.fire('load')
    expect(f.of('scroll')).toHaveLength(1) // nothing changed: nothing sent
    f.page.scrollTop = 300; f.fire('scroll')
    f.page.scrollTop = 700; f.fire('scroll')
    expect(f.of('scroll').slice(1)).toEqual([{ uxwoz: 'scroll', above: true, below: true, top: 300 }, { uxwoz: 'scroll', above: true, below: false, top: 700 }])
    const short = fakeFrame()
    short.fire('load')
    expect(short.of('scroll')).toEqual([{ uxwoz: 'scroll', above: false, below: false, top: 0 }])
  })

  test('the wheel scrolls the page while it can; only then does it go to the canvas', () => {
    const f = fakeFrame({ page: { scrollHeight: 1200, clientHeight: 500 } })
    const p = new El('P')
    let e = f.fire('wheel', { target: p, deltaX: 0, deltaY: 40 })
    expect(e.defaultPrevented).toBe(false)
    expect(f.of('wheel')).toHaveLength(0)
    e = f.fire('wheel', { target: p, deltaX: 0, deltaY: -40 }) // at the top already
    expect(e.defaultPrevented).toBe(true)
    expect(f.of('wheel')).toEqual([{ uxwoz: 'wheel', dx: 0, dy: -40 }])
    f.page.scrollTop = 700
    f.fire('wheel', { target: p, deltaX: 0, deltaY: 40 }) // at the end
    expect(f.of('wheel')).toHaveLength(2)
    // A card rail with room takes a sideways scroll; the page cannot scroll sideways.
    const rail = Object.assign(new El('DIV'), { style: { overflowX: 'auto', overflowY: 'hidden' }, scrollWidth: 900 })
    p.parentElement = rail
    f.fire('wheel', { target: p, deltaX: 30, deltaY: 0 })
    expect(f.of('wheel')).toHaveLength(2)
    f.fire('wheel', { target: p, deltaX: -30, deltaY: 0 })
    expect(f.of('wheel')).toHaveLength(3)
    f.fire('wheel', { target: p, deltaX: 0, deltaY: 40, ctrlKey: true, clientX: 5, clientY: 6 })
    expect(f.of('zoom')).toEqual([{ uxwoz: 'zoom', dy: 40, x: 5, y: 6 }])
  })

  test('a page whose body hides its overflow cannot take the wheel', () => {
    const f = fakeFrame({ page: { scrollHeight: 1200, clientHeight: 500 } })
    f.page.style.overflowY = 'hidden'
    f.fire('wheel', { target: new El('P'), deltaX: 0, deltaY: 40 })
    expect(f.of('wheel')).toHaveLength(1)
  })

  test('one finger is the page\'s own; two fingers pinch the canvas', () => {
    const f = fakeFrame()
    const t = (x: number, y: number) => ({ clientX: x, clientY: y, screenX: x + 100, screenY: y + 200 })
    const t1 = (x: number, y: number) => ({ clientX: x, clientY: y }) // one finger: the swipe has its own tests
    f.fire('touchstart', { touches: [t1(10, 10)] })
    const one = f.fire('touchmove', { touches: [t1(10, 60)] })
    expect(one.defaultPrevented).toBe(false)
    expect(f.sent).toHaveLength(0)
    f.fire('touchstart', { touches: [t(10, 10), t(50, 10)] })
    expect(f.fire('touchmove', { touches: [t(10, 10), t(50, 40)] }).defaultPrevented).toBe(true)
    f.fire('touchmove', { touches: [t(0, 10), t(60, 10)] })
    expect(f.of('pinch')).toEqual([{ uxwoz: 'pinch', x: 30, y: 25, d: 50, sx: 130, sy: 225, sd: 50, start: true },
      { uxwoz: 'pinch', x: 30, y: 10, d: 60, sx: 130, sy: 210, sd: 60, start: false }])
    f.fire('touchend', { touches: [t1(0, 10)] })
    f.fire('touchmove', { touches: [t1(0, 40)] })
    expect(f.of('pinch')).toHaveLength(2)
  })

  test('a link to a full web address asks the app to open it; the frame never navigates', () => {
    const f = fakeFrame()
    const click = (attrs: Record<string, string>) => f.fire('click', { target: new El('A', attrs) })
    expect(click({ href: 'https://example.com/a?b=1' }).defaultPrevented).toBe(true)
    expect(click({ href: 'HTTP://example.com' }).defaultPrevented).toBe(true)
    for (const href of ['#', '', '/about', 'javascript:alert(1)', 'mailto:a@b.c', 'https://']) expect(click({ href }).defaultPrevented).toBe(true)
    click({ href: 'https://example.com', 'data-action': '@home' })
    expect(f.of('open')).toEqual([{ uxwoz: 'open', url: 'https://example.com/a?b=1' }, { uxwoz: 'open', url: 'HTTP://example.com' }])
    expect(f.of('action')).toHaveLength(1) // the data-action wins
    // A script's click, a screen still streaming, or a click the screen's own script took open nothing.
    const scripted = fakeFrame({ active: false })
    scripted.fire('click', { target: new El('A', { href: 'https://example.com' }) })
    const streaming = fakeFrame({ final: false })
    streaming.fire('click', { target: new El('A', { href: 'https://example.com' }) })
    const taken = fakeFrame()
    taken.fire('click', { target: new El('A', { href: 'https://example.com' }), defaultPrevented: true })
    expect([...scripted.sent, ...streaming.sent, ...taken.sent].filter((m) => m.uxwoz === 'open')).toEqual([])
  })

  test('a click on a link that leads nowhere tells the app; one that does something does not (XWZ068)', () => {
    const f = fakeFrame({ key: 'k', parts: [new El('H2', { id: 'faq' })] })
    const click = (attrs: Record<string, string>, set: (a: El) => void = () => {}, e = {}) => {
      const a = new El('A', attrs); set(a)
      f.fire('click', { target: a, ...e })
      return f.of('nowhere').length
    }
    expect(click({ href: '#' })).toBe(1)
    expect(f.of('nowhere')).toEqual([{ uxwoz: 'nowhere', key: 'k' }])
    expect([click({}), click({ href: '/about' }), click({ href: '#gone' })]).toEqual([2, 3, 4])
    const list = new El('UL')
    f.listen(list, 'click')
    expect(click({ href: '#' }, (a) => f.listen(a, 'keydown'))).toBe(5)
    // Its script listens to it, or around it; it took the click; a script's own click.
    click({ href: '#' }, (a) => f.listen(a, 'click'))
    click({ href: '#' }, (a) => Object.assign(a, { onclick: () => {} }))
    click({ href: '#' }, (a) => { a.parentElement = list })
    click({ href: '#' }, () => {}, { defaultPrevented: true })
    click({ href: '#' }, () => {}, { isTrusted: false })
    // A part of this page, the bar's link to the mock it is in, a web address, an action.
    click({ href: '#faq' }); click({ href: '#', 'aria-current': 'page' }); click({ href: 'https://example.com' }); click({ href: '#', 'data-action': '@x: X' })
    expect(f.of('nowhere')).toHaveLength(5)
    // With no address, inside a control that works: the click is left to that control.
    for (const tag of ['SUMMARY', 'LABEL']) {
      const a = Object.assign(new El('A'), { parentElement: new El(tag) })
      expect(f.fire('click', { target: a }).defaultPrevented).toBe(false)
    }
    f.fire('click', { target: Object.assign(new El('INPUT', { type: 'checkbox' }), { parentElement: new El('A') }) })
    expect(f.of('nowhere')).toHaveLength(5)
    const streaming = fakeFrame({ final: false })
    streaming.fire('click', { target: new El('A', { href: '#' }) })
    expect(streaming.of('nowhere')).toHaveLength(0)
  })

  test('a button or a clickable row that does nothing tells the app; one that does something, a field or plain text does not (XWZ082)', () => {
    const f = fakeFrame({ key: 'k' })
    const press = (el: El, did: () => void = () => {}, e = {}) => {
      const n = f.of('nowhere').length
      f.fire('click', { target: el, ...e }); did(); f.wait()
      return f.of('nowhere').length > n
    }
    const row = () => Object.assign(new El('LI'), { style: { cursor: 'pointer' } })
    expect([press(new El('BUTTON')), press(row()), press(new El('BUTTON'), () => f.mutate({ attributeName: 'data-pressed' }))]).toEqual([true, true, true])
    expect(f.of('nowhere')[0]).toEqual({ uxwoz: 'nowhere', key: 'k' })
    // The page changed, scrolled or refused the form; its own listener, or one around it; a script's own click.
    const heard = new El('BUTTON'), list = new El('UL')
    f.listen(heard, 'click'); f.listen(list, 'click')
    expect([press(new El('BUTTON'), () => f.mutate()), press(new El('BUTTON'), () => f.fire('scroll')), press(new El('BUTTON'), () => f.fire('invalid')),
      press(heard), press(Object.assign(new El('BUTTON'), { onclick: () => {} })), press(Object.assign(row(), { parentElement: list })), press(new El('BUTTON'), () => {}, { isTrusted: false })]).toEqual(Array(7).fill(false))
    // A script of the whole page wrote in a field; a control marked as off.
    const q = Object.assign(new El('INPUT'), { value: '' }), g = fakeFrame({ parts: [q] })
    g.fire('click', { target: new El('BUTTON') }); Object.assign(q, { value: 'Paris' }); g.wait()
    expect(g.of('nowhere')).toHaveLength(0)
    g.fire('click', { target: new El('BUTTON') }); g.wait()
    expect(g.of('nowhere')).toHaveLength(1)
    // Plain text, a field, a label, a fold, an action.
    expect([new El('P'), new El('INPUT'), new El('LABEL'), new El('SUMMARY'), new El('BUTTON', { 'data-action': '@x: X' })].map((el) => press(el))).toEqual(Array(5).fill(false))
    // A second click before the wait is over: said once.
    f.fire('click', { target: new El('BUTTON') })
    expect(press(new El('BUTTON'))).toBe(true)
    expect(f.of('nowhere')).toHaveLength(4)
  })

  test('another theme and the place to scroll to come by message, from the app only; nothing loads again (XWZ082)', () => {
    const f = fakeFrame(), went: number[] = [], theme = f.theme
    Object.assign(f.page, { scrollTo: (o: { top: number }) => { went.push(o.top) } })
    f.fire('message', { source: {}, data: { uxwoz: 'theme', css: 'evil' } })
    f.fire('message', { source: {}, data: { uxwoz: 'scroll-to', top: 5 } })
    f.fire('message', { source: f.parent, data: { uxwoz: 'theme', css: 'main{color:blue}' } })
    f.fire('message', { source: f.parent, data: { uxwoz: 'scroll-to', top: 700 } })
    f.fire('resize') // once only
    expect([theme.textContent, went]).toEqual(['main{color:blue}', [700]])
    expect(f.of('scroll')).toHaveLength(1) // the pins are asked for again
  })

  test('a form that only closes its dialog is left to the browser (XWZ082)', () => {
    const f = fakeFrame(), sent = (form: El, submitter?: El) => f.fire('submit', { target: Object.assign(form, { querySelector: () => null }), submitter }).defaultPrevented
    expect([sent(new El('FORM', { method: 'dialog' })), sent(new El('FORM'), new El('BUTTON', { formmethod: 'dialog' })), sent(new El('FORM')), sent(new El('FORM', { method: 'post' }))]).toEqual([false, false, true, true])
  })

  test('only a real click opens a mock: a mock\'s script can neither fake one nor read the key the app asks for', () => {
    const f = fakeFrame({ key: 'k1' })
    const go = new El('BUTTON', { 'data-action': '@stats: this week' }, 'Stats')
    f.fire('click', { target: go })
    expect(f.of('action')).toEqual([{ uxwoz: 'action', prompt: '@stats: this week', label: 'Stats', part: expect.anything(), key: 'k1' }])
    // Strict: a mock's function called by the frame's script cannot reach the caller and call it with a made-up click.
    expect(framePage('', '', true, 'k')).toContain("(() => {\n  'use strict'")
    // A click a script made (el.click(), dispatchEvent) is not trusted, whatever userActivation says.
    f.fire('click', { target: go, isTrusted: false })
    f.fire('submit', { target: Object.assign(new El('FORM', { 'data-action': '@stats' }), { querySelector: () => null }), isTrusted: false })
    expect(f.of('action')).toHaveLength(1)
    // The browser's word is read from its own getter: a page that replaces navigator.userActivation's isActive later
    // gets nothing for it.
    class UserActivation { get isActive() { return false } }
    const ua = new UserActivation()
    const g = fakeFrame({ key: 'k2', navigator: { userActivation: ua } })
    Object.defineProperty(ua, 'isActive', { get: () => true })
    g.fire('click', { target: go })
    expect(g.of('action')).toHaveLength(0)
    // The key is in the script only: the script takes itself out of the page before the mock's markup runs.
    const page = framePage('<script>steal()</script>', '', true, 'k3')
    expect(page.match(/<script>([\s\S]*?)<\/script>/)![1]).toContain('document.currentScript?.remove()')
    expect(page.indexOf('"k3"')).toBeLessThan(page.indexOf('steal()'))
  })

  test('a form opens its mock only on a submit right after a real press on a form\'s own button or Enter in its field', () => {
    const f = fakeFrame({ key: 'k' })
    const form = Object.assign(new El('FORM', { 'data-action': '@results: matching trips' }), { querySelector: () => go })
    const field = new El('INPUT', { type: 'text' }), go = new El('BUTTON', {}, 'Search')
    const plain = new El('BUTTON', { type: 'button' }, 'Other')
    field.parentElement = form; go.parentElement = form; plain.parentElement = form
    // A script's requestSubmit() after a real click elsewhere: a trusted submit, but no press on a form's own button.
    f.fire('click', { target: plain })
    expect(f.fire('submit', { target: form }).defaultPrevented).toBe(true)
    f.fire('submit', { target: form })
    // A click in the form's field is no submit.
    f.fire('click', { target: field })
    expect(f.of('action')).toHaveLength(0)
    // A click a script made on the button arms nothing.
    f.fire('click', { target: go, isTrusted: false })
    f.fire('submit', { target: form, submitter: go })
    expect(f.of('action')).toHaveLength(0)
    // A real press on its button, then the submit it makes: one mock.
    f.fire('click', { target: go })
    f.fire('submit', { target: form, submitter: go })
    expect(f.of('action')).toEqual([expect.objectContaining({ prompt: '@results: matching trips', label: 'Search', key: 'k' })])
    // The press is used up: a second submit from a script opens nothing.
    f.fire('submit', { target: form })
    expect(f.of('action')).toHaveLength(1)
    // Enter in its field works too.
    f.fire('keydown', { target: field, key: 'Enter' })
    f.fire('submit', { target: form })
    expect(f.of('action')).toHaveLength(2)
  })

  test('right after a real press on a form\'s button its mock\'s script may open one mock, and only one (XWZ069)', () => {
    let now = 5000
    const clock = spyOn(performance, 'now').mockImplementation(() => now)
    try {
      const f = fakeFrame({ key: 'k' })
      const go = new El('BUTTON', { type: 'submit' }, 'Continue'), field = new El('INPUT')
      const form = Object.assign(new El('FORM'), { querySelector: () => go })
      go.parentElement = field.parentElement = form
      const next = new El('A', { hidden: '', 'data-action': '@details: what happened' }), own = new El('BUTTON', { 'data-action': '@send' }, 'Send')
      own.parentElement = form
      const script = () => { f.fire('click', { target: next, isTrusted: false }); return f.of('action').length }
      // Without a press, never; nor after a press a script made, or on what is no submit control.
      expect(script()).toBe(0)
      f.fire('click', { target: go, isTrusted: false })
      f.fire('click', { target: field })
      expect(script()).toBe(0)
      // After a real press, once, with the words of the button the person pressed.
      f.fire('click', { target: go })
      f.fire('submit', { target: form, submitter: go })
      now += 900
      expect(script()).toBe(1)
      expect(f.of('action')[0]).toMatchObject({ prompt: '@details: what happened', label: 'Continue', part: { text: 'Continue' }, key: 'k' })
      expect(script()).toBe(1)
      // Enter in its field is a press too; a second later it is none.
      f.fire('keydown', { target: field, key: 'Enter' })
      expect(script()).toBe(2)
      f.fire('click', { target: go })
      now += 1001
      expect(script()).toBe(2)
      // The click the browser makes on the form's button for that Enter is no second press, nor is Enter held down.
      f.fire('keydown', { target: field, key: 'Enter' })
      expect(script()).toBe(3)
      f.fire('click', { target: go, detail: 0 })
      f.fire('keydown', { target: field, key: 'Enter', repeat: true })
      f.fire('click', { target: go, detail: 0 })
      f.fire('click', { target: own, detail: 0 })
      expect(script()).toBe(3)
      f.fire('keyup', { target: field, key: 'Enter' })
      // A button outside its form, tied to it, is its own too.
      const outside = Object.assign(new El('BUTTON', { form: 'f' }, 'Continue'), { tied: form })
      f.fire('click', { target: outside, detail: 0 })
      expect(script()).toBe(4)
      // A press that opened a mock itself is used up, and a mock still being drawn opens none.
      f.fire('click', { target: own })
      expect(script()).toBe(5)
      const streaming = fakeFrame({ final: false })
      streaming.fire('click', { target: go })
      streaming.fire('click', { target: next, isTrusted: false })
      expect(streaming.of('action')).toHaveLength(0)
    } finally { clock.mockRestore() }
  })

  test('the app takes a click or a link only with the key of the page it loaded', () => {
    expect(fromClick({ key: 'k1' }, 'k1')).toBe(true)
    expect(fromClick({ key: 'k2' }, 'k1')).toBe(false)
    expect(fromClick({}, 'k1')).toBe(false)
    expect(fromClick({ key: '' }, '')).toBe(false)
  })

  test('located leaves out a part scrolled outside the frame\'s view, and names it in away', () => {
    const shown = new El('BUTTON', {}, 'Save', { left: 10, top: 400, width: 80, height: 30 })
    const below = new El('BUTTON', {}, 'Delete', { left: 10, top: 900, width: 80, height: 30 })
    const above = new El('H2', {}, 'Title', { left: 10, top: -60, width: 80, height: 30 })
    const f = fakeFrame({ parts: [shown, below, above] })
    const anchors = [{ id: 1, text: 'Save', tag: 'button', nth: 0 }, { id: 2, text: 'Delete', tag: 'button', nth: 0 }, { id: 3, text: 'Title', tag: 'h2', nth: 0 }]
    f.fire('message', { source: f.parent, data: { uxwoz: 'locate', n: 4, anchors } })
    expect(f.of('located')).toEqual([{ uxwoz: 'located', n: 4, spots: [{ id: 1, x: 10, y: 400, w: 80, h: 30 }], away: [2, 3] }])
  })

  test('XWZ096: a heading as wide as the page is measured by its words, a button by its box', () => {
    const title = new El('H1', {}, 'Welcome', { left: 10, top: 40, width: 280, height: 30 }), save = new El('BUTTON', {}, 'Save', { left: 10, top: 90, width: 80, height: 30 })
    const f = fakeFrame({ parts: [title, save] })
    Object.assign(f.document, { createRange: () => ({ selectNodeContents() {}, getBoundingClientRect: () => ({ left: 10, top: 44, width: 90, height: 22 }) }) })
    f.fire('message', { source: f.parent, data: { uxwoz: 'locate', n: 1, anchors: [{ id: 't', text: 'Welcome', tag: 'h1', nth: 0 }, { id: 's', text: 'Save', tag: 'button', nth: 0 }] } })
    expect(f.of('located')).toEqual([{ uxwoz: 'located', n: 1, spots: [{ id: 't', x: 10, y: 40, w: 90, h: 30, room: 190 }, { id: 's', x: 10, y: 90, w: 80, h: 30 }], away: [] }])
  })

  test('XWZ096: the part asked to show is scrolled to before it is measured', () => {
    const below = new El('BUTTON', {}, 'Delete', { left: 10, top: 900, width: 80, height: 30 })
    Object.assign(below, { scrollIntoView() { below.rect = { ...below.rect, top: 235 } } })
    const f = fakeFrame({ parts: [below] }), anchors = [{ id: 'd', text: 'Delete', tag: 'button', nth: 0 }]
    f.fire('message', { source: f.parent, data: { uxwoz: 'locate', n: 1, anchors, show: '' } })
    f.fire('message', { source: f.parent, data: { uxwoz: 'locate', n: 2, anchors, show: 'd' } })
    expect(f.of('located')).toEqual([{ uxwoz: 'located', n: 1, spots: [], away: ['d'] }, { uxwoz: 'located', n: 2, spots: [{ id: 'd', x: 10, y: 235, w: 80, h: 30 }], away: [] }])
  })

  test('a press marks the page until the next key, so a pressed select has no ring (XWZ079)', () => {
    const f = fakeFrame()
    for (const key of ['keydown', 'keyup']) {
      f.fire('pointerdown', { target: f.page })
      expect(f.page.hasAttribute('data-pressed')).toBe(true)
      f.fire(key, { key: 'Tab', target: f.page })
      expect(f.page.hasAttribute('data-pressed')).toBe(false)
    }
  })

  test('the keys passed on: zoom keys, Esc and ⇧1, not ⇧2 or ⇧3', () => {
    const f = fakeFrame()
    const key = (code: string, key: string, extra: Record<string, unknown> = {}) => f.fire('keydown', { target: new El('BODY'), code, key, shiftKey: false, ...extra })
    key('Digit1', '!', { shiftKey: true }); key('Digit2', '@', { shiftKey: true }); key('Digit3', '#', { shiftKey: true })
    key('Escape', 'Escape'); key('Equal', '=', { metaKey: true })
    expect(f.of('key').map((m) => m.key)).toEqual(['!', 'Escape', '='])
  })
})

describe('a mock while it streams: only finished parts show', () => {
  test('a table, a list or a paragraph shows only once closed; a container shows its finished children', () => {
    expect(finishedParts('<h1>Sleep</h1><table><tr><th>Night</th><th>Hours</th></tr><tr><td>Mon</td><td>7')).toBe('<h1>Sleep</h1>')
    expect(finishedParts('<h1>Sleep</h1><table><tr><td>Mon</td></tr></table><ul><li>a</li>')).toBe('<h1>Sleep</h1><table><tr><td>Mon</td></tr></table>')
    expect(finishedParts('<p>Half a sent')).toBe('')
    expect(finishedParts('<section><article><h2>A</h2><p>one</p><p>tw')).toBe('<section><article><h2>A</h2><p>one</p></article></section>')
    expect(finishedParts('<section><article><h2>A</h2></article></section><div>')).toBe('<section><article><h2>A</h2></article></section>')
    // A container with nothing finished in it yet is not shown.
    expect(finishedParts('<h1>A</h1><section>\n  <article>\n')).toBe('<h1>A</h1>')
    expect(finishedParts('<h1 id="t">A</h1><butt')).toBe('<h1 id="t">A</h1>')
    expect(finishedParts('<svg viewBox="0 0 10 10"><rect width="5" height="5"/>')).toBe('')
  })

  test('a row of columns shows once finished: a new column would move the earlier ones', () => {
    const row = '<div class="grid"><article>One</article><article>Two</article>'
    expect(finishedParts(`<h1>A</h1>${row}`)).toBe('<h1>A</h1>')
    expect(finishedParts(`<h1>A</h1>${row}</div>`)).toBe(`<h1>A</h1>${row}</div>`)
    for (const attrs of ['role="group"', 'style="display: flex; gap: 8px"', 'style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr))"',
      'style="position:fixed;bottom:0"', 'data-component="tab-bar"', 'style="display:flex;flex-direction:column;justify-content:center"',
      'style="display:grid;grid-template-columns:1fr 1fr;align-items:center"']) {
      expect(finishedParts(`<p>x</p><div ${attrs}><button>A</button>`)).toBe('<p>x</p>')
    }
    // Fixed columns or a column of parts do not move what came before: their children show as they come.
    expect(finishedParts('<div style="display:grid;grid-template-columns:200px 1fr"><aside><h3>Menu</h3><p>a')).toBe('<div style="display:grid;grid-template-columns:200px 1fr"><aside><h3>Menu</h3></aside></div>')
    expect(finishedParts('<div style="display:flex;flex-direction:column"><p>a</p><p>b')).toBe('<div style="display:flex;flex-direction:column"><p>a</p></div>')
  })

  test('a script or a style mid-way stops there; a finished script is left out, a finished style kept', () => {
    expect(finishedParts('<h1>A</h1><script>const t = "<table>"; if (a < b) {')).toBe('<h1>A</h1>')
    expect(finishedParts('<h1>A</h1><script>const t = "<p>"</script><p>B</p>')).toBe('<h1>A</h1><p>B</p>')
    expect(finishedParts('<h1>A</h1><style>p { color: red')).toBe('<h1>A</h1>')
    expect(finishedParts('<style>p{color:red}</style><p>B</p>')).toBe('<style>p{color:red}</style><p>B</p>')
    expect(finishedParts('<title>Nights</title><meta name="idea" content="a > b"><h1>N</h1>')).toBe('<title>Nights</title><meta name="idea" content="a > b"><h1>N</h1>')
  })

  test('a line of inline parts and text shows only whole, once a block or its container\'s end follows', () => {
    // A taller button joining the line would drop the name before it.
    expect(finishedParts('<article><strong>Monstera</strong>\n<button>View plant</button>')).toBe('')
    expect(finishedParts('<article><strong>Monstera</strong>\n<button>View plant</button></article>')).toBe('<article><strong>Monstera</strong>\n<button>View plant</button></article>')
    expect(finishedParts('<div><small>Due</small> <span>3 days</span><p>Water')).toBe('<div><small>Due</small> <span>3 days</span></div>')
    expect(finishedParts('<form><label>Name <input name="n"></label><label>Mail')).toBe('')
    expect(finishedParts('<form><label>Name <input name="n"></label><hr>')).toBe('<form><label>Name <input name="n"></label><hr></form>')
    expect(finishedParts('<section><h2>A</h2>Some <em>text</em> here<section>')).toBe('<section><h2>A</h2>Some <em>text</em> here</section>')
  })

  test('text outside elements shows with its line; a lone < is text', () => {
    expect(finishedParts('<div>Hello <b>wor')).toBe('')
    expect(finishedParts('<div>Hello <b>world</b><p>x')).toBe('<div>Hello <b>world</b></div>')
    expect(finishedParts('<div>Hello there')).toBe('')
    expect(finishedParts('<div>1 < 2 <br></div>')).toBe('<div>1 < 2 <br></div>')
    expect(finishedParts('<div><!-- note --><p>A</p><!-- unfin')).toBe('<div><p>A</p></div>')
    expect(finishedParts('<section><p>A</p></section ')).toBe('<section><p>A</p></section>')
  })

  test('end tags HTML lets a writer leave out end where the parser ends them', () => {
    // A block ends an open <p>; the rest goes on showing.
    expect(finishedParts('<main><p>Intro<section><h2>A</h2></section><section><p>b')).toBe('<main><p>Intro</p><section><h2>A</h2></section></main>')
    expect(finishedParts('<div><p>One<p>Two</div>')).toBe('<div><p>One</p><p>Two</p></div>')
    expect(finishedParts('<div><p>One <b>bold<div>x</div>')).toBe('<div><p>One <b>bold</p><div>x</div></div>')
    expect(finishedParts('<p>Still writ')).toBe('')
    expect(finishedParts('<p>One <span')).toBe('')
    // In a container: a list item, a row, a cell end at the next of their kind or the parent's end.
    expect(finishedParts('<div><li>a<li>b</div>')).toBe('<div><li>a</li><li>b</li></div>')
    expect(finishedParts('<div><option>x<option>y')).toBe('<div><option>x</option></div>')
    // In a table or a list the table's or list's own end tag still decides.
    expect(finishedParts('<table><tr><td>1<td>2<tr><td>3</table><h2>B')).toBe('<table><tr><td>1<td>2<tr><td>3</table>')
    expect(finishedParts('<ul><li>a<li>b')).toBe('')
  })

  test('nothing that runs a script reaches a streaming frame, a pasted component\'s included', () => {
    expect(finishedParts('<div><img src=x onerror="go()"><p>a</p></div>')).toContain('onerror') // finishedParts keeps markup…
    expect(inert('<div><img src=x onerror="go()"><p onclick=\'a()\' class="c">a</p><svg onload=go() /></div>')).toBe('<div><img src=x><p class="c">a</p><svg/></div>')
    expect(inert('<h1>A</h1><nav><script>steal()</script><a href="#">B</a></nav>')).toBe('<h1>A</h1><nav><a href="#">B</a></nav>')
    expect(inert('<p>x</p><script>half')).toBe('<p>x</p>')
    expect(inert('<iframe title="t" srcdoc="&lt;script&gt;go()&lt;/script&gt;"></iframe>')).toBe('<iframe title="t"></iframe>')
    expect(inert('<button data-action="@one" aria-label="Done">Done</button>')).toBe('<button data-action="@one" aria-label="Done">Done</button>')
  })

  test('each longer reply gives the same parts or more, and the whole reply all of it but its script', () => {
    const whole = '<title>T</title><header><h1>Nights</h1><nav><a data-action="back">Back</a></nav></header><main><section><table><tr><td>1</td></tr></table><div style="display:flex"><button>A</button><button>B</button></div></section></main><script>go()</script>'
    let before = ''
    for (let n = 0; n <= whole.length; n++) {
      const now = finishedParts(whole.slice(0, n))
      // What showed before is still there: only parts are added (the closers aside).
      expect(now.startsWith(before.replace(/(<\/[a-z]+>)+$/, ''))).toBe(true)
      before = now
    }
    expect(before).toBe(whole.replace('<script>go()</script>', ''))
  })
})

// A small DOM for growInto: elements with attributes, and text.
class N {
  childNodes: N[] = []
  parent: N | null = null
  constructor(public nodeType: number, public nodeName: string, public data?: string, public attrs: Record<string, string> = {}) {}
  getAttributeNames() { return Object.keys(this.attrs) }
  getAttribute(n: string) { return this.attrs[n] ?? null }
  setAttribute(n: string, v: string) { this.attrs[n] = v }
  removeAttribute(n: string) { delete this.attrs[n] }
  append(n: N) { n.remove(); n.parent = this; this.childNodes.push(n) }
  remove() { if (this.parent) this.parent.childNodes.splice(this.parent.childNodes.indexOf(this), 1); this.parent = null }
  cloneNode(): N { const c = new N(this.nodeType, this.nodeName, this.data, { ...this.attrs }); for (const k of this.childNodes) c.append(k.cloneNode()); return c }
}
const tree = (tag: string, attrs: Record<string, string>, ...kids: (N | string)[]) => {
  const n = new N(1, tag.toUpperCase(), undefined, attrs)
  for (const k of kids) n.append(typeof k === 'string' ? new N(3, '#text', k) : k)
  return n
}

describe('a streaming page grows in place', () => {
  test('nodes already shown are kept; new ones are added; a changed one is replaced from there on', () => {
    const h1 = tree('h1', {}, 'Nights'), sec = tree('section', {}, tree('p', {}, 'one'))
    const main = tree('main', {}, h1, sec)
    const p1 = sec.childNodes[0]!
    let was = main.cloneNode()
    const now = tree('main', {}, tree('h1', {}, 'Nights'), tree('section', {}, tree('p', {}, 'one'), tree('p', {}, 'two')), tree('table', {}))
    growInto(main, was, now)
    was = now
    expect(main.childNodes[0]).toBe(h1)
    expect(main.childNodes[1]).toBe(sec)
    expect(sec.childNodes[0]).toBe(p1)
    expect(sec.childNodes.map((n) => n.childNodes[0]!.data)).toEqual(['one', 'two'])
    expect(main.childNodes.map((n) => n.nodeName)).toEqual(['H1', 'SECTION', 'TABLE'])
    expect(now.childNodes).toHaveLength(3) // copies were added: the source stays whole for the next step
    // Another attribute is another element.
    growInto(main, was, tree('main', {}, tree('h1', { id: 'x' }, 'Nights')))
    expect(main.childNodes).toHaveLength(1)
    expect(main.childNodes[0]).not.toBe(h1)
  })

  test('a part the person changed while it streams stays as they left it: sources are compared, not the page', () => {
    const details = tree('details', {}, tree('summary', {}, 'More'), tree('p', {}, 'x'))
    const main = tree('main', {}, details)
    const was = main.cloneNode()
    details.attrs.open = '' // opened by the person
    growInto(main, was, tree('main', {}, tree('details', {}, tree('summary', {}, 'More'), tree('p', {}, 'x')), tree('p', {}, 'next')))
    expect(main.childNodes[0]).toBe(details)
    expect(details.attrs).toEqual({ open: '' })
    expect(main.childNodes.map((n) => n.nodeName)).toEqual(['DETAILS', 'P'])
  })

  test('the frame grows its page on a stream message from its parent only, and only while it streams', () => {
    const run = (final: boolean, from: 'parent' | 'other') => {
      const main = Object.assign(tree('main', {}, tree('h1', {}, 'A')), { querySelectorAll: () => [], style: {} })
      const h1 = main.childNodes[0]
      const script = framePage('', '', final).match(/<script>([\s\S]*?)<\/script>/)![1]!
      const on: Record<string, ((e: object) => void)[]> = {}
      const add = (n: string, f: (e: object) => void) => { (on[n] ??= []).push(f) }
      const parent = { postMessage: () => {} }
      const parsed = (h: string) => (h === '<h1>A</h1><p>B</p>' ? tree('x', {}, tree('h1', {}, 'A'), tree('p', {}, 'B')) : tree('x', {}))
      const document = {
        addEventListener: add, querySelector: (s: string) => (s === 'body > main' ? main : null), querySelectorAll: () => [], documentElement: { clientWidth: 300, clientHeight: 500 },
        createElement: () => ({ content: tree('x', {}), set innerHTML(h: string) { this.content = parsed(h) } }),
      }
      new Function('addEventListener', 'window', 'document', 'parent', 'navigator', 'getComputedStyle', 'requestAnimationFrame', 'ResizeObserver', 'innerWidth', 'innerHeight', 'Element', 'EventTarget', script)(
        add, { addEventListener: add }, document, parent, {}, () => ({}), (f: () => void) => f(), class { observe() {} }, 300, 500, N, class { addEventListener() {} })
      for (const f of on.message ?? []) f({ source: from === 'parent' ? parent : {}, data: { uxwoz: 'stream', html: '<h1>A</h1><p>B</p>' } })
      return { kept: main.childNodes[0] === h1, tags: main.childNodes.map((n) => n.nodeName) }
    }
    expect(run(false, 'parent')).toEqual({ kept: true, tags: ['H1', 'P'] })
    expect(run(false, 'other').tags).toEqual(['H1'])
    expect(run(true, 'parent').tags).toEqual(['H1'])
  })
})
