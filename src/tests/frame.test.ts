import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fromClick } from '../packages/web/src/canvas.ts'
import { DEVICES, FRAME_SANDBOX, SEED_RULES, SYSTEM_PROMPT, extractFragment, finishedParts, framePage, glued, growInto, readReply, hasVisibleText, inert, scrollsFirst, swipeStep, type Swipe } from '@uxwoz/core'

describe('the wheel over a screen', () => {
  const rail = { overflowX: 'auto', overflowY: 'hidden', scrollLeft: 0, scrollTop: 0, scrollWidth: 900, scrollHeight: 200, clientWidth: 340, clientHeight: 200 }
  const plain = { overflowX: 'visible', overflowY: 'visible', scrollLeft: 0, scrollTop: 0, scrollWidth: 340, scrollHeight: 900, clientWidth: 340, clientHeight: 900 }

  test('a sideways card rail takes a sideways swipe while it has room that way, then the canvas moves', () => {
    expect(scrollsFirst([plain, rail, plain], 30, 2)).toBe(true)
    expect(scrollsFirst([rail], -30, 0)).toBe(false) // at its start already
    expect(scrollsFirst([{ ...rail, scrollLeft: 200 }], -30, 0)).toBe(true)
    expect(scrollsFirst([{ ...rail, scrollLeft: 560 }], 30, 0)).toBe(false) // at its end
  })

  test('an up or down scroll over the rail, or over a part that cannot scroll, moves the canvas', () => {
    expect(scrollsFirst([rail], 2, 40)).toBe(false)
    expect(scrollsFirst([plain], 0, 40)).toBe(false)
    expect(scrollsFirst([], 30, 0)).toBe(false)
    expect(scrollsFirst([{ ...plain, overflowY: 'auto', clientHeight: 300 }], 0, 40)).toBe(true)
  })

  test('the rule goes into the frame whole, and the frame\'s script still parses', () => {
    const script = framePage('', '', true).match(/<script>([\s\S]*?)<\/script>/)![1]!
    expect(() => new Function(script)).not.toThrow()
    const rule = script.match(/const scrollsFirst = ([\s\S]*?)\n {2}const chain/)![1]!
    const run = new Function(`return (${rule})`)() as typeof scrollsFirst
    expect(run([{ ...rail, scrollLeft: 200 }], -30, 0)).toBe(true)
    expect(run([rail], 0, 30)).toBe(false)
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

  test('the step goes into the frame whole', () => {
    const script = framePage('', '', true).match(/<script>([\s\S]*?)<\/script>/)![1]!
    const rule = script.match(/const swipeStep = ([\s\S]*?)\n {2}let pinch/)![1]!
    const run = new Function(`return (${rule})`)() as typeof swipeStep
    expect(run(start(0, 0), 0, -10, () => false)).toEqual({ dx: 0, dy: 10 })
  })
})

describe('a part glued to the window (XWZ031)', () => {
  // A phone frame, 360 × 500, side space 16.
  const W = 360, H = 500, side = 16
  const part = (x: number, y: number, w: number, h: number, pad = 0, seen = true) => ({ x, y, w, h, padL: pad, padR: pad, seen })
  test('a bar glued to the bottom: the page keeps its height free at the end, its content keeps the side space', () => {
    expect(glued([part(0, 444, 360, 56)], W, H, side)).toEqual({ top: 0, bottom: 56, pads: [{ left: 16, right: 16 }] })
    // A bar with side padding of its own needs none more.
    expect(glued([part(0, 444, 360, 56, 20)], W, H, side).pads).toEqual([{ left: 0, right: 0 }])
  })
  test('a bar glued to the top: the page keeps its height free at the start', () => {
    expect(glued([part(0, 0, 360, 48, 8)], W, H, side)).toEqual({ top: 48, bottom: 0, pads: [{ left: 8, right: 8 }] })
  })
  test('a floating button is left exactly as drawn: it touches no edge and does not reach both sides', () => {
    expect(glued([part(296, 436, 56, 56, 0)], W, H, side)).toEqual({ top: 0, bottom: 0, pads: [{ left: 0, right: 0 }] })
    // One on the bottom edge gets room, still no padding.
    expect(glued([part(296, 444, 56, 56, 0)], W, H, side)).toEqual({ top: 0, bottom: 56, pads: [{ left: 0, right: 0 }] })
  })
  test('a mock with none: nothing changes; a centred dialog, a hidden toast, a sheet, a part off screen get nothing', () => {
    expect(glued([], W, H, side)).toEqual({ top: 0, bottom: 0, pads: [] })
    const g = glued([part(30, 100, 300, 200), part(0, 420, 360, 80, 0, false), part(0, 100, 360, 400), part(-300, 0, 280, 100), part(0, 0, 0, 0)], W, H, side)
    expect(g).toEqual({ top: 0, bottom: 0, pads: [0, 1, 2, 3, 4].map(() => ({ left: 0, right: 0 })) })
  })
  test('both at once: a top bar and a bottom bar each keep their own room', () => {
    expect(glued([part(0, 0, 360, 40, 16), part(0, 440, 360, 60, 16)], W, H, side)).toMatchObject({ top: 40, bottom: 60 })
  })
  test('the frame runs the same rule, as source, and leaves a component\'s card alone', () => {
    const script = framePage('', '', true).match(/<script>([\s\S]*?)<\/script>/)![1]!
    expect(script).toContain("getComputedStyle(el).position === 'fixed'")
    expect(script).toContain("seen: s.visibility !== 'hidden'")
    expect(script).toContain('if (!m || natural) return')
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

  test('the rule lines the first screen writes before its HTML are no part of it, inside a fence too (XWZ031)', () => {
    const rules = 'rule tab-bar: The main screens are buttons along the bottom of every screen.\nrule plain-words: Short everyday words.\n'
    expect(extractFragment(`${rules}<title>Home</title><h1>Hi</h1>`)).toBe('<title>Home</title><h1>Hi</h1>')
    expect(extractFragment(`${rules}\n<main><h1>Hi</h1></main>`)).toBe('<main><h1>Hi</h1></main>')
    expect(extractFragment(`\`\`\`html\n${rules}<title>Home</title><h1>Hi</h1>\n\`\`\``)).toBe('<title>Home</title><h1>Hi</h1>')
    expect(extractFragment(`${rules}\`\`\`html\n<title>Home</title><h1>Hi</h1>\n\`\`\``)).toBe('<title>Home</title><h1>Hi</h1>')
    expect(extractFragment(rules)).toBe('') // only rules so far: nothing to show
  })

  test('rule lines: \\r\\n line ends, after the title and meta, in a fence of their own, on one line with the HTML (XWZ031)', () => {
    const r = (raw: string) => readReply(raw)
    expect(r('rule a-b: One.\r\nrule c: Two.\r\n<title>H</title>\r\n<h1>x</h1>')).toMatchObject({ rules: [{ id: 'a-b', text: 'One.' }, { id: 'c', text: 'Two.' }] })
    expect(r('<title>H</title>\n<meta name="idea" content="i">\nrule a: One.\nrule b: Two.\n<h1>x</h1>\n<p>rule c: not one</p>'))
      .toEqual({ html: '<title>H</title>\n<meta name="idea" content="i"><h1>x</h1>\n<p>rule c: not one</p>', rules: [{ id: 'a', text: 'One.' }, { id: 'b', text: 'Two.' }] })
    expect(r('```\nrule a: One.\n```\n```html\n<title>H</title><h1>x</h1>\n```')).toEqual({ html: '<title>H</title><h1>x</h1>', rules: [{ id: 'a', text: 'One.' }] })
    expect(r('rule a: One.\n```html\n<title>H</title><h1>x</h1>\n```')).toEqual({ html: '<title>H</title><h1>x</h1>', rules: [{ id: 'a', text: 'One.' }] })
    expect(r('rule nav: a bar. <title>H</title><h1>x</h1>')).toEqual({ html: '<title>H</title><h1>x</h1>', rules: [{ id: 'nav', text: 'a bar.' }] })
    expect(r('rule nav: a bar. <main><h1>x</h1></main>').html).toBe('<main><h1>x</h1></main>')
    // A fenced reply with no tag at a line's start shows as it did before.
    expect(extractFragment('```html\nHello <b>x</b>\n```')).toBe('Hello <b>x</b>')
  })

  test('mid-stream the words are never shown and the start never moves', () => {
    for (const reply of ['rule tab-bar: The main screens are buttons along the bottom.\nrule words: Short words.\n<title>Home</title><p>a</p>',
      '```html\nrule a-b: One main button.\n<title>Home</title><p>a</p>',"Here's a layout using <article> cards:\n<title>Home</title><h1>Hi</h1>", 'Sure: <title>Home</title><p>a</p>',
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
    // Only a component's card in its box measures its natural widths.
    expect([framePage('', '', true), framePage('', '', true, 'k', true)].map((p) => p.includes('const natural = true'))).toEqual([false, true])
    // While it streams it is not measured (it keeps its width); the scrollbar's room is added.
    expect(framePage('', '', true, 'k', true)).toContain("if (!natural || !final || !m) return {}")
    expect(framePage('', '', true, 'k', true)).toContain('innerWidth - document.documentElement.clientWidth')
    expect(framePage('', '', true, 'k', true)).toContain('return { min, max, h }')
    expect(FRAME_SANDBOX).toBe('allow-scripts allow-forms')
  })
})

test('the frame script reports the clicked control by its own words', () => {
  // Runs the bootstrap script's label helper as the browser would see it after template escaping.
  const script = framePage('', '', true).match(/<script>([\s\S]*?)<\/script>/)![1]!
  const helper = script.match(/const labelOf = (\(el\) => [^\n]*)/)![1]!
  const labelOf = new Function(`return ${helper}`)() as (el: unknown) => string
  const el = { getAttribute: () => null, textContent: '  View   past orders ', value: '' }
  expect(labelOf(el)).toBe('View past orders')
})

test('spec/prompt-screen.md holds the exact system prompt the app sends, and it holds the manual verbatim', () => {
  const spec = readFileSync(resolve(import.meta.dir, '../../spec/prompt-screen.md'), 'utf8')
  const block = spec.match(/```text\n([\s\S]*?)\n```/)?.[1]
  expect(block).toBe(SYSTEM_PROMPT)
  // A manual edit fails here until the manual is copied into the prompt (and the cassettes recorded).
  const manual = readFileSync(resolve(import.meta.dir, '../../process/plans/2026-11-06-canvas-manual.md'), 'utf8').trim()
  expect(SYSTEM_PROMPT.startsWith(`${manual}\n\n`)).toBe(true)
  // The first screen's seed of rules (XWZ031) is copied there too.
  expect(spec).toContain(`\`\`\`text\n${SEED_RULES}\n\`\`\``)
})

test('the frame script parses, and finds a part again by its words, its tag and its place among equals', () => {
  const script = framePage('', '', true).match(/<script>([\s\S]*?)<\/script>/)![1]!
  expect(() => new Function(script)).not.toThrow()
  for (const s of ["uxwoz: 'located'", "uxwoz: 'part'", "d.uxwoz === 'locate'", 'd.off', 'describe(el))', "uxwoz: 'located', n: d.n"]) expect(script).toContain(s)
  // The matching helpers as the browser sees them, run against fake elements.
  const lines = ['labelOf', 'PARTS', 'textOf'].map((n) => script.match(new RegExp(`const ${n} = [^\\n]*`))![0])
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

test('a part\'s words keep a space between its elements, and an anchor from when they ran together still matches', () => {
  const script = framePage('', '', true).match(/<script>([\s\S]*?)<\/script>/)![1]!
  const lines = ['labelOf', 'PARTS', 'textOf'].map((n) => script.match(new RegExp(`const ${n} = [^\\n]*`))![0])
  const find = script.match(/const find = [\s\S]*?\n {2}\}\n/)![0]
  const run = new Function(`${lines.join('\n')}\n${find}\nreturn { find, labelOf }`)() as { find: (q: (s: string) => unknown[], a: object) => unknown; labelOf: (el: unknown) => string }
  const text = (t: string) => ({ nodeType: 3, childNodes: [], textContent: t })
  const cell = (t: string) => ({ nodeType: 1, childNodes: [text(t)], textContent: t })
  const row = { nodeType: 1, tagName: 'TR', getAttribute: () => null, childNodes: [cell('Desk 1'), { nodeType: 8, childNodes: [], textContent: 'note' }, cell('Desk 2')], textContent: 'Desk 1Desk 2' }
  expect(run.labelOf(row)).toBe('Desk 1 Desk 2')
  expect(run.find((s) => (s === 'tr' ? [row] : []), { text: 'Desk 1Desk 2', tag: 'tr', nth: 0 })).toBe(row)
})

// The frame's script run against a small fake page: its listeners are called as the browser would call them.
type Msg = Record<string, unknown> & { uxwoz: string }
class El {
  parentElement: El | null = null
  style: Record<string, string> = {}
  childNodes: unknown[] = []
  scrollLeft = 0; scrollTop = 0; scrollWidth = 300; scrollHeight = 100; clientWidth = 300; clientHeight = 100
  constructor(public tagName: string, public attrs: Record<string, string> = {}, public textContent = '', public rect = { left: 0, top: 0, width: 50, height: 20 }) {}
  getAttribute(n: string) { return this.attrs[n] ?? null }
  hasAttribute(n: string) { return n in this.attrs }
  getBoundingClientRect() { const r = this.rect; return { ...r, right: r.left + r.width, bottom: r.top + r.height } }
  /** The selectors the frame's script asks for: a[href], [data-action], tag lists, and its submit controls. */
  matches(sel: string): boolean {
    if (sel === 'a[href]') return this.tagName === 'A' && 'href' in this.attrs
    if (sel === '[data-action]') return 'data-action' in this.attrs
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
function fakeFrame(opts: { final?: boolean; page?: Partial<El>; parts?: El[]; active?: boolean; key?: string; navigator?: object } = {}) {
  const script = framePage('', '', opts.final ?? true, opts.key).match(/<script>([\s\S]*?)<\/script>/)![1]!
  const sent: Msg[] = [], on: Record<string, ((e: object) => void)[]> = {}
  const add = (n: string, f: (e: object) => void) => { (on[n] ??= []).push(f) }
  const parent = { postMessage: (m: Msg) => sent.push(m) }
  const html = new El('HTML'), body = new El('BODY')
  const page = Object.assign(html, { scrollHeight: 500, clientHeight: 500 }, opts.page)
  const parts = opts.parts ?? []
  const document = {
    scrollingElement: page, documentElement: html, body, addEventListener: add,
    querySelector: () => null,
    querySelectorAll: (sel: string) => parts.filter((p) => sel.includes(',') || p.tagName.toLowerCase() === sel),
  }
  const style = (e: El) => ({ overflowX: e.style.overflowX ?? 'visible', overflowY: e.style.overflowY ?? 'visible' })
  new Function('addEventListener', 'window', 'document', 'parent', 'navigator', 'getComputedStyle', 'requestAnimationFrame', 'ResizeObserver', 'innerWidth', 'innerHeight', 'Element', script)(
    add, { addEventListener: add }, document, parent, opts.navigator ?? { userActivation: { isActive: opts.active ?? true } }, style, (f: () => void) => f(),
    class { observe() {} }, 300, 500, El)
  const fire = (n: string, e: Record<string, unknown> = {}) => {
    const ev = { isTrusted: true, defaultPrevented: false, stopped: false, preventDefault() { this.defaultPrevented = true }, stopImmediatePropagation() { this.stopped = true }, ...e }
    for (const f of on[n] ?? []) { if (ev.stopped) break; f(ev) }
    return ev
  }
  return { sent, fire, page, parent, of: (k: string) => sent.filter((m) => m.uxwoz === k) }
}

describe('a mock scrolls inside its frame', () => {
  test('the frame fills its size and scrolls: no vh fix, no size report, no one-finger pan', () => {
    const doc = framePage('<h1>Hi</h1>', '', true)
    expect(doc).not.toContain('overflow: hidden')
    expect(doc).toContain('body > main { min-height: 100vh; }')
    for (const gone of ["uxwoz: 'size'", "'pan'", 'vhToPx', 'dragOwner']) expect(doc).not.toContain(gone)
    expect(DEVICES.phone.height).toBe(844)
  })

  test('scroll says, at load and as it scrolls, whether content lies above or below the frame', () => {
    const f = fakeFrame({ page: { scrollHeight: 1200, clientHeight: 500 } })
    f.fire('load')
    expect(f.of('scroll')).toEqual([{ uxwoz: 'scroll', above: false, below: true }])
    f.fire('load')
    expect(f.of('scroll')).toHaveLength(1) // nothing changed: nothing sent
    f.page.scrollTop = 300; f.fire('scroll')
    f.page.scrollTop = 700; f.fire('scroll')
    expect(f.of('scroll').slice(1)).toEqual([{ uxwoz: 'scroll', above: true, below: true }, { uxwoz: 'scroll', above: true, below: false }])
    const short = fakeFrame()
    short.fire('load')
    expect(short.of('scroll')).toEqual([{ uxwoz: 'scroll', above: false, below: false }])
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

  test('only a real click opens a mock: a mock\'s script can neither fake one nor read the key the app asks for', () => {
    const f = fakeFrame({ key: 'k1' })
    const go = new El('BUTTON', { 'data-action': '@stats: this week' }, 'Stats')
    f.fire('click', { target: go })
    expect(f.of('action')).toEqual([{ uxwoz: 'action', prompt: '@stats: this week', label: 'Stats', part: expect.anything(), key: 'k1' }])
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

  test('a form opens its mock only on a submit right after a real press on its own button or Enter in its field', () => {
    const f = fakeFrame({ key: 'k' })
    const form = Object.assign(new El('FORM', { 'data-action': '@results: matching trips' }), { querySelector: () => go })
    const field = new El('INPUT', { type: 'text' }), go = new El('BUTTON', {}, 'Search'), other = new El('FORM')
    const other_go = new El('BUTTON', {}, 'Other')
    field.parentElement = form; go.parentElement = form; other_go.parentElement = other
    // A script's requestSubmit() after a real click elsewhere: a trusted submit, but no press on this form.
    f.fire('click', { target: other_go })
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
    expect(f.of('located')).toEqual([{ uxwoz: 'located', n: 4, spots: [{ id: 1, x: 10, y: 400, w: 80, h: 30, side: 'tr' }], away: [2, 3] }])
  })

  // The frame is 300 × 500. A part's spot names the corner its pin sits on.
  const sides = (parts: El[], anchors: { id: number; text: string; tag: string; nth: number }[]) => {
    const f = fakeFrame({ parts })
    f.fire('message', { source: f.parent, data: { uxwoz: 'locate', n: 1, anchors } })
    return Object.fromEntries((f.of('located')[0]!.spots as { id: number; side: string }[]).map((s) => [s.id, s.side]))
  }
  const at = (tag: string, text: string, left: number, top: number, width: number, height: number) => new El(tag, {}, text, { left, top, width, height })

  test('XWZ025: the pin for Settings, right of Add a habit, takes Settings\' top right, not a corner on the button', () => {
    const add = at('BUTTON', 'Add a habit', 40, 300, 100, 34), settings = at('A', 'Settings', 144, 306, 70, 22)
    expect(sides([add, settings], [{ id: 1, text: 'Add a habit', tag: 'button', nth: 0 }, { id: 2, text: 'Settings', tag: 'a', nth: 0 }]))
      .toEqual({ 1: 'tl', 2: 'tr' })
  })

  test('XWZ025: a part in each corner of the mock gets the corner that keeps its pin inside the mock', () => {
    const parts = [at('H1', 'A', 0, 0, 60, 20), at('H2', 'B', 240, 0, 60, 20), at('H3', 'C', 0, 480, 60, 20), at('H4', 'D', 240, 480, 60, 20)]
    expect(sides(parts, ['h1', 'h2', 'h3', 'h4'].map((tag, i) => ({ id: i + 1, text: 'ABCD'[i]!, tag, nth: 0 }))))
      .toEqual({ 1: 'br', 2: 'bl', 3: 'tr', 4: 'tl' })
  })

  test('XWZ025: all four corners taken by other parts: top left', () => {
    const mid = at('BUTTON', 'Go', 100, 200, 60, 30)
    const round = [at('P', 'a', 70, 170, 40, 40), at('P', 'b', 150, 170, 40, 40), at('P', 'c', 70, 220, 40, 40), at('P', 'd', 150, 220, 40, 40)]
    expect(sides([mid, ...round], [{ id: 1, text: 'Go', tag: 'button', nth: 0 }])).toEqual({ 1: 'tl' })
    // Take one away: the pin goes there.
    expect(sides([mid, ...round.slice(0, 3)], [{ id: 1, text: 'Go', tag: 'button', nth: 0 }])).toEqual({ 1: 'br' })
  })

  test('XWZ025: a pin that only grazes a part (a row 3 px above with the same left edge) or the mock\'s edge keeps top left', () => {
    const row = at('LI', 'Stretch', 40, 60, 200, 37), add = at('BUTTON', 'Add a habit', 40, 100, 80, 30)
    expect(sides([row, add], [{ id: 1, text: 'Add a habit', tag: 'button', nth: 0 }])).toEqual({ 1: 'tl' })
    // The demo's button, 16 px from the mock's left edge: its pin pokes 4 px past it, still top left.
    expect(sides([at('BUTTON', 'Add a habit', 16, 300, 100, 44)], [{ id: 1, text: 'Add a habit', tag: 'button', nth: 0 }])).toEqual({ 1: 'tl' })
    // A row that reaches well left of the part is covered, and its top right too: bottom left.
    expect(sides([at('LI', 'Stretch', 10, 60, 230, 37), add], [{ id: 1, text: 'Add a habit', tag: 'button', nth: 0 }])).toEqual({ 1: 'bl' })
  })

  test('XWZ025: nested parts sharing a corner (a row and its first cell): the cell\'s pin leaves the row\'s pin alone', () => {
    const row = at('LI', 'Water Details', 40, 100, 200, 40), cell = at('A', 'Water', 40, 100, 50, 40)
    cell.parentElement = row
    expect(sides([row, cell], [{ id: 1, text: 'Water Details', tag: 'li', nth: 0 }, { id: 2, text: 'Water', tag: 'a', nth: 0 }]))
      .toEqual({ 1: 'tl', 2: 'tr' })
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
      new Function('addEventListener', 'window', 'document', 'parent', 'navigator', 'getComputedStyle', 'requestAnimationFrame', 'ResizeObserver', 'innerWidth', 'innerHeight', 'Element', script)(
        add, { addEventListener: add }, document, parent, {}, () => ({}), (f: () => void) => f(), class { observe() {} }, 300, 500, N)
      for (const f of on.message ?? []) f({ source: from === 'parent' ? parent : {}, data: { uxwoz: 'stream', html: '<h1>A</h1><p>B</p>' } })
      return { kept: main.childNodes[0] === h1, tags: main.childNodes.map((n) => n.nodeName) }
    }
    expect(run(false, 'parent')).toEqual({ kept: true, tags: ['H1', 'P'] })
    expect(run(false, 'other').tags).toEqual(['H1'])
    expect(run(true, 'parent').tags).toEqual(['H1'])
  })
})
