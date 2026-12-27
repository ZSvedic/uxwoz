// Comments pinned to parts of a screen, for the player and the app: the anchor a comment sends its frame, the pin
// numbers of a screen's comments, and the layer of gold pins over a frame. The frame finds the parts (`locate`).
// Pins follow their part: a frame that scrolls is asked again, and a part outside the frame's view has no pin.
// Also the labels and lines the player and the Share page show, and the player's frame size, kept here since they need no DOM.

import type { Feedback } from '@uxwoz/core'
import { DEVICES, LEGACY_WIDTH, VIEWPORT_H, pinBoxes, type Device, type PinSide } from '@uxwoz/core/frame'

/** What a frame looks for: the part's words, its tag and its place among the parts with the same tag and words. */
export interface Anchor { id: string; text: string; tag: string; nth: number }
/** Where the frame found an anchor, in the frame's own pixels, and the corner of it the pin sits on (none: top left). */
export interface Spot { id: string; x: number; y: number; w: number; h: number; side?: PinSide }

/** The corner a frame named, if it is one of the four. */
export const sideOf = (v: unknown): PinSide | undefined => (v === 'tl' || v === 'tr' || v === 'bl' || v === 'br' ? v : undefined)

/** A pin's size in the frame's pixels (design/ draws it this size), so it stays inside the layer. */
export const PIN = 22

/** The anchor to locate for a feedback entry; null for one about the whole screen. Old entries have words only. */
export const anchorOf = (f: Feedback): Anchor | null => (f.about ? { id: f.id, text: f.about, tag: f.tag ?? '', nth: f.nth ?? 0 } : null)

/** A screen's comments (of the list given) by time, each with its number: its place by time among all of the mock's
 *  comments, resolved or not, on a part or the whole screen, so Resolve changes no number. A comment the server sent with
 *  its number (`n`: the player gets only the visitor's own) keeps it. `open`: not resolved. */
export function numbered(list: Feedback[]): { f: Feedback; n: number; open: boolean }[] {
  return list.filter((f) => f.kind === 'comment' || f.kind === 'dead')
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((f, i) => ({ f, n: (f as Feedback & { n?: number }).n ?? i + 1, open: !f.resolved }))
}

/** Every comment's number by its id, each mock's counted on its own (the server sends them with the player's). */
export function numbers(all: Feedback[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const screen of new Set(all.map((f) => f.screen))) for (const { f, n } of numbered(all.filter((x) => x.screen === screen))) out.set(f.id, n)
  return out
}

/** A part's words as a label: one space between words, cut at about 40 characters with an ellipsis. */
export const partLabel = (text: string) => { const t = text.replace(/\s+/g, ' ').trim(); return t.length > 40 ? `${t.slice(0, 39).trimEnd()}…` : t }

/** What a comment is about: its part's words, or the whole screen. A field with no words was once called by its tag. */
export const aboutOf = (f: { about?: string; label?: string }) => {
  const t = f.about || f.label || ''
  return /^(input|textarea|select)$/.test(t) ? 'Text field' : partLabel(t) || 'the whole screen'
}
/** Said after `aboutOf` when the part is not in the mock any more. */
export const earlier = ', in an earlier version'
/** The small line under a comment for the owner: who, about what, and whether it was a control not designed yet. */
export const byLine = (f: Feedback) => (f.kind === 'done' ? f.name : `${f.name}, about ${aboutOf(f)}${f.kind === 'dead' || f.label ? ', not designed yet' : ''}`)

/** The player's trail under the screen's name: none while it would only say the name again (the first screen). */
export const trailOf = (titles: string[]) => (titles.length > 1 ? titles : [])

/** The player's visits after opening `key`: a mock already on them (`back`, a link to one before) takes them back to
 *  it; Home starts them again; any other is one more. */
export const visit = (visits: string[], key: string, root: string) => {
  if (key === root) return [key]
  const i = visits.indexOf(key)
  return i >= 0 ? visits.slice(0, i + 1) : [...visits, key]
}

/** A day as "Nov 12", with the year when it is not this year's. */
export const dayOf = (at: string, now = new Date()) => {
  const d = new Date(at)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...d.getFullYear() !== now.getFullYear() && { year: 'numeric' } })
}

/** A handler that loads only while `isOpen` says the pane is open (for a timer and the tab's focus). */
export const whileOpen = (isOpen: () => boolean, load: () => void) => () => { if (isOpen()) load() }
/** How often an open Share or Feedback page reads its list again. */
export const SHARE_REFRESH_MS = 10_000

/** A comment as the owner's Comments shows it: its number, open or not, whether its pin is drawn, and whether its part
 * was not found in the newest version. */
export interface CommentRow { f: Feedback; n: number; open: boolean; pin: boolean; earlier: boolean }

/** A screen's comments for the owner, the open ones by number, then the resolved ones. `located` is the ids its
 * frame found (null until it answers). An edit link sees none. */
export function commentRows(all: Feedback[], screen: string, located: Set<string> | null, editLink = false): CommentRow[] {
  if (editLink) return []
  const rows = numbered(all.filter((f) => f.screen === screen)).map(({ f, n, open }) => {
    const live = open && !!anchorOf(f), found = !!located?.has(f.id)
    return { f, n, open, pin: live && found, earlier: live && !!located && !found }
  })
  return [...rows.filter((r) => r.open), ...rows.filter((r) => !r.open)]
}

/** The open comments of a screen, for the tab's count. */
export const openCount = (all: Feedback[], screen: string, editLink = false) => commentRows(all, screen, null, editLink).filter((r) => r.open).length

/** Whether a spot shows within a layer W × H: a part scrolled out of the frame's view hides its pin. */
export const inLayer = (s: Spot, W: number, H: number) => s.x + s.w > 0 && s.y + s.h > 0 && s.x < W && s.y < H

/** The player's frame: the mock's own size (an old mock without one, 800 × 800), shrunk by `k` to fit `room` px across,
 * and no taller than `tall` px on the window (but never under 240): the mock scrolls inside. */
export function playerFit(device: Device | undefined, room: number, tall = Infinity) {
  const d = device ? DEVICES[device] : { width: LEGACY_WIDTH, height: VIEWPORT_H }
  const k = Math.min(1, Math.max(0.1, room / d.width))
  return { w: d.width, h: Math.round(Math.min(d.height, Math.max(240, tall) / k)), k }
}

/** Where a pin sits by its part: outside it, its sharp corner on the part's corner the frame chose (`side`; none, as
 * from a frame made before corners: top left), so it covers none of the part's words, kept inside a layer W × H. */
export function pinAt(s: Spot, W: number, H: number) {
  const clamp = (v: number, max: number) => Math.max(0, Math.min(v, Math.max(0, max - PIN)))
  const side = s.side ?? 'tl', b = pinBoxes(s, PIN).find((t) => t.side === side)!
  return { left: clamp(b.x, W), top: clamp(b.y, H), side }
}

/** Every pin's place (`pinAt`), in the order given. The frame picks corners that cover no pin before; when all four
 * were taken (or a pin the frame did not see, the card being written, is there) a pin that would cover one placed
 * before it steps right, so each can be seen and clicked, and is a plain circle (no side). */
export function pinSpots(spots: Spot[], W: number, H: number): Map<string, { left: number; top: number; side?: PinSide }> {
  const out = new Map<string, { left: number; top: number; side?: PinSide }>()
  const right = W ? Math.max(0, W - PIN) : Infinity
  for (const s of spots) {
    let at: { left: number; top: number; side?: PinSide } = pinAt(s, W, H)
    const covers = (p: { left: number; top: number }) => [...out.values()].some((q) => Math.abs(q.left - p.left) < PIN && Math.abs(q.top - p.top) < PIN)
    for (let i = 0; i < 50 && covers(at); i++) {
      const left = at.left + PIN + 2
      // At the right edge it goes back to the left side, one row lower.
      // A pin moved off its part's corner is a plain circle: a sharp corner would point into the part's words.
      at = left > right ? { left: 0, top: at.top + PIN + 2, side: undefined } : { left, top: at.top, side: undefined }
    }
    out.set(s.id, at)
  }
  return out
}

/** How far the player moves the mock up so the part being commented on is in the room between `top` (the strip at the
 * top) and `bottom` (the sheet): a part taller than the room shows its top. Negative moves it down. */
export const liftFor = (part: { top: number; bottom: number }, room: { top: number; bottom: number }) =>
  part.top < room.top ? part.top - room.top : Math.max(0, Math.min(part.bottom - room.bottom, part.top - room.top))

/** Where the words of a pin go in a layer W × H: under its part, over it when there is no room below; with no part (a pin
 * in the strip at the top), the layer's top right. */
export function bubbleAt(s: Omit<Spot, 'id'> | null, b: { w: number; h: number }, W: number, H: number) {
  if (!s) return { left: Math.max(0, W - b.w - 8), top: 8 }
  const under = s.y + s.h + 8, over = s.y - b.h - 8
  return { left: Math.max(8, Math.min(s.x + 12, W - b.w - 8)), top: Math.max(8, under + b.h <= H || over < 0 ? Math.min(under, H - b.h - 8) : over) }
}

/**
 * The stylesheets the player's frame takes, in order, for the theme the owner works in: Clean is Pico alone, as on
 * the canvas; Mockup, and anything unknown (a server from before themes), is Pico plus mockup.css.
 */
export const playerThemeFiles = (theme?: string) => (theme === 'clean' ? ['pico'] : ['pico', 'mockup'])

/** The player's tab title: the mock's name and the project's; UXWoz where they are the same. */
export const tabTitle = (mock: string, project: string) => `${mock} · ${project && project !== mock ? project : 'UXWoz'}`

/** How Copy on a share link hands it over: the system's share sheet on a phone that has one, else the clipboard,
 * else the link selected in its field for the person to copy. */
export const copyWay = (nav: { share?: unknown; clipboard?: unknown }, touch: boolean): 'share' | 'clipboard' | 'select' =>
  touch && typeof nav.share === 'function' ? 'share' : nav.clipboard ? 'clipboard' : 'select'

/** A button's own words, kept while it says something else for a moment, and the timer that gives them back. */
const flashes = new WeakMap<object, { label: string; timer?: ReturnType<typeof setTimeout> }>()
/** Say `text` on a button for `ms`, then its own words again; a second flash inside the moment starts the moment again
 * and still gives back the button's own words, not `text`. */
export function flash(b: { textContent: string | null }, text: string, ms = 1500) {
  const f = flashes.get(b) ?? { label: b.textContent ?? '' }
  flashes.set(b, f)
  clearTimeout(f.timer)
  b.textContent = text
  f.timer = setTimeout(() => { b.textContent = f.label; flashes.delete(b) }, ms)
}

/** Draw or update the pins in `host`, a layer over a frame: one per spot with a number, on its part's corner (`pinSpots`);
 * the class tl, tr, bl or br makes the pin's corner on the part sharp; a pin stepped aside has none. */
export function pinLayer(host: HTMLElement, spots: Spot[], numbers: Map<string, number>, onClick: (id: string) => void) {
  const old = new Map([...host.querySelectorAll<HTMLButtonElement>('button.pin')].map((b) => [b.dataset.id!, b]))
  const keep = new Set<string>()
  const W = host.clientWidth, H = host.clientHeight
  const shown = spots.filter((s) => numbers.get(s.id) != null && !(W && H && !inLayer(s, W, H)))
    .filter((s, i, all) => all.findIndex((x) => x.id === s.id) === i)
  const places = pinSpots(shown, W, H)
  for (const s of shown) {
    const n = numbers.get(s.id)!
    keep.add(s.id)
    let b = old.get(s.id)
    if (!b) {
      b = document.createElement('button')
      b.className = 'pin'
      b.dataset.id = s.id
      b.addEventListener('click', () => onClick(s.id))
      host.append(b)
    }
    b.textContent = String(n)
    b.title = `Comment ${n}`
    const at = places.get(s.id)!
    b.style.left = `${at.left}px`
    b.style.top = `${at.top}px`
    if (!at.side || !b.classList.contains(at.side)) { b.classList.remove('tl', 'tr', 'bl', 'br'); if (at.side) b.classList.add(at.side) }
  }
  for (const [id, b] of old) if (!keep.has(id)) b.remove()
}
