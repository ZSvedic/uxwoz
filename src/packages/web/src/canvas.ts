// The canvas: every mock of a project on one panning, zooming sky, a tree with a row per level. Every mock of a project
// has one size, so every row is as tall as the others; a first child sits below its parent when there is room, and a
// rope from each mock to its parent bends only in the gap below. Names keep a readable size zoomed out. Right of Home:
// the boxes (boxes.ts). Under the current mock: its four buttons. 100% is the current mock fitted with its name, its
// buttons and its ropes; another mock or box becoming current is a glide there at the zoom the user has, after a
// navigation no further out than 75% of its 100%.

import { DEVICES, FRAME_SANDBOX, LEGACY_WIDTH, VIEWPORT_H, framePage, type Device } from '@uxwoz/core/frame'
import { el } from './boxes.ts'
import { MOCK_BUTTONS } from './flip.ts'
import { toMock } from './focus.ts'
import { showPage } from './mock-frame.ts'

/** Gaps between columns and between a row's buttons and the next row's names, in canvas pixels. */
const GAP_X = 120
const GAP_Y = 110
/** A rope is upright this far above a name, and its bend is at least this tall, in screen pixels. */
const ROPE_END = 6
const ROPE_BEND = 14
/** Room right of and below the tree, at least, so any mock can be scrolled to the middle; more on a larger stage. */
const PAD = 600
/** The room for a name above a mock at zoom 1 and more, in canvas pixels; zoomed out it keeps its size on screen. */
export const NAME_H = 34
/** The buttons' row under a mock, in canvas pixels: they zoom with it. */
export const BUTTONS_H = 80
/** How much of the ropes 100% shows above a mock's name and below its buttons, in canvas pixels. */
export const ROPE_SHOW = 12
/** A box is as wide as a mock, at most this. */
export const BOX_MAX_W = 520
/** A box's width for mocks this wide. */
export const boxWidth = (mockW: number) => Math.min(mockW, BOX_MAX_W)
const SVG_NS = 'http://www.w3.org/2000/svg'
/** Zoom levels, as the bar shows them: 100% is the current mock fitted (`hundred`). */
const MIN_ZOOM = 0.1
export const MAX_ZOOM = 2
const STEPS = [0.1, 0.15, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2]
/** 100% never shows a mock larger than this many times its real size. */
const MAX_REAL = 1.5
/** Below this scale the boxes show less (.surface.far). */
const FAR = 0.5
/** The glide to another mock or box, in ms. */
const GLIDE_MS = 600

/** The room kept between a mock and the stage's edge: thin on a phone, where a mock fills the window. */
export const margin = (stageW: number) => (stageW < 720 ? 8 : 24)
/** The room for a name below scale FAR, where its type is smaller (.surface.far), in screen pixels. */
const FAR_NAME_H = 26
/** The room above a mock for its name, in canvas pixels at scale z. */
export const headH = (z: number) => (z < FAR ? FAR_NAME_H : NAME_H) / Math.min(1, z)
/** From a mock's buttons to the next row's mocks, in canvas pixels: the same at every zoom, so the rows keep their place
 *  on the stars, until the names, which keep their size on screen, no longer fit in it (scale 0.22). */
const rowGap = (z: number) => Math.max(NAME_H + GAP_Y, headH(z) + ROPE_END / z)
/** A mock's size from its project's device; a mock from before devices is 800 × 800. */
export const sizeOf = (d?: Device) => (d ? { w: DEVICES[d].width, h: DEVICES[d].height } : { w: LEGACY_WIDTH, h: VIEWPORT_H })

export interface Box { x: number; y: number; w: number; h: number }

/**
 * The canvas round the tree at scale z on a stage w × h, in canvas pixels; `base` is the scale of 100%. Left and top only
 * as much as Home needs at 100% to come to the middle of the view (or to the margin, when it does not fit). Up to 100%
 * that room is the same in canvas pixels, so it shrinks on screen with the mocks and the stars; far out the top keeps
 * enough for Home's name. Above 100% it is worked out at z, so it does not grow on screen. Right and bottom (`end`) at
 * least PAD and half the stage, so any mock can come to the middle.
 */
export function edges(stageW: number, stageH: number, z: number, mock: { w: number; h: number }, base: number) {
  const at = Math.max(z, base), m = margin(stageW) / at, frameH = headH(at) + mock.h + BUTTONS_H + 2 * ROPE_SHOW
  const homeY = ROPE_SHOW + Math.max(m, (stageH / at - frameH) / 2) + headH(at)
  return {
    left: Math.ceil(Math.max(m, (stageW / at - mock.w) / 2)),
    top: Math.max(Math.ceil(homeY) - headH(z), margin(stageW) / z),
    end: Math.ceil(Math.max(PAD, stageW / z / 2, stageH / z / 2)),
  }
}

/** The most room a zoom may add before Home (`slack`), in canvas pixels: enough above 100% to keep any point still from
 *  there, less and less towards 100%, none at it and below, so nothing jumps as the zoom crosses it. */
export const slackCap = (stage: number, z: number, base: number) => (Math.max(0, z / base - 1) * (stage / 2 + NAME_H)) / z

/** After a zoom to z, along one axis: how to keep the canvas's point p at a on a stage `room` long. `more`: room to add
 *  before the tree, at most `spare`; `scroll`: where the view goes, the canvas's start at the least. The canvas is `size`
 *  long, the tree in it ends at `end`: a point on the tree may take the view past the canvas's end (the canvas grows), a
 *  point in the empty sky after the tree may not, so the view never leaves the tree far behind. */
export function holdPoint(p: number, z: number, a: number, room: number, spare: number, size: number, end: number) {
  const more = Math.min(Math.max(0, a - p * z) / z, Math.max(0, spare)), last = Math.max(size * z - room, end * z - a)
  return { more, scroll: Math.max(0, more ? (p + more) * z - a : Math.min(p * z - a, last)) }
}

/** The scroll nearest to `scroll` that shows a target (from `lo`, `size` long, canvas pixels) whole, or its start when it
 *  is too long for a stage `room` long, `m` from the edge. */
export function keepShown(scroll: number, lo: number, size: number, z: number, room: number, m: number) {
  const start = lo * z - m, end = (lo + size) * z + m - room
  return Math.max(0, end > start ? Math.min(scroll, start) : Math.min(start, Math.max(end, scroll)))
}

/** How much of a mock or a box always stays in view, in screen pixels. */
export const STRIP = 64
/** How far to move a view (`w` × `h` from `left`, `top`; screen pixels) so that at least STRIP of one of the `parts`
 *  shows: none while one does, else straight on to one that lies the way it went (`way`), so a gap wider than the
 *  view can be crossed, else the shortest way to one. */
export function backInView(view: { left: number; top: number; w: number; h: number }, parts: Box[], way = { x: 0, y: 0 }) {
  const axis = (at: number, room: number, lo: number, size: number) => { const s = Math.min(STRIP, size); return Math.max(lo + s - room, Math.min(lo + size - s, at)) - at }
  let best = { dx: 0, dy: 0 }, far = Infinity, on = false
  for (const p of parts) {
    const dx = axis(view.left, view.w, p.x, p.w), dy = axis(view.top, view.h, p.y, p.h), d = Math.hypot(dx, dy)
    if (d < 1) return { dx: 0, dy: 0 }
    const ahead = (Math.abs(dy) < 1 && dx * way.x > 0) || (Math.abs(dx) < 1 && dy * way.y > 0) // a view held at a strip is off it by a fraction
    if (ahead === on ? d < far : ahead) { far = d; best = { dx, dy }; on = ahead }
  }
  return best
}

/**
 * The scale of 100% on a stage w × h for mocks of a size: the mock with its name above, its buttons under it and some
 * of its ropes, as large as the stage allows, at most MAX_REAL. A name keeps its size on screen below scale 1.
 */
export function hundred(stageW: number, stageH: number, mock: { w: number; h: number }): number {
  // Fitted below half its real size (a laptop mock on a phone), a mock is shown at its real size instead: one mock
  // pixel is one screen pixel, about as big in inches on any screen. The view opens on its top left corner (`landing`).
  const z = fitted(stageW, stageH, mock)
  return z < READABLE ? 1 : z
}

/** The scale that fits the mock with its name, buttons and some rope on the stage, at most MAX_REAL. */
export function fitted(stageW: number, stageH: number, mock: { w: number; h: number }): number {
  const m = margin(stageW), W = stageW - 2 * m, H = stageH - 2 * m, k = mock.h + BUTTONS_H + 2 * ROPE_SHOW
  let zh = (H - NAME_H) / k
  if (zh > 1) zh = Math.max(1, H / (k + NAME_H))
  return Math.floor(Math.min(MAX_REAL, W / mock.w, zh) * 100) / 100
}

/** Where the buttons under a mock go (canvas px): under it, as wide as it. A mock too large to fit (`hold`, shown at
 *  its real size) keeps them in the part of the canvas in view (`view`): under the part of it seen and, while its
 *  bottom is below the view, at the view's bottom over it, so the four never leave the screen. Not over the words,
 *  fields and buttons of an open card (`parts`, each its top and bottom): there they wait under the mock. */
export function buttonsAt(b: Box, view: { left: number; top: number; w: number; h: number }, hold: boolean, parts: { top: number; bottom: number }[] = []) {
  const width = Math.min(b.w, view.w)
  if (!hold) return { left: b.x, top: b.y + b.h, width }
  const left = Math.max(b.x, Math.min(view.left, b.x + b.w - width))
  const top = Math.max(b.y, Math.min(b.y + b.h, view.top + view.h - BUTTONS_H))
  return { left, top: parts.some((p) => p.bottom > top && p.top < top + BUTTONS_H) ? b.y + b.h : top, width }
}

/** A mock fitted smaller than this many times its real size is shown at its real size (`hundred`). */
export const READABLE = 0.5

/** Room kept free at the bottom of the stage for the note and the hint (net.ts's pill), so 100% never puts the
 *  buttons under a mock beneath them: the pill's top is about 46 px up, and the margin is room already. */
export const noteRoom = (stageW: number) => Math.max(0, 46 - margin(stageW))

/** The scale of 100% for a box (`frame`: the box with its buttons) on a stage w × h: the mocks' 100% (`base`), smaller
 *  when the box would not fit at it. */
export const boxHundred = (stageW: number, stageH: number, frame: { w: number; h: number }, base: number) => {
  const m = margin(stageW)
  return Math.max(MIN_ZOOM * base, Math.min(base, Math.floor(Math.min((stageW - 2 * m) / frame.w, (stageH - 2 * m) / frame.h) * 100) / 100))
}

/** What 100% shows of a mock whose card is `card`: its name, the card, its buttons, and ropes above and below. */
export const frameOf = (card: Box, z: number): Box => {
  const top = headH(z) + ROPE_SHOW
  return { x: card.x, y: card.y - top, w: card.w, h: top + card.h + BUTTONS_H + ROPE_SHOW }
}

/** Where the view lands on a box (canvas pixels) at zoom z on a stage w × h: per axis centred when it fits, else its start `m` from the edge. */
export function landing(b: Box, z: number, w: number, h: number, m = margin(w)): { left: number; top: number } {
  const axis = (lo: number, size: number, room: number) => (size * z <= room - 2 * m ? (lo + size / 2) * z - room / 2 : lo * z - m)
  return { left: axis(b.x, b.w, w), top: axis(b.y, b.h, h) }
}

/** A point of the glide, a fraction t of its time in: a straight line, eased at both ends. */
export function glideAt(from: { left: number; top: number }, to: { left: number; top: number }, t: number) {
  const k = t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
  return { left: from.left + (to.left - from.left) * k, top: from.top + (to.top - from.top) * k }
}

/** A mouse wheel's notch (100 or 120 px, or 3 lines) zooms by this, about one step of the zoom menu. */
const NOTCH = 1.25
/** What Ctrl/Cmd + a wheel event of `dy` zooms by; `mode` 1 is lines, 2 pages, else pixels. A trackpad's pinch, small
 *  numbers, is followed closely; one event never zooms by more than a notch does. */
export function wheelZoom(dy: number, mode = 0): number {
  const most = Math.log(NOTCH), by = -dy * 0.01 * (mode === 1 ? 100 / 3 : mode === 2 ? 800 : 1)
  return Math.exp(Math.max(-most, Math.min(most, by)))
}

/** Two fingers on the window: their middle and spread, the spread they started with, and whether they zoom yet. */
export interface Fingers { x: number; y: number; d: number; d0: number; zooming: boolean }
/** A finger or a mouse that moves no more than this only taps. */
const TAP_PX = 6
/** Two fingers only pan until their spread has changed by more than this from where it started; then they zoom too. */
export const SPREAD_DEAD = 0.05
/** Two fingers that just touched down. */
export const fingersAt = (p: { x: number; y: number; d: number }): Fingers => ({ ...p, d0: p.d, zooming: false })

/** One step of two fingers: their middle and spread, before and now. The canvas follows the middle (scrolled by its
 *  way back, so the content moves with the fingers); once the spread left the dead zone it zooms by how the spread
 *  grew since the last step, so it starts from where it is, without a jump. `next` is the fingers for the next step. */
export function touchStep(last: Fingers, now: { x: number; y: number; d: number }) {
  const zooming = last.zooming || (last.d0 > 0 && Math.abs(now.d / last.d0 - 1) > SPREAD_DEAD)
  const zoom = zooming && last.d > 0 && now.d > 0 ? now.d / last.d : 1
  return { zoom, dx: last.x - now.x, dy: last.y - now.y, next: { ...now, d0: last.d0, zooming } }
}

/**
 * Two fingers over a mock, on the window: a pinch message's points (`x`, `y`, `d` in the frame's pixels; `sx`, `sy`,
 * `sd` on the device's screen) with the frame's rect `r` and scale `k` now. The first step (no `offset`) is put on the
 * window by the rect and gives the screen's offset from the window; later steps are the screen's points less it, so
 * the frame moving under the fingers does not count. A message without screen points uses the rect every step.
 */
export function pinchPoint(m: Record<string, unknown>, r: { left: number; top: number }, k: number, offset: { x: number; y: number } | null) {
  const n = (v: unknown) => Number(v) || 0
  const screen = ['sx', 'sy', 'sd'].every((f) => Number.isFinite(m[f]))
  if (offset && screen) return { x: n(m.sx) - offset.x, y: n(m.sy) - offset.y, d: n(m.sd), offset }
  const p = { x: r.left + n(m.x) * k, y: r.top + n(m.y) * k, d: n(m.d) * k }
  return { ...p, ...screen && { d: n(m.sd) }, offset: screen ? { x: n(m.sx) - p.x, y: n(m.sy) - p.y } : null }
}

/** The zoom a glide ends at, from the zoom `z` the user has: at 100% still (`fitted`), the target's own 100% (`h`);
 *  after a navigation (`near`), at least 75% of it, never further out than now; else the zoom stays. */
export const NEAR = 0.75
export function glideZoom(z: number, h: number, fitted: boolean, near: boolean): number {
  if (fitted) return h
  return near && z < NEAR * h - 0.001 ? NEAR * h : z
}

/**
 * The tree's places at scale z: rows top down, each the children of the row above in order, every row as tall as the
 * others; across, side by side, a first child below its parent when that place is free. `side` (the boxes) goes
 * right of the first root, in its row, its top level with it; when the tallest box (`sideH`) is taller than a mock, the
 * rows below start lower by the difference, so they and their ropes clear it. A key whose parent is not here starts a
 * tree of its own.
 */
export function placeTree(nodes: { key: string; parent: string | null }[], mock: { w: number; h: number }, z: number, sideW = 0, pad: number | { left: number; top: number } = PAD, sideH = 0) {
  const left = typeof pad === 'number' ? pad : pad.left, top = typeof pad === 'number' ? pad : pad.top
  const keys = new Set(nodes.map((n) => n.key))
  const kids = new Map<string, string[]>(), parentOf = new Map<string, string>(), roots: string[] = []
  for (const n of nodes) {
    if (n.parent && keys.has(n.parent) && n.parent !== n.key) {
      kids.set(n.parent, [...(kids.get(n.parent) ?? []), n.key])
      parentOf.set(n.key, n.parent)
    } else roots.push(n.key)
  }
  const depth = new Map<string, number>()
  const walk = (k: string, d: number) => {
    if (depth.has(k)) return
    depth.set(k, d)
    for (const c of kids.get(k) ?? []) walk(c, d + 1)
  }
  for (const r of roots) walk(r, 0)
  const rows: string[][] = [roots.filter((r) => depth.get(r) === 0)]
  while (rows.at(-1)!.length) rows.push(rows.at(-1)!.flatMap((k) => (kids.get(k) ?? []).filter((c) => depth.get(c) === rows.length)))
  rows.pop()
  const head = headH(z), pitch = mock.h + BUTTONS_H + rowGap(z), drop = sideW && rows[0]?.length ? Math.max(0, sideH - mock.h) : 0
  const cards = new Map<string, Box>()
  let maxX = left, side: { x: number; y: number } | null = null
  rows.forEach((row, d) => {
    let cursor = left
    const y = top + head + d * pitch + (d > 0 ? drop : 0)
    for (const k of row) {
      const p = parentOf.get(k), first = p != null && kids.get(p)![0] === k
      const x = Math.max(cursor, first ? cards.get(p)!.x : cursor)
      cards.set(k, { x, y, w: mock.w, h: mock.h })
      cursor = x + mock.w + GAP_X
      if (sideW && d === 0 && k === row[0]) { side = { x: cursor, y }; cursor += sideW + GAP_X }
      maxX = Math.max(maxX, cursor - GAP_X)
    }
  })
  const extent: Box = { x: left, y: top, w: Math.max(0, maxX - left), h: rows.length ? head + rows.length * pitch - rowGap(z) + (rows.length > 1 ? drop : 0) : 0 }
  return { cards, kids, rows, side: side as { x: number; y: number } | null, extent }
}

/** Down from (x1, y1) to yRow, then one S-curve to (x2, yEnd), upright at both ends, then straight down to y2; straight
 *  all the way when x1 is x2. */
export function curve(x1: number, y1: number, x2: number, yRow: number, y2: number, yEnd = y2): string {
  if (Math.abs(x2 - x1) < 1) return `M${x1} ${y1} V${y2}`
  const m = (yRow + yEnd) / 2
  return `M${x1} ${y1} V${yRow} C${x1} ${m} ${x2} ${m} ${x2} ${yEnd}` + (y2 > yEnd ? ` V${y2}` : '')
}

/** The rope from parent card a to child card b: from a's bottom middle down past its buttons, one S-curve in the gap
 *  above b's name, then down to b's top middle. Every row is as tall as the others, so the ropes into a row bend alike;
 *  under boxes taller than Home they bend only in the gap below the boxes' buttons. Far out the names fill the gap: the
 *  bend then starts beside the buttons, never above the end of the row's tallest box. */
export function rope(a: Box, b: Box, z: number): string {
  const yEnd = b.y - headH(z) - ROPE_END / z, rowEnd = b.y - rowGap(z) - BUTTONS_H, bend = Math.min(ROPE_BEND / z, yEnd - rowEnd)
  return curve(a.x + a.w / 2, a.y + a.h, b.x + b.w / 2, Math.min(Math.max(a.y + a.h + BUTTONS_H, yEnd - GAP_Y, rowEnd), yEnd - bend), b.y, yEnd)
}

export interface ScreenView {
  key: string
  parent: string | null
  /** The short name on its tag (*Camera*). */
  name: string
  /** Its project's size; none for a mock from before devices. */
  device?: Device
  current: boolean
  /** A design streams into it: its controls do nothing, and 🎲 ✏️ ⏪ are grey. */
  streaming: boolean
  /** A drawn mock getting a new version (Edit, Another, Draw again): its old design stays, dimmed, until the new one
   *  comes; nothing streams into it. */
  changing?: boolean
  /** The tour: every button grey. */
  tour?: boolean
  /** The button whose card shows (cards.ts): dark. */
  pressed?: string | null
  /** Open comments on it, counted on ℹ️ (*ℹ️ 2*). */
  comments?: number
}

interface CanvasHandlers {
  /** A click in a drawn mock on a control with an action; '' for a control that leads nowhere. */
  action: (key: string, prompt: string, label: string) => void
  /** A press in a mock: it becomes the current one. */
  focus: (key: string) => void
  /** One of the buttons under the current mock, pressed; grey ones too (the handler says why they wait). */
  tool: (key: string, name: string) => void
  /** The zoom level changed, as the bar shows it (1 is 100%). */
  zoomed: (level: number) => void
}

/** A screen by its key, or a box by its element. */
type Target = string | HTMLElement

/** The comments' pins (comments.ts): told when a mock's frame is rebuilt, when it scrolled, and its answers to `locate`. */
export const pinHook = { rebuilt: (_key: string) => {}, size: (_key: string) => {}, located: (_key: string, _d: any) => {} }

/** A card: its name tag and its mock's frame, positioned and never moved in the DOM (that reloads the frame). Another
 *  page is another `frame` (mock-frame.ts). */
function newCard(key: string) {
  const name = el('b', 'name')
  const frame = el('iframe')
  frame.setAttribute('sandbox', FRAME_SANDBOX)
  // A mock is laid out at its real size and only scaled: its text wraps the same at every zoom.
  Object.assign(frame.style, { position: 'absolute', left: '0', top: '0', transformOrigin: '0 0' })
  const pins = el('div', 'pins')
  const screen = el('div', 'screen', frame, pins)
  return { el: el('article', 'card', el('div', 'head', name), screen), name, screen, frame, pins, key, view: null as ScreenView | null,
    w: 0, h: 0, shown: null as { html: string; final: boolean; css: string } | null, loaded: false, secret: '', top: 0 }
}

/** A streaming mock's parts so far, sent to its loaded page, which grows in place (the frame's `stream`). */
const grow = (c: { frame: HTMLIFrameElement; shown: { html: string } | null }) =>
  c.frame.contentWindow?.postMessage({ uxwoz: 'stream', html: c.shown!.html }, '*')
/** The theme now, put into a loaded page. */
const restyle = (c: { frame: HTMLIFrameElement; shown: { css: string } | null }) =>
  c.frame.contentWindow?.postMessage({ uxwoz: 'theme', css: c.shown!.css }, '*')
type Card = ReturnType<typeof newCard>

/** Undo the canvas's zoom inside a frame and scale it instead: the browser lays the mock out once, unzoomed. */
function unzoom(frame: HTMLIFrameElement, z: number) {
  frame.style.zoom = String(1 / z)
  frame.style.transform = z === 1 ? '' : `scale(${z})`
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** A new key for a mock's page each time it loads: its own script puts it on a click's message, and keeps it out of
 *  the reach of the mock's script (see the frame's script). */
const secret = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
/** A click or a link from a mock's frame counts only with the key of the page it loaded (`secret`). */
export const fromClick = (d: { key?: unknown }, key: string) => !!key && d.key === key

export class Canvas {
  private surface = el('div', 'surface')
  private lines = document.createElementNS(SVG_NS, 'svg')
  private cards = new Map<string, Card>()
  private acts = el('div', 'acts')
  private screens: ScreenView[] = []
  private busy = false
  /** Each mock's card from the last layout, in canvas pixels. */
  private places = new Map<string, Box>()
  private extent: Box = { x: 0, y: 0, w: 0, h: 0 }
  /** The stage's height the canvas's edges were last worked out for (`layout`). */
  private stageH = 0
  /** Above 100%: room a zoom near the top left corner added left of and above the tree, in canvas pixels (`zoomAround`). */
  private slack = { x: 0, y: 0 }
  /** The canvas's size from the tree (`layout`), and how far right and down the view needs it beyond that after a zoom
   *  (`zoomAround`), until a pan leaves that room; canvas pixels. */
  private size0 = { w: 0, h: 0 }
  private reach = { x: 0, y: 0 }
  /** The size of the project's mocks. */
  private mock = sizeOf('small-phone')
  private queued = false
  /** The surface's CSS zoom, the real scale. Its own coordinates (positions, lines) are unzoomed. */
  private z = 1
  /** The glide under way. */
  private gliding = 0
  /** A tap on the sky left nothing current: no ring, no buttons, until something becomes current again. */
  private loose = false
  /** When the user last scrolled, dragged or zoomed the canvas (performance.now()); fits do not count. */
  moved = 0
  /** The last view was 100% of the current mock or box, and nothing moved by hand since: a resize shows it so again. */
  private fitted = false
  /** The zoom of the last fit: while it is still the zoom, nobody zoomed by hand. A phone turned then fits again, also after a pan. */
  private fitZ = 0
  /** The current mock is too large to fit and its buttons follow the view (`buttonsAt`). */
  private holding = false
  /** The last view was Fit all, and nothing moved by hand since: a resize fits all again. */
  private whole = false

  /** `stage` scrolls (its content is replaced on first render); `side` holds the boxes. */
  constructor(private stage: HTMLElement, private on: CanvasHandlers, private side: HTMLElement) {
    this.lines.classList.add('lines')
    this.surface.append(this.lines, side, this.acts)
    for (const [name, icon, label, title] of MOCK_BUTTONS) {
      const b = el('button', 'act', el('i', '', icon), label)
      b.type = 'button'
      b.title = title
      b.setAttribute('aria-label', label) // its name is its word; the tooltip describes it
      b.dataset.act = name
      b.addEventListener('click', () => { const k = this.acts.dataset.key; if (k) this.on.tool(k, name) })
      this.acts.append(b)
    }
    new ResizeObserver(() => this.queue()).observe(side)
    this.surface.style.setProperty('--z', '1')
    addEventListener('message', (e) => this.onFrameMessage(e))
    new ResizeObserver(() => this.queue()).observe(stage)
    stage.addEventListener('scroll', () => { this.trimSlack(); this.trimReach(); this.holdView(); if (this.holding || this.flipped()) this.placeButtons() }, { passive: true })
    // The window really changed size (or moved to another display): 100% again, unless the user zoomed or panned by
    // hand since. A keyboard that opens on a phone changes only the height while a field has the focus: no reason to move.
    let w0 = innerWidth, h0 = innerHeight, timer: ReturnType<typeof setTimeout> | undefined
    const resized = () => {
      clearTimeout(timer)
      timer = setTimeout(() => { timer = undefined; this.refit() }, 150)
    }
    addEventListener('resize', () => {
      const typing = document.activeElement?.matches('input, textarea, select, [contenteditable], iframe')
      const across = innerWidth !== w0, down = innerHeight !== h0
      if (across && 'ontouchstart' in window && (innerWidth > innerHeight) !== (w0 > h0) && Math.abs(this.z - this.fitZ) < 0.001 && !this.whole) this.fitted = true
      w0 = innerWidth
      h0 = innerHeight
      if (across || (down && !typing)) resized()
    })
    const watchDpr = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { resized(); watchDpr() }, { once: true })
    watchDpr()
    const byHand = () => { this.moved = performance.now(); this.fitted = this.whole = false; this.stopGlide() }
    // Pinch (a wheel with ctrlKey in Chrome and Firefox) and Ctrl/Cmd + scroll zoom around the pointer.
    stage.addEventListener('wheel', (e) => {
      byHand()
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      this.zoomBy(e.deltaY, e.clientX, e.clientY, e.deltaMode)
    }, { passive: false })
    // Safari on a Mac reports a trackpad pinch as gesture events. Where there are touch events (iOS) they come with
    // every two-finger touch too, and the touches below do the zoom: the gestures are only kept from zooming the page.
    const touchy = 'ontouchstart' in window
    let z0 = 1
    stage.addEventListener('gesturestart', (e) => { e.preventDefault(); z0 = this.z })
    stage.addEventListener('gesturechange', (e) => {
      e.preventDefault()
      if (touchy) return
      const g = e as Event & { scale: number; clientX: number; clientY: number }
      this.setScale(z0 * g.scale, g.clientX, g.clientY)
    })
    // One finger on the sky pans it as the browser scrolls; two fingers pan it too and, out of the dead zone, zoom by
    // their spread around their middle (a mock hands its two-finger touches on, see the frame).
    // A tap is no move by hand, also with a finger that shakes a little: it only stops the glide.
    let fingers: Fingers | null = null, from = { x: 0, y: 0 }
    const two = (t: TouchList) => ({ x: (t[0]!.clientX + t[1]!.clientX) / 2, y: (t[0]!.clientY + t[1]!.clientY) / 2, d: Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY) })
    const lifted = (e: TouchEvent) => { this.fingerDown = e.touches.length > 0; this.holdView(true) }
    stage.addEventListener('touchend', lifted)
    stage.addEventListener('touchcancel', lifted)
    stage.addEventListener('touchstart', (e) => {
      this.fingerDown = true
      this.stopGlide()
      fingers = e.touches.length === 2 ? fingersAt(two(e.touches)) : null
      from = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY }
    }, { passive: true })
    stage.addEventListener('touchmove', (e) => {
      if (fingers || Math.abs(e.touches[0]!.clientX - from.x) + Math.abs(e.touches[0]!.clientY - from.y) > TAP_PX) byHand()
      if (!fingers || e.touches.length !== 2) return
      e.preventDefault()
      const now = two(e.touches), s = touchStep(fingers, now)
      fingers = s.next
      if (s.zoom !== 1) this.setScale(this.z * s.zoom, now.x, now.y)
      stage.scrollBy(s.dx, s.dy)
    }, { passive: false })
    // Dragging the sky pans it; a press on the sky that does not drag leaves nothing current.
    stage.addEventListener('pointerdown', (e) => {
      if ((e.target !== stage && e.target !== this.surface && e.target !== this.lines) || (e.pointerType !== 'touch' && e.button !== 0)) return
      const x0 = e.clientX, y0 = e.clientY, l0 = stage.scrollLeft, t0 = stage.scrollTop
      let dragged = false
      const move = (m: PointerEvent) => {
        if (Math.abs(m.clientX - x0) + Math.abs(m.clientY - y0) > TAP_PX) dragged = true
        if (e.pointerType === 'touch' || !dragged) return
        byHand()
        stage.scrollTo(l0 - (m.clientX - x0), t0 - (m.clientY - y0))
      }
      const up = () => {
        stage.classList.remove('panning')
        for (const [n, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]] as const) stage.removeEventListener(n, f as EventListener)
        if (!dragged && stage.scrollLeft === l0 && stage.scrollTop === t0) this.setLoose(true)
      }
      if (e.pointerType !== 'touch') { stage.setPointerCapture(e.pointerId); stage.classList.add('panning') }
      stage.addEventListener('pointermove', move)
      stage.addEventListener('pointerup', up)
      stage.addEventListener('pointercancel', up)
    })
  }

  /** A finger is on the sky: the browser scrolls with it, so the view is held once it lifts. */
  private fingerDown = false
  /** Where the view last was with some of a mock or box in it. */
  private held = { left: 0, top: 0 }

  /** Some of a mock or box always stays in view (`backInView`), wherever a swipe, the wheel or a drag goes: the view
   *  stops there, or glides on across a gap to the next one; after a finger lifts (`smooth`) it glides back. */
  private holdView(smooth = false) {
    if (!this.places.size) return
    const st = this.stage, z = this.z, parts = [...this.places.values(), ...(this.side.hidden ? [] : [this.elBox(this.side)])]
    const way = { x: st.scrollLeft - this.held.left, y: st.scrollTop - this.held.top }
    const { dx, dy } = backInView({ left: st.scrollLeft, top: st.scrollTop, w: st.clientWidth, h: st.clientHeight }, parts.map((b) => ({ x: b.x * z, y: b.y * z, w: b.w * z, h: b.h * z })), way)
    if (Math.abs(dx) + Math.abs(dy) < 1) return void (this.held = { left: st.scrollLeft, top: st.scrollTop })
    if (this.gliding || this.fingerDown) return
    const to = { left: st.scrollLeft + dx, top: st.scrollTop + dy }
    if (smooth || dx * way.x + dy * way.y > 0) this.glide(to, !reduced())
    else st.scrollTo(to)
  }

  private setLoose(on: boolean) {
    if (this.loose === on) return
    this.loose = on
    this.surface.classList.toggle('loose', on)
    this.layout(false)
  }

  /** The scale of 100% on this stage for this project's mocks. */
  private base = () => hundred(this.stage.clientWidth || innerWidth, this.roomH(), this.mock)

  /** The scale of 100% the canvas's edges are worked out for: `base`, but a keyboard that opens does not count. */
  private paper = () => { const w = this.stage.clientWidth || innerWidth; return hundred(w, (this.stageH || innerHeight) - noteRoom(w), this.mock) }

  /** The stage's height a fit may use: all but the room kept for the note at its bottom (`noteRoom`). */
  private roomH = () => { const w = this.stage.clientWidth || innerWidth; return (this.stage.clientHeight || innerHeight) - noteRoom(w) }

  /** The scale of a target's 100%: a mock's (`base`); a box with its buttons is also made to fit the stage, as wide as it is. */
  private hundredOf(t: Target): number {
    const b = this.base(), f = t instanceof HTMLElement ? this.frame(t) : undefined
    if (!f) return b
    return boxHundred(this.stage.clientWidth || innerWidth, this.roomH(), f, b)
  }

  /** The current box's element, else the current mock's key. */
  private currentTarget(): Target | undefined {
    return this.side.querySelector<HTMLElement>('.box.current') ?? this.screens.find((s) => s.current)?.key
  }

  /** What 100% shows of a mock (its name, buttons and ropes), or a box with its buttons. */
  private frame(t: Target): Box | undefined {
    if (t instanceof HTMLElement) { const b = this.elBox(t); return { ...b, h: b.h + BUTTONS_H } } // a box and its buttons
    const card = this.places.get(t)
    return card ? frameOf(card, this.z) : undefined
  }

  /** Zoom to a level (1 is 100%), around a point (x, y) on the window, a pinch's; without one (the menu, + and −,
   *  the keys) around the current mock or box when it is in view, else the middle of the view. `stepped`: by + or −,
   *  which back at the zoom they started from bring back the view they started from. */
  setZoom(level: number, x?: number, y?: number, stepped = false) {
    const b = this.base(), cur = x == null ? this.currentTarget() : undefined, was = cur && this.stepsFrom(cur)
    level = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(level * 100) / 100))
    // 100% from the menu or ⌘0 is the starting view: the current mock or box with its name, buttons and ropes.
    const home = !!was && Math.abs(level * b - was.z) < 0.001
    const t = x == null && level === 1 && !(stepped && home) ? this.currentTarget() : undefined
    if (t && this.frame(t)) { this.fit(t); if (was) was.now = stepped ? this.spot(t) : null; return }
    let keep: Target | undefined
    if (x == null || y == null) {
      const st = this.stage, r = st.getBoundingClientRect(), t = this.currentTarget(), f = t && this.frame(t)
      // Its name (a box's top) in view now stays in view.
      if (f && f.y * this.z >= st.scrollTop - 1 && f.y * this.z < st.scrollTop + st.clientHeight && this.seen(t)) keep = t
      const cx = f ? (f.x + f.w / 2) * this.z - st.scrollLeft : NaN, cy = f ? (f.y + f.h / 2) * this.z - st.scrollTop : NaN
      if (was && !was.now) Object.assign(was, { keep: !!keep, mid: cx >= 0 && cx <= st.clientWidth && cy >= 0 && cy <= st.clientHeight ? { x: cx, y: cy } : null })
      const seen = cx >= 0 && cx <= st.clientWidth && cy >= 0 && cy <= st.clientHeight
      x = r.left + (seen ? cx : st.clientWidth / 2)
      y = r.top + (seen ? cy : st.clientHeight / 2)
    }
    this.setScale(level * b, x, y)
    const st = this.stage, w = st.clientWidth, m = margin(w), f = cur && this.frame(cur)
    if (!f || !was) return
    // Worked out from where the steps started, not from the last one: what one of them moved to keep the name in view
    // does not add up, and the way back ends where it began.
    const z = this.z, mid = was.mid, left = mid ? (f.x + f.w / 2) * z - mid.x : st.scrollLeft, top = mid ? (f.y + f.h / 2) * z - mid.y : st.scrollTop
    if (home) this.scrollFar(Math.max(0, f.x * z - was.x), Math.max(0, f.y * z - was.y))
    else if (was.keep) this.scrollFar(keepShown(left, f.x, f.w, z, w, m), keepShown(top, f.y, f.h, z, this.roomH(), m))
    else if (mid) this.scrollFar(Math.max(0, left), Math.max(0, top))
    was.now = this.spot(cur)
  }

  /** Where the zoom's steps (the menu, + and −, the keys) started: the zoom, and where the current mock or box was on
   *  the stage; its middle there when that was in view (`mid`), whether some of it and its name were (`keep`); `now`: where
   *  the last step left it. A view moved since by any other way starts them anew. */
  private steps: { t: Target; z: number; x: number; y: number; mid: { x: number; y: number } | null; keep: boolean; now: { z: number; x: number; y: number } | null } | null = null
  private spot(t: Target) {
    const f = this.frame(t), z = this.z
    return f ? { z, x: f.x * z - this.stage.scrollLeft, y: f.y * z - this.stage.scrollTop } : null
  }
  private stepsFrom(t: Target) {
    const s = this.steps, at = this.spot(t)
    if (!at) return null
    if (s?.now && s.t === t && Math.abs(s.now.z - at.z) < 0.001 && Math.hypot(s.now.x - at.x, s.now.y - at.y) < 2) return s
    return this.steps = { t, ...at, mid: null, keep: false, now: null }
  }

  /** Scroll there, the canvas growing right and down when that is past its end. */
  private scrollFar(left: number, top: number) {
    // To a whole screen pixel: the browser cuts the rest off, which would add up over a pinch's steps.
    const st = this.stage, dpr = devicePixelRatio || 1
    left = Math.round(left * dpr) / dpr
    top = Math.round(top * dpr) / dpr
    this.reach = { x: (left + st.clientWidth) / this.z, y: (top + st.clientHeight) / this.z }
    this.resize()
    st.scrollLeft = left
    st.scrollTop = top
  }

  /** The canvas's size: the tree's, or as far as the view needs it (`reach`). */
  private resize() {
    const w = `${Math.max(this.size0.w, Math.ceil(this.reach.x))}px`, h = `${Math.max(this.size0.h, Math.ceil(this.reach.y))}px`
    Object.assign(this.surface.style, { width: w, height: h })
    this.lines.setAttribute('width', w)
    this.lines.setAttribute('height', h)
  }

  /** The room a zoom added at the right and the bottom (`reach`) goes as the view leaves it. */
  private trimReach() {
    const st = this.stage, x = (st.scrollLeft + st.clientWidth) / this.z, y = (st.scrollTop + st.clientHeight) / this.z
    if ((this.reach.x <= this.size0.w || x > this.reach.x - 1) && (this.reach.y <= this.size0.h || y > this.reach.y - 1)) return
    this.reach = { x: Math.min(this.reach.x, x), y: Math.min(this.reach.y, y) }
    this.resize()
  }

  /** Zoom to a real scale, around a point on the window: that point stays in place. */
  private setScale(z: number, x: number, y: number) {
    this.moved = performance.now()
    this.fitted = this.whole = false
    this.stopGlide()
    const b = this.base()
    z = Math.min(MAX_ZOOM * b, Math.max(MIN_ZOOM * b, z))
    if (Math.abs(z - this.z) < 0.001) return
    const r = this.stage.getBoundingClientRect()
    this.zoomAround(z, x - r.left, y - r.top)
  }

  /** Zoom to scale z keeping the point (ax, ay) of the stage still. Where the room before the tree changes (`edges`, above
   *  100% and far out) the tree shifts: follow the nearest mock. Near the top left corner the point would need the view
   *  left of or above the canvas. Up to 100% the canvas stops at the window's edge instead, as a map does; above, it
   *  gets that much more room there (`slack`, at most `slackCap`), until a pan takes the view away from it (`trimSlack`).
   *  Right of and below the tree it grows as a point on the tree needs (`reach`). */
  private zoomAround(z: number, ax: number, ay: number) {
    const st = this.stage
    let px = (st.scrollLeft + ax) / this.z, py = (st.scrollTop + ay) / this.z
    const near = this.nearest(px, py), place = () => (near ? { ...this.places.get(near)! } : null)
    const was = place()
    this.applyZoom(z)
    const now = place()
    if (was && now) { px += now.x - was.x; py += now.y - was.y }
    const base = this.paper()
    const x = holdPoint(px, z, ax, st.clientWidth, slackCap(st.clientWidth, z, base) - this.slack.x, this.size0.w, this.extent.x + this.extent.w)
    const y = holdPoint(py, z, ay, st.clientHeight, slackCap(this.stageH, z, base) - this.slack.y, this.size0.h, this.extent.y + this.extent.h)
    if (x.more || y.more) {
      this.slack = { x: this.slack.x + x.more, y: this.slack.y + y.more }
      this.layout(false)
    }
    this.scrollFar(x.scroll, y.scroll)
  }

  /** The room a zoom added at the top left (`slack`) goes as the view leaves it, the view staying where it is. */
  private trimSlack(all = false) {
    const st = this.stage, s = this.slack, z = this.z
    if (!s.x && !s.y) return
    const cut = all ? s : { x: Math.min(s.x, st.scrollLeft / z), y: Math.min(s.y, st.scrollTop / z) }
    if (cut.x < 0.5 && cut.y < 0.5 && !all) return
    this.slack = { x: s.x - cut.x, y: s.y - cut.y }
    const l = st.scrollLeft - cut.x * z, t = st.scrollTop - cut.y * z
    this.layout(false)
    st.scrollTo(Math.max(0, l), Math.max(0, t))
  }

  private nearest(px: number, py: number): string | undefined {
    let best: string | undefined, dist = Infinity
    for (const [k, b] of this.places) {
      const dx = Math.max(b.x - px, 0, px - b.x - b.w), dy = Math.max(b.y - py, 0, py - b.y - b.h)
      if (dx * dx + dy * dy < dist) { dist = dx * dx + dy * dy; best = k }
    }
    return best
  }

  /** + and −: the next level up or down. */
  step(dir: 1 | -1) {
    const l = this.z / this.base()
    const next = dir > 0 ? STEPS.find((s) => s > l + 0.001) : [...STEPS].reverse().find((s) => s < l - 0.001)
    this.setZoom(next ?? l, undefined, undefined, true)
  }

  private applyZoom(z: number) {
    this.z = z
    this.surface.style.zoom = String(z)
    for (const c of this.cards.values()) for (const f of c.screen.getElementsByTagName('iframe')) unzoom(f, z)
    this.surface.style.setProperty('--z', String(z))
    this.surface.classList.toggle('far', z < FAR)
    this.layout(false) // names keep their size on screen zoomed out, so the room they need changes
    this.on.zoomed(z / this.base())
  }

  private zoomBy(dy: number, x: number, y: number, mode = 0) {
    this.setScale(this.z * wheelZoom(dy, mode), x, y)
  }

  /** A mock's place with its name, buttons and ropes, a box's with its buttons, or the whole tree's without a key. */
  box(key?: Target): Box | undefined {
    if (key == null) return this.extent.w ? this.extent : undefined
    return this.frame(key)
  }

  /**
   * Without a key, Fit all: the whole tree and the boxes. With one, 100%: that mock (or box) with its name, buttons
   * and ropes as large as the stage allows, at once.
   */
  fit(key?: Target) {
    this.trimSlack(true)
    if (this.queued) this.layout(false)
    const st = this.stage
    if (key === undefined) {
      // Names keep their size on screen, so the tree's height changes with the zoom; a few rounds settle it.
      for (let i = 0; i < 4; i++) {
        const e = this.box()
        if (!e) return
        const m = margin(st.clientWidth), b = this.base()
        const z = Math.min(MAX_ZOOM * b, Math.max(MIN_ZOOM * b, Math.floor(Math.min((st.clientWidth - 2 * m) / e.w, (this.roomH() - 2 * m) / e.h, MAX_REAL) * 100) / 100))
        if (Math.abs(z - this.z) < 0.001) break
        this.applyZoom(z)
      }
      const e = this.box()!, to = landing(e, this.z, st.clientWidth, this.roomH())
      this.stopGlide()
      st.scrollTo({ left: to.left, top: to.top })
      this.fitted = false
      this.whole = true
      return
    }
    const b = this.hundredOf(key)
    if (Math.abs(b - this.z) >= 0.001) this.applyZoom(b)
    else this.on.zoomed(this.z / this.base())
    this.setLoose(false)
    const f = this.frame(key)
    if (!f) return
    const to = landing(f, this.z, st.clientWidth, this.roomH())
    this.stopGlide()
    st.scrollTo({ left: to.left, top: to.top })
    this.fitted = true
    this.fitZ = this.z
    this.whole = false
  }

  /** After the window changed size: the last fit (100% of the current mock or box, or Fit all) again for the new size;
   *  after a zoom or a move by hand the zoom stays, and the current mock or box comes back into view. */
  private refit() {
    const t = this.currentTarget()
    if (this.whole) return this.fit()
    if (this.fitted && t) return this.fit(t)
    this.on.zoomed(this.z / this.base())
    if (t && !this.seen(t)) this.reveal(t, false)
  }

  /** Where an element inside the surface sits, in canvas pixels. */
  private elBox(el: HTMLElement): Box {
    let x = 0, y = 0
    for (let e: HTMLElement | null = el; e && e !== this.surface; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight }
  }

  /** The glide to a box that became current. */
  showBox(el: HTMLElement) {
    this.reveal(el)
  }

  /** The next glide comes from a navigation (the dropdown, ← →, the bar's boxes): it ends at 75% of the target's 100% at least. */
  private near = false
  /** Run `go`, a navigation: the glide it starts ends no further out than 75% of its target's 100%. */
  navigate(go: () => void) {
    this.near = true
    try { go() } finally { this.near = false }
  }

  /** Glide to a mock or a box that became current, at the zoom the user has (after a navigation, 75% of its 100% at
   *  least): a straight line, 0.6 s; a jump with the system's reduced motion, or with `smooth` false. */
  reveal(key: Target, smooth = true) {
    this.trimSlack(true)
    if (this.queued) this.layout(false)
    this.setLoose(false)
    this.whole = false
    const st = this.stage
    // At 100% still (nothing zoomed by hand), the target's own 100%: a wide box on a phone fits too, and a mock after it
    // is its size again. The middle of the view stays put while the zoom changes.
    const near = this.near
    this.near = false
    const h = glideZoom(this.z, this.hundredOf(key), this.fitted, near)
    if (Math.abs(h - this.z) >= 0.001) this.zoomAround(h, st.clientWidth / 2, st.clientHeight / 2)
    if (this.fitted) this.fitZ = this.z
    const f = this.frame(key)
    if (!f) return
    const to = landing(f, this.z, st.clientWidth, this.roomH())
    // The canvas can show no more than its own size: the glide ends where the scroll can go.
    to.left = Math.max(0, Math.min(to.left, st.scrollWidth - st.clientWidth))
    to.top = Math.max(0, Math.min(to.top, st.scrollHeight - st.clientHeight))
    this.glide(to, smooth && !reduced())
  }

  private stopGlide() {
    if (this.gliding) cancelAnimationFrame(this.gliding)
    this.gliding = 0
  }

  /** Where the glide under way ends: a layout that moves its target moves it too (`layout`). */
  private glideTo = { left: 0, top: 0 }

  private glide(to: { left: number; top: number }, smooth: boolean) {
    this.stopGlide()
    const st = this.stage, from = { left: st.scrollLeft, top: st.scrollTop }
    if (!smooth || (Math.abs(to.left - from.left) < 1 && Math.abs(to.top - from.top) < 1)) return st.scrollTo(to)
    const t0 = performance.now()
    this.glideTo = to
    const tick = (now: number) => {
      const t = (now - t0) / GLIDE_MS, p = glideAt(from, this.glideTo, t)
      st.scrollTo(p)
      this.gliding = t < 1 ? requestAnimationFrame(tick) : 0
    }
    this.gliding = requestAnimationFrame(tick)
  }

  /** Draw the mocks. Cards are kept and only moved, so unchanged mocks do not reload. */
  render(screens: ScreenView[], busy: boolean) {
    if (this.surface.parentElement !== this.stage) this.stage.replaceChildren(this.surface)
    const before = this.currentTarget(), walked = document.activeElement?.matches('.card iframe')
    this.screens = screens
    this.busy = busy
    const first = screens.find((s) => !s.parent) ?? screens[0]
    const mock = sizeOf(first?.device)
    const sized = mock.w !== this.mock.w || mock.h !== this.mock.h
    this.mock = mock
    const ids = new Set(screens.map((s) => s.key))
    for (const [id, c] of this.cards) if (!ids.has(id)) { c.el.remove(); this.cards.delete(id) }
    for (const s of screens) {
      const c = this.card(s.key, this.surface)
      c.view = s
      c.el.dataset.id = s.key
      this.size(c)
      for (const [cls, on] of Object.entries({ streaming: s.streaming && !s.changing, changing: s.changing, current: s.current })) c.el.classList.toggle(cls, !!on)
      c.name.textContent = s.name
      c.name.title = s.name
      c.name.hidden = !s.name
      c.pins.hidden = s.streaming
      // Tab goes through the current mock only, and not while a card lies over it.
      for (const f of c.screen.getElementsByTagName('iframe')) { f.title = `${s.name}, mock`; f.tabIndex = s.current && !s.pressed ? 0 : -1 }
    }
    // Something else became current: the sky's tap is forgotten.
    if (this.currentTarget() !== before) this.setLoose(false)
    this.layout()
    if (sized) this.on.zoomed(this.z / this.base())
    // Whoever is in a mock's frame goes along to the mock that became current.
    if (walked) toMock(true)
  }

  /** Put a mock into its card's frame, unless it shows it already. A streaming mock's page loads once, at its first
   *  parts; the later ones grow it in place, so CSS and fonts stay loaded and nothing shown moves. */
  show(id: string, html: string, final: boolean, css: string) {
    const c = this.cards.get(id), s = c?.shown
    if (!c || (s && s.html === html && s.final === final && s.css === css)) return
    c.shown = { html, final, css }
    // Another theme restyles the page it has, and a streaming one grows: nothing loads again (a page still loading catches up once it has).
    const same = s && s.html === html && s.final === final, grows = s && !final && !s.final
    if (same || grows) {
      if (c.loaded && s.css !== css) restyle(c)
      if (c.loaded && !same) grow(c)
      return
    }
    c.loaded = false
    c.pins.replaceChildren()
    // The scroll corners stay until the new page says its own (it always does once loaded): cleared here, they would
    // flick round and flat each time a page is loaded.
    pinHook.rebuilt(c.key)
    c.secret = secret()
    const top = c.top
    const frame = c.frame = showPage(c.frame, framePage(html, css, final, c.secret), () => {
      if (c.frame !== frame) return
      c.loaded = true
      if (c.shown && c.shown.css !== css) restyle(c)
      // Another version of the same mock (an Edit, an Undo, a Redo) stays where the one before was scrolled to.
      if (top) frame.contentWindow?.postMessage({ uxwoz: 'scroll-to', top }, '*')
      if (c.shown && !c.shown.final) grow(c) // the parts that came while it loaded
    })
  }

  /** A stored mock's page loaded anew, as it was drawn: what the person or its script changed in it goes, and it opens at its top. */
  fresh(id: string) {
    const c = this.cards.get(id), s = c?.shown
    if (!c || !s?.final) return
    c.shown = null
    c.top = 0
    this.show(id, s.html, true, s.css)
  }

  /** Lay a card's frame out at its size, the project's mock's. Whether it changed. */
  private size(c: Card): boolean {
    const size = this.mock
    if (c.w === size.w && c.h === size.h) return false
    c.w = size.w
    c.h = size.h
    Object.assign(c.frame.style, { width: `${size.w}px`, height: `${size.h}px` })
    Object.assign(c.screen.style, { width: `${size.w}px`, height: `${size.h}px` })
    unzoom(c.frame, this.z)
    return true
  }

  /** A mock's card and its screen, where cards.ts lays the card it flips to. */
  face(key: string) {
    const c = this.cards.get(key)
    return c ? { el: c.el, screen: c.screen } : null
  }

  /** A drawn, finished mock's frame and the layer of its pins; null while it streams. */
  pinTarget(key: string) {
    const c = this.cards.get(key)
    return c?.view && !c.view.streaming && c.shown?.final ? { win: c.frame.contentWindow, layer: c.pins } : null
  }

  private queue() {
    if (this.queued) return
    this.queued = true
    requestAnimationFrame(() => { this.queued = false; this.layout() })
  }

  /** The current target was in view before a layout: if the layout moved it out, it comes back. */
  private seen(t: Target | undefined): boolean {
    const b = t && this.frame(t), st = this.stage, z = this.z
    return !!b && b.x * z < st.scrollLeft + st.clientWidth && (b.x + b.w) * z > st.scrollLeft && b.y * z < st.scrollTop + st.clientHeight && (b.y + b.h) * z > st.scrollTop
  }

  /** Place the tree, the boxes and the buttons, size the canvas, draw the ropes; `keep`: a current mock or box that
   *  was in view stays in view. */
  private layout(keep = true) {
    const t = keep ? this.currentTarget() : undefined, was = keep && !this.gliding && this.seen(t), before = t && this.frame(t)
    const z = this.z, mock = this.mock
    const screens = this.screens
    // A box is as wide as a mock, at most BOX_MAX_W; its height follows its content (boxes.css).
    const side = !this.side.hidden && screens.length > 0
    if (side) this.side.style.setProperty('--box-w', `${boxWidth(mock.w)}px`)
    // A keyboard that opens on a phone may shorten the stage while a field has the focus: the edges keep their height.
    const st = this.stage, typing = document.activeElement?.matches('input, textarea, select, [contenteditable]')
    if (!typing || st.clientHeight > this.stageH) this.stageH = st.clientHeight
    const base = this.paper()
    this.slack = { x: Math.min(this.slack.x, slackCap(st.clientWidth, z, base)), y: Math.min(this.slack.y, slackCap(this.stageH, z, base)) }
    const e = edges(st.clientWidth, this.stageH, z, mock, base), pad = { ...e, left: e.left + this.slack.x, top: e.top + this.slack.y }
    const p = placeTree(screens, mock, z, side ? this.side.offsetWidth : 0, pad, side ? this.side.offsetHeight : 0)
    this.places = p.cards
    this.extent = { ...p.extent }
    if (side && p.side) {
      Object.assign(this.side.style, { left: `${p.side.x}px`, top: `${p.side.y}px` })
      this.extent.h = Math.max(this.extent.h, p.side.y - pad.top + this.side.offsetHeight + BUTTONS_H)
    }
    for (const s of screens) {
      const b = p.cards.get(s.key), c = this.cards.get(s.key)
      if (b && c) Object.assign(c.el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` })
    }
    this.placeButtons()
    // The canvas reaches past the tree, and at least fills the stage, so any mock can be centred.
    this.size0.w = Math.max(this.extent.x + this.extent.w + pad.end, Math.floor(st.clientWidth / z))
    this.size0.h = Math.max(this.extent.y + this.extent.h + pad.end, Math.floor(st.clientHeight / z))
    this.resize()
    // The stars are printed from Home, so they stay with the mocks where the room before it changes.
    this.surface.style.setProperty('--sky-x', `${pad.left}px`)
    this.surface.style.setProperty('--sky-y', `${pad.top + headH(z)}px`)
    this.drawLines(p.kids)
    // The current mock or box moved (a box grew, a new mock found its place in the tree): the view moves with it, so
    // what was in view stays where it was on the screen, and a glide to it still ends on it.
    const after = t && this.frame(t), dx = before && after ? (after.x - before.x) * z : 0, dy = before && after ? (after.y - before.y) * z : 0
    if (Math.abs(dx) + Math.abs(dy) >= 1 && (this.gliding || was)) {
      if (this.gliding) this.glideTo = { left: this.glideTo.left + dx, top: this.glideTo.top + dy }
      else st.scrollBy(dx, dy)
    } else if (was && t && !this.seen(t)) this.reveal(t, false)
  }

  /** The card a mock or a box is flipped to (cards.ts), where what it lies on is, and canvas pixels to one of its own. */
  private flipped() {
    const flip = this.surface.querySelector<HTMLElement>('.flip')
    if (!flip) return null
    const b = this.elBox(flip.parentElement!)
    return { flip, b, k: b.w / (flip.offsetWidth || b.w) }
  }

  /** The part of the canvas in view, less the margin at its sides and bottom, from a scroll position; canvas pixels. */
  private view(at: { left: number; top: number }) {
    const w = this.stage.clientWidth, z = this.z, m = margin(w || innerWidth)
    return { left: (at.left + m) / z, top: at.top / z, w: w ? (w - 2 * m) / z : Infinity, h: (this.roomH() - m) / z }
  }

  /** The open card's parts, watched: a field dragged taller moves what is under it. */
  private cardParts = new ResizeObserver(() => this.placeButtons())

  /** cards.ts laid a card or took it away: its words and the four buttons go where they belong. One just opened
   *  (`fresh`) comes into view with its title and its field, whatever the zoom; nothing moves when they are. */
  cardLaid(fresh: boolean) {
    this.placeButtons()
    const f = this.flipped()
    this.cardParts.disconnect()
    for (const c of f?.flip.children ?? []) this.cardParts.observe(c)
    if (!fresh || !f) return
    const st = this.stage, z = this.z, m = margin(st.clientWidth)
    const way = () => {
      const { flip, b, k } = this.flipped()!, last = flip.querySelector<HTMLElement>('.pane') ?? flip.querySelector<HTMLElement>('h4')!
      // From where a glide under way ends.
      const from = this.gliding ? this.glideTo : { left: st.scrollLeft, top: st.scrollTop }, part = buttonsAt(b, this.view(from), true)
      const left = keepShown(from.left, part.left, part.width, z, st.clientWidth, m)
      const top = keepShown(from.top, b.y, Math.min(b.h, (last.offsetTop + last.offsetHeight) * k), z, this.roomH(), m)
      return { left, top, far: Math.abs(left - from.left) + Math.abs(top - from.top) >= 1 }
    }
    if (!way().far) return
    this.trimSlack(true) // the room a zoom added would go under the glide
    this.glide(way(), !reduced())
  }

  /** The four buttons under the current mock, centred; none with nothing current, or a box current. The words of an
   *  open card keep to the part of it in view when it is wider than the window. */
  private placeButtons() {
    const st = this.stage, view = this.view({ left: st.scrollLeft, top: st.scrollTop }), f = this.flipped()
    if (f) {
      const part = buttonsAt(f.b, view, true)
      f.flip.style.setProperty('--left', `${(part.left - f.b.x) / f.k}px`)
      f.flip.style.setProperty('--right', `${(f.b.x + f.b.w - part.left - part.width) / f.k}px`)
    }
    const s = this.screens.find((x) => x.current), b = s && this.places.get(s.key)
    this.acts.hidden = !b || this.loose
    if (!s || !b) return void delete this.acts.dataset.key
    this.acts.dataset.key = s.key
    // A mock too large to fit (shown at its real size on a phone) keeps its buttons in view (`buttonsAt`).
    this.holding = fitted(st.clientWidth || innerWidth, this.roomH(), this.mock) < READABLE
    const parts = f ? [...f.flip.children as HTMLCollectionOf<HTMLElement>].map((c) => {
      const top = f.b.y + (c.offsetTop - f.flip.scrollTop) * f.k
      return { top, bottom: top + c.offsetHeight * f.k }
    }) : []
    const at = buttonsAt(b, view, this.holding, parts)
    Object.assign(this.acts.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${BUTTONS_H}px` })
    for (const btn of this.acts.querySelectorAll<HTMLButtonElement>('.act')) {
      const name = btn.dataset.act!
      const off = !!s.tour || ((this.busy || s.streaming) && name !== 'info')
      btn.classList.toggle('off', off)
      btn.setAttribute('aria-disabled', String(off))
      btn.classList.toggle('on', s.pressed === name)
      if (name === 'info') btn.setAttribute('aria-label', btn.lastChild!.textContent = s.comments ? `Info ${s.comments}` : 'Info')
    }
  }

  /** A rope from each mock to its parent, drawn twice: the strand and its twist. */
  private drawLines(kids: Map<string, string[]>) {
    const svg = this.lines
    const parts: SVGElement[] = []
    for (const [p, list] of kids) {
      const a = this.places.get(p)
      if (!a) continue
      for (const k of list) {
        const b = this.places.get(k)
        if (!b) continue
        const d = rope(a, b, this.z)
        for (const cls of ['line', 'line twist']) {
          const path = document.createElementNS(SVG_NS, 'path')
          path.setAttribute('d', d)
          path.setAttribute('class', cls)
          parts.push(path)
        }
      }
    }
    svg.replaceChildren(...parts)
  }

  private card(id: string, parent: HTMLElement): Card {
    const c = this.cards.get(id) ?? newCard(id)
    if (!this.cards.has(id)) { parent.append(c.el); this.cards.set(id, c); unzoom(c.frame, this.z) }
    return c
  }

  /** The last middle and spread of two fingers a frame handed on, on the window. */
  private touch: Fingers | null = null
  /** The device's screen less the window, from the first step of two fingers over a mock (null: the screen's points are not usable). */
  private screenOffset: { x: number; y: number } | null = null

  /** Clicks, links out, scroll edges, keys and gestures from a mock's frame (see the frame script). */
  private onFrameMessage(e: MessageEvent) {
    const d = e.data
    if (typeof d?.uxwoz !== 'string') return
    let c: Card | undefined
    for (const x of this.cards.values()) if (x.frame.contentWindow === e.source) c = x
    if (!c) return
    if (d.uxwoz === 'scroll') {
      // An edge with more beyond it: flat corners, and it fades into the sky.
      c.el.classList.toggle('above', !!d.above)
      c.el.classList.toggle('below', !!d.below)
      c.top = Number(d.top) || 0
      if (this.pinTarget(c.key)) pinHook.size(c.key)
    } else if (d.uxwoz === 'located' && this.pinTarget(c.key)) {
      pinHook.located(c.key, d)
    } else if (d.uxwoz === 'key' && typeof d.key === 'string' && typeof d.code === 'string') {
      // A key pressed in a mock, handed on as if pressed in the app.
      dispatchEvent(new KeyboardEvent('keydown', { key: d.key, code: d.code, shiftKey: !!d.shift, metaKey: !!d.mod }))
    } else if (d.uxwoz === 'touch') {
      this.setLoose(false)
      this.on.focus(c.key)
    } else if (d.uxwoz === 'zoom') {
      // Coordinates inside the frame, in its own pixels; the frame is shown at the canvas's scale.
      const r = c.frame.getBoundingClientRect(), k = r.width / (c.frame.offsetWidth || 1)
      this.moved = performance.now()
      this.zoomBy(Number(d.dy) || 0, r.left + (Number(d.x) || 0) * k, r.top + (Number(d.y) || 0) * k)
    } else if (d.uxwoz === 'pinch') {
      // Two fingers over the mock. A step's points in the frame's pixels were taken where the frame was when the
      // fingers moved, which the canvas may have changed since: put on the window as the frame is now, every step
      // would overshoot the last and the zoom swing. So only the first step is put on the window that way; it gives
      // the screen's offset from the window, and the steps after it use the screen's points (`pinchStep`).
      const last = d.start ? null : this.touch
      this.moved = performance.now()
      this.fitted = this.whole = false
      this.stopGlide()
      const r = c.frame.getBoundingClientRect(), k = r.width / (c.frame.offsetWidth || 1)
      const now = pinchPoint(d, r, k, d.start ? null : this.screenOffset)
      if (!last) { this.screenOffset = now.offset; this.touch = fingersAt(now); return }
      const s = touchStep(last, now)
      this.touch = s.next
      if (s.zoom !== 1) this.setScale(this.z * s.zoom, now.x, now.y)
      this.stage.scrollBy(s.dx, s.dy)
    } else if (d.uxwoz === 'wheel') {
      // Nothing under the pointer (or the finger) in the mock could scroll that way: the gesture scrolls the canvas.
      this.moved = performance.now()
      this.fitted = this.whole = false
      this.stopGlide()
      this.stage.scrollBy(Number(d.dx) || 0, Number(d.dy) || 0)
    } else if ((d.uxwoz === 'open' || d.uxwoz === 'action' || d.uxwoz === 'nowhere') && !fromClick(d, c.secret)) {
      // Not from the frame's own script on a real click (a mock's script posted it): nothing opens, nothing is drawn.
    } else if (d.uxwoz === 'open' && typeof d.url === 'string' && /^https?:\/\/\S+$/i.test(d.url) && d.url.length <= 2000) {
      open(d.url, '_blank', 'noopener,noreferrer')
    } else if (d.uxwoz === 'action' && typeof d.prompt === 'string' && !c.view?.streaming) {
      this.on.action(c.key, d.prompt.slice(0, 500), typeof d.label === 'string' ? d.label.slice(0, 80) : '')
    } else if (d.uxwoz === 'nowhere' && !c.view?.streaming) {
      this.on.action(c.key, '', '')
    }
  }
}
