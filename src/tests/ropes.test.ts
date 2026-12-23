// The canvas worked out with no page: rows of equal height, the 100% scale, where a glide ends, and the ropes.
import { describe, expect, test } from 'bun:test'
import { BOX_MAX_W, BUTTONS_H, buttonsAt, fitted, NAME_H, READABLE, ROPE_SHOW, STRIP, backInView, boxHundred, boxWidth, curve, edges, fingersAt, frameOf, glideAt, glideZoom, headH, holdPoint, hundred, keepShown, landing, pinchPoint, placeTree, rope, sizeOf, slackCap, touchStep, wheelZoom } from '../packages/web/src/canvas.ts'

describe('two fingers over a mock (pinchPoint)', () => {
  test('the first step is put on the window by the frame; later steps by the screen, whatever the frame did since', () => {
    // The frame at (50, 100), shown at 2×: fingers at (10, 20) in it are (70, 140) on the window, (170, 340) on the screen.
    const first = pinchPoint({ x: 10, y: 20, d: 30, sx: 170, sy: 340, sd: 60 }, { left: 50, top: 100 }, 2, null)
    expect(first).toEqual({ x: 70, y: 140, d: 60, offset: { x: 100, y: 200 } })
    // The canvas has zoomed and moved the frame since; the frame's own points are stale, the screen's are not.
    const next = pinchPoint({ x: 99, y: 99, d: 99, sx: 180, sy: 330, sd: 66 }, { left: -400, top: -900 }, 3, first.offset)
    expect(next).toEqual({ x: 80, y: 130, d: 66, offset: { x: 100, y: 200 } })
    // A frame that sends no screen points is put on the window by its rect every step.
    expect(pinchPoint({ x: 10, y: 20, d: 30 }, { left: 50, top: 100 }, 2, { x: 1, y: 1 })).toEqual({ x: 70, y: 140, d: 60, offset: null })
  })
})

const small = sizeOf('small-phone'), laptop = sizeOf('laptop')

describe('rows', () => {
  // Home, two children, one of them with two children of its own, and a mock whose parent is not here.
  const nodes = [
    { key: 'home', parent: null }, { key: 'a', parent: 'home' }, { key: 'b', parent: 'home' },
    { key: 'a1', parent: 'a' }, { key: 'a2', parent: 'a' }, { key: 'lost', parent: 'gone' },
  ]

  for (const z of [0.3, 1, 1.5]) {
    test(`every row is as tall as the others, every mock the project's size, at ${z * 100}%`, () => {
      const p = placeTree(nodes, small, z)
      const ys = p.rows.map((row) => p.cards.get(row[0]!)!.y)
      for (const [k, b] of p.cards) expect([k, b.w, b.h]).toEqual([k, small.w, small.h])
      p.rows.forEach((row, d) => { for (const k of row) expect(p.cards.get(k)!.y).toBe(ys[d]!) })
      const pitch = ys[1]! - ys[0]!
      for (let d = 1; d < ys.length; d++) expect(ys[d]! - ys[d - 1]!).toBeCloseTo(pitch)
      // The names and the buttons fit in a row's room, the next row's names below them.
      expect(pitch).toBeGreaterThan(headH(z) + small.h + BUTTONS_H)
    })
  }

  test('a first child hangs below its parent, a second beside it; a parent never moves for its children', () => {
    const p = placeTree(nodes, small, 1)
    const at = (k: string) => p.cards.get(k)!
    expect(at('a').x).toBe(at('home').x)
    expect(at('a1').x).toBe(at('a').x)
    expect(at('b').x).toBeGreaterThan(at('a').x + small.w)
    expect(at('a2').x).toBeGreaterThan(at('a1').x)
    // A mock whose parent is not here is a root of its own, in the top row.
    expect(p.rows[0]).toEqual(['home', 'lost'])
  })

  test('the boxes stand right of Home in its row, and a child of Home that does not fit below it goes right, under them', () => {
    const p = placeTree(nodes, small, 1, 900)
    expect(p.side!.y).toBe(p.cards.get('home')!.y)
    expect(p.side!.x).toBeGreaterThan(p.cards.get('home')!.x + small.w)
    expect(p.cards.get('lost')!.x).toBeGreaterThan(p.side!.x + 900)
  })
})

describe('boxes', () => {
  test('a box is as wide as the project\'s mock, at most 520 px', () => {
    expect([sizeOf('small-phone'), sizeOf('large-phone'), sizeOf('phone'), laptop, sizeOf('monitor'), sizeOf()].map((m) => boxWidth(m.w)))
      .toEqual([360, 412, 390, BOX_MAX_W, BOX_MAX_W, BOX_MAX_W])
  })

  test('boxes taller than Home push the rows below down, and the ropes bend only below the boxes\' buttons', () => {
    const nodes = [{ key: 'h', parent: null }, { key: 'h1', parent: 'h' }, { key: 'h2', parent: 'h' }, { key: 'h3', parent: 'h' }, { key: 'h11', parent: 'h1' }]
    const flat = placeTree(nodes, small, 1, 1800), tall = placeTree(nodes, small, 1, 1800, 600, small.h + 60)
    const drop = (k: string) => tall.cards.get(k)!.y - flat.cards.get(k)!.y
    expect([drop('h'), drop('h1'), drop('h2'), drop('h11')]).toEqual([0, 60, 60, 60])
    expect(tall.extent.h - flat.extent.h).toBe(60)
    // A shorter one changes nothing.
    expect(placeTree(nodes, small, 1, 1800, 600, small.h - 100).cards).toEqual(flat.cards)
    // Far out too, where the bend starts higher: still not behind the taller box.
    const far = placeTree(nodes, small, 0.15, 1800, 600, small.h + 400).cards, g = (k: string) => far.get(k)!
    for (const q of sample(rope(g('h'), g('h3'), 0.15))) if (q.x !== g('h').x + small.w / 2) expect(q.y).toBeGreaterThanOrEqual(g('h').y + small.h + 400 - 1e-6)
    const c = (k: string) => tall.cards.get(k)!, under = c('h').y + small.h + 60 + BUTTONS_H
    for (const q of sample(rope(c('h'), c('h3'), 1))) if (q.x !== c('h').x + small.w / 2) expect(q.y).toBeGreaterThanOrEqual(under - 6)
  })
})

describe('100%', () => {
  const fits = (z: number, stageW: number, stageH: number, mock: { w: number; h: number }) => {
    const f = frameOf({ x: 0, y: 0, ...mock }, z), e = landing(frameOf({ x: 0, y: 0, ...mock }, z), z, stageW, stageH)
    return f.w * z <= stageW && f.h * z <= stageH && e.left <= f.x * z && e.top <= f.y * z
  }

  test('a laptop mock on a laptop is about its real size; on a phone, where fitting it would show it below half its size, it is its real size', () => {
    const z = hundred(1440, 780, laptop)
    expect(z).toBeGreaterThan(0.9)
    expect(z).toBeLessThanOrEqual(1.1)
    expect(fits(z, 1440, 780, laptop)).toBe(true)
    expect(hundred(375, 700, laptop)).toBe(1)
    // Half its size still fits: fitted, as before.
    const z6 = hundred(60 + laptop.w * 0.6, 2000, laptop)
    expect(z6).toBeGreaterThanOrEqual(READABLE)
    expect(z6).toBeLessThan(1)
    // A phone mock on a large window is still larger than real.
    expect(hundred(1700, 1200, small)).toBeGreaterThan(1)
  })

  test('a mock too large to fit keeps its four buttons in view: under the part seen, at the view\'s bottom over it', () => {
    const laptopOnPhone = fitted(375, 500, laptop), monitor = { w: 1920, h: 780 }
    expect(laptopOnPhone).toBeLessThan(READABLE)
    expect(fitted(900, 650, monitor)).toBeLessThan(READABLE)
    const b = { x: 100, y: 50, w: 1280, h: 560 }
    // The view opens on the mock's top left: the row is as wide as the view, at its bottom.
    expect(buttonsAt(b, { left: 92, top: 40, w: 359, h: 450 }, true)).toEqual({ left: 100, top: 40 + 450 - BUTTONS_H, width: 359 })
    // Panned right and down to the mock's end: under it, below its bottom edge, still in view.
    expect(buttonsAt(b, { left: 900, top: 400, w: 359, h: 450 }, true)).toEqual({ left: 900, top: 610, width: 359 })
    // An open card's words, field or buttons where the row would lie: it waits under the mock.
    const view = { left: 92, top: 40, w: 359, h: 450 }
    expect(buttonsAt(b, view, true, [{ top: 66, bottom: 270 }, { top: 560, bottom: 590 }]).top).toBe(410)
    expect(buttonsAt(b, view, true, [{ top: 66, bottom: 411 }])).toEqual({ left: 100, top: 610, width: 359 })
    expect(buttonsAt(b, view, true, [{ top: 480, bottom: 520 }]).top).toBe(610)
    // Past its right end the row stays on the mock.
    expect(buttonsAt(b, { left: 2000, top: 0, w: 359, h: 450 }, true).left).toBe(100 + 1280 - 359)
    // A mock that fits: under its middle as before, whatever the view.
    expect(buttonsAt(b, { left: 0, top: 0, w: 2000, h: 300 }, false)).toEqual({ left: 100, top: 610, width: 1280 })
  })

  test('100% is the largest scale at which the name, the mock, its buttons and a little rope fit, at most 1.5×: a phone mock fills a phone\'s width and is larger on a roomy window', () => {
    // Canvases (the window less the bar) of a phone, a laptop and a large screen, for both sizes of project.
    for (const [w, h] of [[390, 708], [1280, 668], [1700, 848]] as const) for (const mock of [small, laptop]) {
      const z = hundred(w, h, mock), f = frameOf({ x: 0, y: 0, ...mock }, z)
      if (z === 1 && mock === laptop && w < 720) continue // too small fitted: its real size (the test above)
      expect(f.w * z).toBeLessThanOrEqual(w - 2 * (w < 720 ? 8 : 24))
      expect(f.h * z).toBeLessThanOrEqual(h - 2 * (w < 720 ? 8 : 24) + 1)
      // One step larger no longer fits, unless 1.5× is reached.
      const up = z + 0.02, g = frameOf({ x: 0, y: 0, ...mock }, up)
      expect(z >= 1.5 || g.w * up > w - 2 * (w < 720 ? 8 : 24) || g.h * up > h - 2 * (w < 720 ? 8 : 24)).toBe(true)
    }
    // A small phone on a 1280 × 720 window uses nearly all of the canvas's height.
    expect(hundred(1280, 668, small) * (small.h + BUTTONS_H + 2 * ROPE_SHOW) + NAME_H).toBeGreaterThan(600)
    // A small phone mock on a phone fills its width, its name, buttons and ropes in view.
    const p = hundred(375, 700, small)
    expect(p * small.w).toBeLessThanOrEqual(375 - 16)
    expect(p).toBeGreaterThan(0.95)
    expect(fits(p, 375, 700, small)).toBe(true)
    // On a roomy window it is larger than real, at most 1.5 times.
    expect(hundred(2560, 1400, small)).toBe(1.5)
    const r = hundred(1440, 900, small)
    expect(r).toBeGreaterThan(1)
    expect(r * (small.h + BUTTONS_H + 2 * ROPE_SHOW + NAME_H)).toBeLessThanOrEqual(900 - 48)
  })

  test('a box wider than a phone fits it at its 100%, with its buttons; on a laptop it is the mocks\' 100%', () => {
    const box = { w: 520, h: small.h + BUTTONS_H }, base = hundred(390, 708, small)
    const z = boxHundred(390, 708, box, base)
    expect(z * box.w).toBeLessThanOrEqual(390 - 16)
    expect(z * box.h).toBeLessThanOrEqual(708 - 16)
    expect(z).toBeLessThan(base)
    expect(boxHundred(1440, 900, box, hundred(1440, 900, small))).toBe(hundred(1440, 900, small))
  })
})

describe('the glide', () => {
  test('ends with the mock, its name and its buttons centred in the view when they fit, else at their start, never cut off at the left or the top', () => {
    const card = { x: 2000, y: 1500, ...small }, z = hundred(390, 760, small)
    const end = landing(frameOf(card, z), z, 390, 760), f = frameOf(card, z)
    expect(end.left + 390 / 2).toBeCloseTo((f.x + f.w / 2) * z)
    expect(end.top + 760 / 2).toBeCloseTo((f.y + f.h / 2) * z)
    // The name is above the card, the buttons under it.
    expect(f.y).toBeLessThan(card.y - headH(z))
    expect(f.y + f.h).toBeGreaterThan(card.y + card.h + BUTTONS_H)
    // Zoomed in past the view: the start of the mock.
    const f3 = frameOf(card, 3)
    expect(landing(f3, 3, 390, 760)).toEqual({ left: f3.x * 3 - 8, top: f3.y * 3 - 8 })
    // A box: centred when it fits, else at its start.
    const box = { x: 600, y: 600, w: 450, h: 930 }
    expect(landing(box, 0.5, 1280, 900).top + 450).toBeCloseTo((600 + 465) * 0.5)
    expect(landing(box, 1, 1280, 900).top).toBe(600 - 24)
  })

  test('runs in a straight line, from where it starts to where it ends', () => {
    const a = { left: 100, top: 900 }, b = { left: 700, top: 300 }
    expect(glideAt(a, b, 0)).toEqual(a)
    expect(glideAt(a, b, 1)).toEqual(b)
    for (const t of [0.2, 0.5, 0.8]) {
      const p = glideAt(a, b, t)
      expect((p.left - a.left) / (b.left - a.left)).toBeCloseTo((p.top - a.top) / (b.top - a.top))
    }
  })

  const stages = [[small, 402, 700], [small, 402, 1600], [laptop, 1280, 900], [laptop, 390, 700], [small, 1455, 1201]] as const
  const homeAt = (mock: { w: number; h: number }, w: number, h: number, z: number, base: number) =>
    placeTree([{ key: 'h', parent: null }], mock, z, 0, edges(w, h, z, mock, base)).cards.get('h')!

  test('from 100% up, scrolled to the top left corner, the view is on Home; every mock can still come to the middle', () => {
    for (const [mock, w, h] of stages) for (const k of [1, 1.25, 2]) {
      const base = hundred(w, h, mock), z = base * k
      const to = landing(frameOf(homeAt(mock, w, h, z, base), z), z, w, h)
      // Home's own landing needs no room left of or above the canvas, and gets no more than it needs.
      expect(Math.min(to.left, to.top)).toBeGreaterThanOrEqual(-0.5)
      expect(Math.max(to.left, to.top)).toBeLessThanOrEqual(z + 0.5)
      expect(edges(w, h, z, mock, base).end * z).toBeGreaterThanOrEqual(Math.max(w, h) / 2 - 0.5)
    }
  })

  test('XWZ048: from 100% down to 10%, Home keeps its place on the canvas, and so on the stars; the room before it shrinks with the zoom', () => {
    for (const [mock, w, h] of stages) {
      const base = hundred(w, h, mock), full = homeAt(mock, w, h, base, base)
      let last = Infinity
      for (const k of [1, 0.75, 0.5, 0.3, 0.2, 0.1]) {
        const z = base * k, home = homeAt(mock, w, h, z, base)
        expect(home.x).toBe(full.x)
        // Down, it moves only where the room at 100% is too little for the name, and then by no more than the name needs.
        expect(home.y).toBeCloseTo(Math.max(full.y, headH(z) + (w < 720 ? 8 : 24) / z))
        expect(home.x * z).toBeLessThan(last)
        last = home.x * z
      }
    }
  })

  test('XWZ048: zoomed out and flicked to the corner, Home is next to it, its name in view', () => {
    for (const [mock, w, h] of stages) for (const k of [0.75, 0.5, 0.3, 0.1]) {
      const base = hundred(w, h, mock), z = base * k, full = homeAt(mock, w, h, base, base), home = homeAt(mock, w, h, z, base)
      expect(home.x * z).toBeCloseTo(full.x * base * k)
      expect(home.y * z).toBeLessThanOrEqual(Math.max(full.y * base * k, 34 + 24) + 0.01)
      expect((home.y - headH(z)) * z).toBeGreaterThanOrEqual((w < 720 ? 8 : 24) - 0.01)
    }
  })

  // Zoom as the canvas does (`zoomAround`), step by step, with the pointer at (ax, ay) on a mock; where the point it
  // started on and Home's corner are on the screen after each step.
  const zoomRun = (levels: number[], scroll: { x: number; y: number }, on: string, ax: number, ay: number) => {
    const w = 1455, h = 1201, base = hundred(w, h, small), slack = { x: 0, y: 0 }
    const nodes = [{ key: 'h', parent: null }, { key: 'a', parent: 'h' }, { key: 'b', parent: 'h' }, { key: 'c', parent: 'h' }]
    let far = { x: 0, y: 0 }, end = 0
    const at = (z: number) => {
      slack.x = Math.min(slack.x, slackCap(w, z, base))
      slack.y = Math.min(slack.y, slackCap(h, z, base))
      const e = edges(w, h, z, small, base)
      const t = placeTree(nodes, small, z, 0, { left: e.left + slack.x, top: e.top + slack.y })
      far = { x: t.extent.x + t.extent.w, y: t.extent.y + t.extent.h }
      end = e.end
      return t.cards
    }
    let z = base * levels[0]!, cards = at(z), s = scroll
    const mark = { x: (s.x + ax) / z - cards.get(on)!.x, y: (s.y + ay) / z - cards.get(on)!.y }
    return levels.slice(1).map((l) => {
      const was = cards.get(on)!, p = { x: (s.x + ax) / z, y: (s.y + ay) / z }
      z = base * l
      const now = at(z).get(on)!
      const x = holdPoint(p.x + now.x - was.x, z, ax, w, slackCap(w, z, base) - slack.x, far.x + end, far.x)
      const y = holdPoint(p.y + now.y - was.y, z, ay, h, slackCap(h, z, base) - slack.y, far.y + end, far.y)
      slack.x += x.more
      slack.y += y.more
      cards = at(z)
      s = { x: x.scroll, y: y.scroll }
      const c = cards.get(on)!, home = cards.get('h')!
      return { l, slack: { ...slack }, off: Math.hypot((c.x + mark.x) * z - s.x - ax, (c.y + mark.y) * z - s.y - ay), home: { x: home.x * z - s.x, y: home.y * z - s.y } }
    })
  }
  const levels = (from: number, to: number) => { const n = 80; return Array.from({ length: n + 1 }, (_, i) => from * (to / from) ** (i / n)) }

  test('XWZ048: zooming in from far out in small steps, the point under the pointer stays, past the tree\'s right end too', () => {
    const w = 1455, h = 1201, base = hundred(w, h, small)
    for (const from of [0.31, 0.6]) {
      const z = base * from, c = placeTree([{ key: 'h', parent: null }, { key: 'a', parent: 'h' }, { key: 'b', parent: 'h' }, { key: 'c', parent: 'h' }], small, z, 0, edges(w, h, z, small, base)).cards.get('c')!
      for (const s of zoomRun(levels(from, 2), { x: 0, y: 0 }, 'c', (c.x + c.w / 2) * z, (c.y + c.h * 0.6) * z)) expect(s.off).toBeLessThan(1)
    }
  })

  test('XWZ048: at the corner, zooming out over 100% and in again never jumps, and no room is left at 100% or less', () => {
    for (const [ax, ay] of [[1395, 1041], [20, 20], [700, 600]] as const) for (const run of [levels(2, 0.5), levels(0.5, 2), levels(1, 2)]) {
      const steps = zoomRun(run, { x: 0, y: 0 }, 'h', ax, ay)
      steps.forEach((s, i) => {
        if (s.l <= 1) expect(s.slack).toEqual({ x: 0, y: 0 })
        // A step of the zoom under 2% moves Home by under 2% of its way to the pointer, or by a few px.
        const p = steps[i - 1]
        if (p) expect(Math.hypot(s.home.x - p.home.x, s.home.y - p.home.y)).toBeLessThan(30 + 0.02 * Math.hypot(p.home.x - ax, p.home.y - ay))
      })
    }
    // Over the empty sky after the tree the canvas does not grow: the tree's end stays at the pointer, at the furthest.
    expect(holdPoint(5000, 1, 700, 1455, 0, 2000, 1400)).toEqual({ more: 0, scroll: 700 })
    expect(holdPoint(1390, 1, 100, 1455, 0, 2000, 1400)).toEqual({ more: 0, scroll: 1290 })
    // Zooming in from 100% at the corner, the room is enough to keep the point still.
    for (const s of zoomRun(levels(1, 2), { x: 0, y: 0 }, 'h', 60, 60)) expect(s.off).toBeLessThan(1)
  })

  test('XWZ048: a zoom with the keys keeps the current mock whole in view, or its start when it is too tall', () => {
    expect(keepShown(500, 100, 300, 1, 800, 24)).toBe(76) // it was above the view
    expect(keepShown(0, 1000, 300, 1, 800, 24)).toBe(524) // below it
    expect(keepShown(300, 400, 300, 1, 800, 24)).toBe(300) // in it: nothing moves
    expect(keepShown(600, 400, 900, 1, 800, 24)).toBe(376) // too tall: its start
    expect(keepShown(0, 10, 300, 1, 800, 24)).toBe(0) // never before the canvas
  })

  test('some of a mock or box always stays in view: the view goes the shortest way back to a strip of one', () => {
    const a = { x: 100, y: 100, w: 300, h: 500 }, b = { x: 1000, y: 800, w: 300, h: 500 }, view = { left: 0, top: 0, w: 400, h: 700 }
    expect(backInView(view, [a, b])).toEqual({ dx: 0, dy: 0 })
    expect(backInView({ ...view, left: 600 }, [a])).toEqual({ dx: 400 - STRIP - 600, dy: 0 })
    // Sky inside a wide tree: to the nearer of the two.
    expect(backInView({ ...view, left: 1400 }, [a, b])).toEqual({ dx: 1300 - STRIP - 1400, dy: 800 + STRIP - 700 })
    // A gap wider than the view (300 px here, a small window): on to the one straight ahead, not back to the nearer.
    const c = { x: 700, y: 100, w: 300, h: 500 }, gap = { left: 340, top: 0, w: 200, h: 700 }
    expect(backInView(gap, [a, c])).toEqual({ dx: 400 - STRIP - 340, dy: 0 })
    expect(backInView(gap, [a, c], { x: 20, y: 3 })).toEqual({ dx: 700 + STRIP - 200 - 340, dy: 0 })
    expect(backInView({ ...gap, top: 600 - STRIP + .4 }, [a, c], { x: 20, y: 0 }).dx).toBe(700 + STRIP - 200 - 340)
    expect(backInView(gap, [a, c], { x: -20, y: 0 })).toEqual({ dx: 400 - STRIP - 340, dy: 0 })
    // One smaller than a strip shows whole.
    expect(backInView({ ...view, left: 500 }, [{ x: 100, y: 0, w: 20, h: 20 }])).toEqual({ dx: -400, dy: 0 })
  })

  test('XWZ048: the rows keep their places down to about 25%', () => {
    const nodes = [{ key: 'h', parent: null }, { key: 'a', parent: 'h' }, { key: 'b', parent: 'a' }]
    const down = (z: number) => { const p = placeTree(nodes, small, z).cards; return p.get('b')!.y - p.get('h')!.y }
    for (const z of [0.23, 0.25, 0.3, 0.5, 0.75, 1.5]) expect(down(z)).toBeCloseTo(down(1))
    expect(down(0.1)).toBeGreaterThan(down(1))
  })
})

describe('touch and the pointer', () => {
  test('XWZ074: a notch of a mouse wheel zooms by about a step of the menu; a trackpad\'s small numbers as they are', () => {
    for (const [dy, mode] of [[100, 0], [120, 0], [240, 0], [3, 1], [1, 2]] as const) {
      expect(wheelZoom(-dy, mode)).toBeCloseTo(1.25)
      expect(wheelZoom(dy, mode)).toBeCloseTo(0.8)
    }
    for (const dy of [0, 0.5, 2, -6, 15, -22]) expect(wheelZoom(dy)).toBeCloseTo(Math.exp(-dy * 0.01), 10)
  })

  test('two fingers move the canvas with their middle; out of the dead zone they zoom by their spread', () => {
    const s = touchStep(fingersAt({ x: 100, y: 300, d: 100 }), { x: 110, y: 250, d: 100 })
    expect([s.zoom, s.dx, s.dy]).toEqual([1, -10, 50])
    expect(touchStep(fingersAt({ x: 0, y: 0, d: 100 }), { x: 0, y: 0, d: 150 }).zoom).toBe(1.5)
  })

  test('two fingers that pan with their spread wobbling under 5% only pan: the zoom does not bounce', () => {
    let f = fingersAt({ x: 200, y: 400, d: 200 }), z = 1, dy = 0
    for (const d of [204, 196, 208, 193, 205]) {
      const s = touchStep(f, { x: 200, y: f.y - 20, d })
      z *= s.zoom
      dy += s.dy
      f = s.next
    }
    expect(z).toBe(1)
    expect(dy).toBe(100)
  })

  test('once the spread changes by more than 5% from the start, the zoom follows from there, without a jump', () => {
    let f = fingersAt({ x: 0, y: 0, d: 100 }), z = 1
    const zooms: number[] = []
    for (const d of [103, 106, 112, 110]) {
      const s = touchStep(f, { x: 0, y: 0, d })
      zooms.push(s.zoom)
      z *= s.zoom
      f = s.next
    }
    expect(zooms[0]).toBe(1) // 3%: in the dead zone
    expect(zooms[1]).toBeCloseTo(106 / 103) // 6%: out of it, by this step only
    expect(zooms[3]).toBeCloseTo(110 / 112) // and back in: it zooms on, for the rest of the gesture
    expect(z).toBeCloseTo(110 / 103)
  })

  test('two fingers that move apart and along both zoom and pan, step by step', () => {
    // The sky follows the fingers' middle on every move, as the canvas does over the sky and over a mock.
    let f = fingersAt({ x: 200, y: 400, d: 100 }), z = 1, dx = 0
    for (const now of [{ x: 190, y: 400, d: 110 }, { x: 170, y: 400, d: 121 }]) {
      const s = touchStep(f, now)
      z *= s.zoom
      dx += s.dx
      f = s.next
    }
    expect(z).toBeCloseTo(1.21)
    expect(dx).toBe(30)
  })
})

describe('the zoom a glide ends at', () => {
  test('a navigation far out ends at 75% of the target\'s 100% and never zooms out; a tap or a click in a mock keeps the zoom; at 100% it stays at the target\'s 100%', () => {
    expect(glideZoom(0.2, 0.8, false, true)).toBeCloseTo(0.6)
    expect(glideZoom(0.6, 0.8, false, true)).toBe(0.6)
    expect(glideZoom(1.2, 0.8, false, true)).toBe(1.2)
    expect(glideZoom(0.2, 0.8, false, false)).toBe(0.2)
    expect(glideZoom(0.8, 0.5, true, false)).toBe(0.5)
    expect(glideZoom(0.8, 0.5, true, true)).toBe(0.5)
  })
})

/** Points along a path of the form curve() writes: M, V, then at most one C and a last V. */
function sample(d: string): { x: number; y: number }[] {
  const n = d.match(/-?[\d.]+/g)!.map(Number)
  const [x1, y1, yRow] = n as [number, number, number]
  const points = [{ x: x1, y: y1 }]
  for (let i = 1; i <= 20; i++) points.push({ x: x1, y: y1 + ((yRow - y1) * i) / 20 })
  if (!d.includes('C')) return points
  const [, , , ax, ay, bx, by, x2, y2] = n as number[]
  for (let i = 1; i <= 100; i++) {
    const t = i / 100, u = 1 - t
    points.push({ x: u ** 3 * x1 + 3 * u * u * t * ax! + 3 * u * t * t * bx! + t ** 3 * x2!, y: u ** 3 * yRow + 3 * u * u * t * ay! + 3 * u * t * t * by! + t ** 3 * y2! })
  }
  const y3 = n[9]
  if (y3 != null) for (let i = 1; i <= 20; i++) points.push({ x: x2!, y: y2! + ((y3 - y2!) * i) / 20 })
  return points
}

test('a rope runs from its parent to its child within their box, straight down its parent\'s column until it bends below the row line', () => {
  for (const [x1, y1, x2, yRow, y2] of [[40, 600, 900, 750, 880], [900, 600, 40, 750, 880], [40, 600, 41.5, 640, 700]] as const) {
    const points = sample(curve(x1, y1, x2, yRow, y2))
    expect(points[0]).toEqual({ x: x1, y: y1 })
    const end = points.at(-1)!
    expect([Math.abs(end.x - x2) < 1e-9, Math.abs(end.y - y2) < 1e-9]).toEqual([true, true])
    for (const p of points) {
      expect(p.y >= y1 - 1e-9 && p.y <= y2 + 1e-9).toBe(true)
      expect(p.x >= Math.min(x1, x2) - 1e-9 && p.x <= Math.max(x1, x2) + 1e-9).toBe(true)
      if (p.y < yRow) expect(p.x).toBe(x1)
    }
  }
  // Straight down when the child is in the parent's column.
  expect(curve(40, 600, 40, 750, 880)).toBe('M40 600 V880')
})

describe('rope', () => {
  for (const z of [0.25, 1]) {
    test(`ropes into one row do not cross and bend below the mocks, above the names, at ${z * 100}%`, () => {
      const p = placeTree([{ key: 'h', parent: null }, { key: 'x', parent: null }, { key: 'h1', parent: 'h' }, { key: 'h2', parent: 'h' },
        { key: 'x1', parent: 'x' }], small, z)
      const c = (k: string) => p.cards.get(k)!
      const a = sample(rope(c('h'), c('h2'), z)), b = sample(rope(c('x'), c('x1'), z))
      let crossed = false
      for (const q of a) for (const r of b) if (Math.abs(q.y - r.y) < 0.5 && q.x > r.x) crossed = true
      expect(crossed).toBe(false)
      // The bend: every point off both ends' columns.
      for (const q of a) if (q.x !== a[0]!.x && q.x !== a.at(-1)!.x) {
        // Far out the names fill the gap, and the bend starts beside the buttons.
        expect(q.y).toBeGreaterThanOrEqual(c('h').y + small.h + (z < 0.5 ? 0 : BUTTONS_H) - 1e-9)
        expect(q.y).toBeLessThanOrEqual(c('h2').y - headH(z) + 1e-9)
      }
      // A first child below its parent: straight down.
      expect(rope(c('h'), c('h1'), z)).toMatch(/^M[\d.]+ [\d.]+ V[\d.]+$/)
    })
  }
})
