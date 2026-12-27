// Comments pinned to parts of a screen, for the player and the app: the anchor a comment sends its frame, the pin
// numbers of a screen's comments, and the layer of gold pins over a frame. The frame finds the parts (`locate`).
// Pins follow their part: a frame that scrolls is asked again, and a part outside the frame's view has no pin.
// Also the labels and lines the player and the Share page show, and the player's frame size, kept here since they need no DOM.

import type { Feedback } from '@uxwoz/core'
import { DEVICES, LEGACY_WIDTH, VIEWPORT_H, type Device } from '@uxwoz/core/frame'

/** What a frame looks for: the part's words, its tag and its place among the parts with the same tag and words. */
export interface Anchor { id: string; text: string; tag: string; nth: number }
/** Where the frame found an anchor, in the frame's own pixels. */
export interface Spot { id: string; x: number; y: number; w: number; h: number; room?: number }

/** A pin's size in the frame's pixels (design/ draws it this size), so it stays inside the layer. */
export const PIN = 22

/** The anchor to locate for a feedback entry; null for one about the whole screen. Old entries have words only. */
export const anchorOf = (f: Feedback): Anchor | null => (f.about ? { id: f.id, text: f.about, tag: f.tag ?? '', nth: f.nth ?? 0 } : null)

/** The comments of the list given by time, each with its number, its place: for the owner, a mock's comments of every
 *  reviewer; for a reviewer, all their own on the project. Resolved ones count, and deleted ones (`gone`), which are not
 *  in the list: so no number changes or is used again. `open`: not resolved. */
export function numbered(list: Feedback[]): { f: Feedback; n: number; open: boolean }[] {
  return list.filter((f) => f.kind === 'comment' || f.kind === 'dead' || f.kind === 'gone')
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((f, i) => ({ f, n: i + 1, open: !f.resolved })).filter((x) => x.f.kind !== 'gone')
}

/** A part's words as a label: one space between words, cut at about 40 characters with an ellipsis. */
export const partLabel = (text: string) => { const t = text.replace(/\s+/g, ' ').trim(); return t.length > 40 ? `${t.slice(0, 39).trimEnd()}…` : t }

/** What a comment is about: its part's words, or the whole screen. A field with no words was once called by its tag. */
export const aboutOf = (f: { about?: string; label?: string }) => {
  const t = f.about || f.label || ''
  return /^(input|textarea|select)$/.test(t) ? 'Text field' : partLabel(t) || 'the whole screen'
}
/** A comment's place, in its reviewer's list: the mock, then the part. */
export const placeOf = (f: Feedback, mock: string) => `${mock}, ${f.about || f.label ? `about ${aboutOf(f)}` : 'whole screen'}`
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

/** A comment as the owner's Comments shows it: its number, open or not, and whether its part was not found in the newest
 * version. */
export interface CommentRow { f: Feedback; n: number; open: boolean; earlier: boolean }

/** A screen's comments for the owner, the open ones by number, then the resolved ones. `located` is the ids its
 * frame found (null until it answers). An edit link sees none. */
export function commentRows(all: Feedback[], screen: string, located: Set<string> | null, editLink = false): CommentRow[] {
  if (editLink) return []
  const rows = numbered(all.filter((f) => f.screen === screen)).map(({ f, n, open }) => {
    return { f, n, open, earlier: open && !!anchorOf(f) && !!located && !located.has(f.id) }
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

/** The spots the pins of the open comments `ids` go to: first the whole mock, W × H, for each one on no part (the whole
 * screen, or a part not in the mock any more), so its pin is in the mock's corner; then the parts `found` names. */
export const withCorner = (spots: Spot[], ids: Iterable<string>, found: Set<string>, W: number, H: number): Spot[] =>
  [...[...ids].filter((id) => !found.has(id)).map((id) => ({ id, x: 0, y: 0, w: W, h: H })), ...spots]

/** Every pin's place in a layer W × H, in the order given: after a line of words with room for it (`room`), level with
 * them; else on its part's top edge, half above it (a quarter for a tall
 * part, as a list's row, so it is not between two rows), its right side at the part's, so the part's words can be read and no neighbour beside it is covered; never outside the layer. A pin that
 * would cover one placed before it steps left along the edge, then a row down, so each can be seen and pressed. */
export function pinSpots(spots: Spot[], W: number, H: number): Map<string, { left: number; top: number }> {
  const out = new Map<string, { left: number; top: number }>()
  const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max ? Math.max(0, max - PIN) : v))
  const taken = (at: { left: number; top: number }) => [...out.values()].some((q) => Math.abs(q.left - at.left) < PIN && Math.abs(q.top - at.top) < PIN)
  for (const s of spots) {
    const after = { left: s.x + s.w + 4, top: clamp(s.y + (s.h - PIN) / 2, H) }
    const fits = () => after.left + PIN <= Math.min(s.x + s.w + (s.room ?? 0), W || Infinity)
    for (let i = 0; i < 50 && fits() && taken(after); i++) after.left += PIN + 2
    if (fits() && !taken(after)) { out.set(s.id, after); continue }
    const right = clamp(s.x + s.w - PIN, W)
    const at = { left: right, top: clamp(s.y - PIN / (s.h < 2 * PIN ? 2 : 4), H) }
    for (let i = 0; i < 50 && taken(at); i++) {
      at.left -= PIN + 2
      if (at.left < Math.max(0, s.x)) { at.left = right; at.top += PIN + 2 }
    }
    out.set(s.id, at)
  }
  return out
}

/** How far the player moves the mock up so the part being commented on is in the room between `top` (the strip at the
 * top) and `bottom` (the sheet): a part taller than the room shows its top. Negative moves it down. */
export const liftFor = (part: { top: number; bottom: number }, room: { top: number; bottom: number }) =>
  part.top < room.top ? part.top - room.top : Math.max(0, Math.min(part.bottom - room.bottom, part.top - room.top))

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

/** Draw or update the pins in `host`, a layer over a frame: one per spot with a number (`pinSpots`). */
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
  }
  for (const [id, b] of old) if (!keep.has(id)) b.remove()
}
