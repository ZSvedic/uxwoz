// The player of a share link: one mock at a time in a frame of its own size that scrolls inside, Back and the trail
// of names. A comment link asks for a name first, then adds comments: a tap uses the app, a hold on a part (the frame
// says which) opens the one sheet, just above the keyboard, with the part in a gold frame over it. A sent comment is a
// numbered pin on its part, which opens the same sheet with its words, to change or delete; *Your 3 comments* lists them
// all in that sheet. Browser dialogs: before words being typed are dropped, and before a comment is deleted. Each visit
// sends its trip (the mocks seen, the dead controls clicked) as it changes.

import type { Feedback } from '@uxwoz/core'
import { FRAME_SANDBOX, framePage, type Device } from '@uxwoz/core/frame'
import { linkTarget } from '@uxwoz/core/keys'
import { askRole, count, viewed } from './analytics.ts'
import { el } from './boxes.ts'
import { showPage } from './mock-frame.ts'
import { aboutOf, anchorOf, earlier, liftFor, numbered, pinLayer, playerFit, placeOf, playerThemeFiles, tabTitle, trailOf, visit, withCorner, type Spot } from './pins.ts'
import { couldNot, whyNot } from './plain.ts'

interface Screen { key: string; name: string; title: string; html: string; device?: Device; parent: string | null }
interface PlayerMap { role: 'view' | 'comment'; app: string; name: string; theme?: string; root: string; screens: Screen[] }

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const token = location.pathname.split('/')[2] ?? ''
const store = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } },
}
const random = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('')
// The visitor's id and name live here; the browser's storage only restores and keeps them, so a browser that
// blocks it can still comment (as a new visitor on each load).
const visitor = store.get('uxwoz:visitor') ?? random()
store.set('uxwoz:visitor', visitor)
// Under `uxwoz:visitor-name` the page before XWZ096 sometimes kept a comment as the name: nobody's is read from there.
let name = store.get('uxwoz:reviewer') ?? ''

let frame = $<HTMLIFrameElement>('frame')
frame.setAttribute('sandbox', FRAME_SANDBOX)
let map: PlayerMap
let css = ''
const byKey = new Map<string, Screen>(), byName = new Map<string, Screen>()
/** The mocks visited in this tab, for Back and the trail; the last one shows. */
let history: string[] = []
const trip = { id: random(), screens: [] as string[], dead: [] as string[] }
/** A trip keeps the first 50 screens and dead clicks, as the server does. */
const addTo = (list: string[], v: string) => { if (list.length < 50) list.push(v) }
/** This visitor's own feedback on this project, from the server, and what they sent since. */
let mine: Feedback[] = []
const current = () => byKey.get(history.at(-1) ?? '')

/** No answer in 15 s is a failure, so a sheet that is sending never stays locked. */
const post = (what: string, body: object) =>
  fetch(`/api/s/${token}/${what}`, { method: 'POST', signal: AbortSignal.timeout?.(15_000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ visitor, name, ...body }) })

let toastTimer: ReturnType<typeof setTimeout> | undefined
function toast(text: string, ms = 2500) {
  const t = $('toast')
  t.textContent = text
  t.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { t.hidden = true }, ms)
}

let tripTimer: ReturnType<typeof setTimeout> | undefined
/** The trip goes to the server a moment after it changes, once there is a name. */
function sendTrip() {
  if (map.role !== 'comment' || !name) return
  clearTimeout(tripTimer)
  tripTimer = setTimeout(() => post('trip', trip).catch(() => {}), 800)
}

// ---- Showing a screen

/** Room under the mock for the line at the bottom; a view link has none. */
const FOOT_H = 64, EDGE = 16
/** How much the mock is shrunk to fit. */
let k = 1
/** The frame has the mock's size and scrolls inside; a wider mock shrinks to fit the window, a taller one gets the
 * window's height, so the line at the bottom covers none of it. */
function layout() {
  const s = current()
  if (!s) return
  const top = $('stage').getBoundingClientRect().top + scrollY
  const fit = playerFit(s.device, innerWidth - 2 * EDGE, document.documentElement.clientHeight - top - EDGE - (map.role === 'comment' ? FOOT_H : EDGE))
  k = fit.k
  frame.style.height = `${fit.h}px`
  Object.assign($('device').style, { width: `${fit.w}px`, transform: k < 1 ? `scale(${k})` : '' })
  Object.assign($('fit').style, { width: `${fit.w * k}px`, height: `${fit.h * k}px` })
  settle()
  drawPins()
  // The frame may be another size, and `k`: where its parts are is asked again.
  locate()
}
addEventListener('resize', layout)
// The strip at the top may grow (its letters load late): the mock moves down and gets that much less.
new ResizeObserver(layout).observe(document.querySelector('.bar')!)

function show(key: string, push = true) {
  const s = byKey.get(key)
  if (!s) return
  if (push) history = visit(history, key, map.root)
  // The stored HTML, as it is.
  // A new frame is asked where its parts are once it has loaded.
  frame.title = `${s.title}, mock`
  frame = showPage(frame, framePage(s.html, css, true), () => {
    tellFrame()
    locate()
  })
  $('name').textContent = s.title
  // The partner's tab: the mock's name and Home's, not the sentence the owner typed to start the project.
  document.title = tabTitle(s.title, project())
  // Home has no Back and no trail: it would only say its name again.
  $('back').hidden = history.length < 2
  $('trail').replaceChildren(...trailOf(history).flatMap((k, i) => {
    const t = byKey.get(k)?.title ?? '?'
    const b = i === history.length - 1 ? el('span', '', t) : el('button', '', t)
    if (b instanceof HTMLButtonElement) b.addEventListener('click', () => { if (!leave()) return; history = history.slice(0, i + 1); show(k, false) })
    return i ? [' → ', b] : [b]
  }))
  // A new mock: no sheet, its pins once the frame says where its parts are.
  closeSheet()
  located = null
  spots = []
  asked++
  addTo(trip.screens, s.title)
  sendTrip()
  layout()
  scrollTo(0, 0)
  bringUnsent()
}
/** The project's name, or Home's: not the sentence the owner typed to start it. */
const project = () => (map.name !== map.app ? map.name : byKey.get(map.root)?.title ?? '')

interface Part { text: string; tag: string; nth: number; x: number; y: number; w: number; h: number }
/** A part as the frame described it, checked; null without words. */
function partOf(d: any): Part | null {
  if (typeof d?.text !== 'string' || !d.text) return null
  const n = (v: unknown) => (Number.isFinite(v) ? Math.round(v as number) : 0)
  return { text: d.text.slice(0, 120), tag: typeof d.tag === 'string' ? d.tag : '', nth: Math.max(0, n(d.nth)), x: n(d.x), y: n(d.y), w: n(d.w), h: n(d.h) }
}

/** The mock an action opens (`back` is the mock this one hangs under), or undefined: not designed yet. */
function target(action: string): Screen | undefined {
  const t = linkTarget(action)
  return !t ? undefined : 'back' in t ? byKey.get(current()?.parent ?? map.root) : t.name === 'home' ? byKey.get(map.root) : byName.get(t.name)
}
/** A click on a control that leads nowhere: said, and nothing opens by itself. */
const nowhere = (words: string) => (map.role === 'comment' ? toast('Not designed yet. Hold it to say what you expected.', 4000) : toast(words))

/** A click in the mock: open the mock it names, else it is a dead control. */
function go(action: string, label: string) {
  // While the sheet is open a press uses nothing: only the mock's own script could have sent this.
  if (!current() || sheetOpen()) return
  const t = linkTarget(action)
  // Back is the page's own ← Back: to the mock the visitor came from.
  if (t && 'back' in t && history.length > 1) return back()
  const to = target(action)
  if (to) { if (to !== current()) show(to.key); return }
  addTo(trip.dead, label || 'a control')
  sendTrip()
  nowhere('Not designed yet')
}

/** Whether the press that held a part may still be down. */
let pressed = false
// Keep one in the page, whatever it does: without it an iPhone gives the frame's script no finger going down, only
// clicks, so no hold (seen in Safari on iOS, 2026-12-27).
addEventListener('pointerdown', () => { pressed = false }, true)
/** A mouse's button came up after a hold: on to the field. A finger does not go there: an iPhone would ring the field and
 * open no keyboard. */
const released = () => { if (pressed && draft && !draft.f) words.focus({ preventScroll: true }); pressed = false }
// The sheet may have come up under the pointer: then the button comes up over the page, and the frame hears nothing.
addEventListener('pointerup', (e: PointerEvent) => { if (e.pointerType === 'mouse') released() }, true)

addEventListener('message', (e) => {
  const d = e.data
  if (e.source !== frame.contentWindow || typeof d?.uxwoz !== 'string') return
  // The mock scrolled inside its frame (or grew): its pins are asked for again, and follow; an edge with more beyond
  // it has flat corners and fades, as on the canvas.
  if (d.uxwoz === 'scroll') {
    $('device').classList.toggle('above', !!d.above)
    $('device').classList.toggle('below', !!d.below)
    locate()
  }
  else if (d.uxwoz === 'open' && !sheetOpen() && typeof d.url === 'string' && /^https?:\/\/\S+$/i.test(d.url) && d.url.length <= 2000) open(d.url, '_blank', 'noopener,noreferrer')
  else if (d.uxwoz === 'nowhere') { if (!sheetOpen()) nowhere('This control leads nowhere yet.') }
  else if (d.uxwoz === 'wheel') scrollBy(Number(d.dx) || 0, Number(d.dy) || 0)
  else if (d.uxwoz === 'action' && typeof d.prompt === 'string') go(d.prompt, typeof d.label === 'string' ? d.label.slice(0, 80) : '')
  // A tap beside the sheet closes it while nothing is typed in it.
  else if (d.uxwoz === 'tapped') { if (!typing()) cancel() }
  else if (d.uxwoz === 'hold' && map.role === 'comment') held(partOf(d.part), d.dead === true || typeof d.action === 'string' && !!d.action && !target(d.action))
  else if (d.uxwoz === 'released') released()
  else if (d.uxwoz === 'located' && d.n === asked && Array.isArray(d.spots)) {
    spots = d.spots.filter((x: any) => typeof x?.id === 'string').map((x: any) => { const p = partOf({ ...x, text: '-' })!; return { id: x.id as string, x: p.x * k, y: p.y * k, w: p.w * k, h: p.h * k, room: (Number(x.room) || 0) * k } })
    // Found counts a part scrolled out of view too: only a part not in the mock any more is about an earlier version.
    located = new Set([...spots.map((x) => x.id), ...Array.isArray(d.away) ? d.away.filter((x: unknown) => typeof x === 'string') : []])
    if (located.has(reach)) reach = ''
    drawAbout()
    settle()
    drawPins()
  }
  else if (d.uxwoz === 'key' && d.key === 'Escape') cancel()
})

function back() {
  if (history.length < 2 || !leave()) return
  history.pop()
  show(history.at(-1)!, false)
}
$('back').addEventListener('click', back)

// ---- Feedback (comment links only)

/** What the sheet is about: a new comment on a part, a control not designed yet (`label`) or the whole screen, or one of
 * the reviewer's own (`f`). While it is `sending`, its button says so and a second Send does nothing. */
interface Draft { part?: Part; label?: string; f?: Feedback; sending?: boolean }
let draft: Draft | null = null
/** Whether the sheet lists the reviewer's comments. */
let listing = false
const sheetOpen = () => !!draft || listing
/** Where the page was scrolled to before the sheet, for after: a phone's keyboard moves it. */
let before = 0
/** What opened the sheet by a key, as a selector: the keyboard's place is given back to it after. */
let opener = ''
/** Words whose sending failed after the visitor left their mock (`key`): the sheet opens with them again there, one at a
 * time. */
let unsent: { key: string; draft: Draft; text: string }[] = []
/** The comment to scroll to in its mock, once the frame finds it. */
let reach = ''
/** The ids of this mock's comments the frame found, and where; null until it answers. */
let located: Set<string> | null = null
let spots: Spot[] = []
/** Counts the asks (and the mocks shown): `locate` carries it, and only the answer to the latest ask counts. */
let asked = 0

const words = $<HTMLTextAreaElement>('words')
/** Whether the open sheet has words that are not kept anywhere yet. */
const typing = () => !!draft && words.value.trim() !== (draft.f?.text ?? '').trim() && (!!draft.f || !!words.value.trim())
/** Closing the sheet or leaving the mock loses the words being written: ask first, unless they are on their way. */
const leave = () => !typing() || !!draft?.sending || confirm('Discard what you wrote?')
addEventListener('beforeunload', (e) => { if (typing() || unsent.length) e.preventDefault() })

/** The reviewer's own comments on the whole project, numbered. */
const own = () => numbered(mine)
/** The frame says what is held in it (a comment link only); with the sheet open a press there uses nothing. */
const tellFrame = () => { if (map.role === 'comment') frame.contentWindow?.postMessage({ uxwoz: 'hold', only: sheetOpen() }, '*') }

/** A part held (`dead`: a control not designed yet), or none: the page itself. A new comment being written moves to it and keeps its words. */
function held(part: Part | null, dead: boolean) {
  if (draft?.sending || draft?.f && typing()) return
  pressed = true
  const d: Draft = { ...part && { part }, ...part && dead && { label: part.text.slice(0, 80) } }
  if (draft && !draft.f) {
    draft = d
    drawSheet()
    drawPins()
    locate()
  } else openSheet(d)
}

/** Open the sheet; with `text`, words that were not sent. `by`: what a key pressed to open it. */
function openSheet(d: Draft | null, text = d?.f?.text ?? '', by = '') {
  // Why the words were not sent stays.
  if (!text || d?.f) $('toast').hidden = true
  if (!sheetOpen()) before = scrollY
  draft = d
  listing = !d
  if (by) opener = by
  words.value = text
  $('foot').hidden = true
  $('sheet').hidden = false
  drawSheet()
  // Not the field: a phone's keyboard comes when it is tapped.
  $('sheet').focus({ preventScroll: true })
  tellFrame()
  drawPins()
  locate()
}
/** Close the sheet; what it held is gone. */
function closeSheet() {
  if (!sheetOpen()) return
  draft = null
  listing = false
  reach = ''
  words.blur()
  $('sheet').hidden = true
  tellFrame()
  scrollTo(0, before)
  settle()
  drawPins()
  if (opener) document.querySelector<HTMLElement>(opener)?.focus({ preventScroll: true })
  opener = ''
}
/** ✕, Esc and a tap beside the sheet. */
function cancel() {
  if (!sheetOpen() || draft?.sending || !leave()) return
  closeSheet()
  bringUnsent()
}
$('close').addEventListener('click', cancel)
addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.isComposing) cancel() })
$('whole').addEventListener('click', (e) => { openSheet({}, '', e.detail ? '' : '#whole'); words.focus({ preventScroll: true }) })
$('mine').addEventListener('click', (e) => openSheet(null, '', e.detail ? '' : '#mine'))

/** One of the reviewer's own comments in the sheet, on its mock. */
function openMine(f: Feedback, by = '') {
  if (f.screen !== current()?.key && byKey.has(f.screen)) show(f.screen)
  // Words that were not sent wait on that mock: they come first.
  if (draft) return
  reach = f.id
  openSheet({ f }, f.text, by)
}

/** What the sheet is about, in its first line. */
function drawAbout() {
  const f = draft?.f, gone = f && (!byKey.has(f.screen) || anchorOf(f) && located && !located.has(f.id))
  $('about').replaceChildren(...draft ? ['About ', el('b', '', aboutOf(f ?? { about: draft.part?.text })), `${gone ? earlier : ''}${f?.resolved ? ' · Resolved' : ''}`] : [el('b', '', 'Your comments')])
}

/** The sheet as it is now: the field, as tall as its words, and its buttons; or the list. */
function drawSheet() {
  const send = $<HTMLButtonElement>('send'), f = draft?.f, busy = !!draft?.sending
  // What is on its way can be neither called back nor changed; what the owner resolved stays.
  words.readOnly = busy || !!f?.resolved
  send.disabled = $<HTMLButtonElement>('close').disabled = $<HTMLButtonElement>('remove').disabled = busy
  send.textContent = busy ? 'Sending…' : f ? 'Save' : 'Send'
  send.hidden = !!f?.resolved
  $('remove').hidden = !f || !!f.resolved
  $('composer').hidden = listing
  $('list').hidden = !listing
  $('list').replaceChildren(...listing ? own().map(({ f, n }) => {
    const b = el('button', '', el('span', 'dot', String(n)),
      el('div', '', el('b', '', f.text ?? ''), el('small', '', `${placeOf(f, byKey.get(f.screen)?.title ?? f.title)}${f.resolved ? ' · Resolved' : ''}`)), el('span', 'go', '›'))
    b.addEventListener('click', () => { const by = opener; closeSheet(); openMine(f, by) })
    return b
  }) : [], el('p', '', 'Hold any part to comment.'))
  drawAbout()
  words.style.height = ''
  words.style.height = `${Math.min(120, words.scrollHeight + 4)}px`
  settle()
}
words.addEventListener('input', drawSheet)

/** The box of the part the sheet is about, in the pins' layer; for the whole screen the layer, less its gold frame; null
 * for the list and for a part that is not in sight. */
function heldBox(): Omit<Spot, 'id'> | null {
  if (!draft) return null
  const W = $('pins').clientWidth, H = $('pins').clientHeight, p = draft.part, f = draft.f
  if (f ? !anchorOf(f) : !p) return f && !byKey.has(f.screen) ? null : { x: 7, y: 7, w: W - 14, h: H - 14 }
  const s = spots.find((x) => x.id === (f?.id ?? 'new')) ?? (p && { ...p, x: p.x * k, y: p.y * k, w: p.w * k, h: p.h * k })
  if (!s) return null
  const y = Math.max(0, s.y), x = Math.max(0, s.x)
  return { x, y, w: Math.min(W, s.x + s.w) - x, h: Math.min(H, s.y + s.h) - y }
}
/** The sheet sits on the keyboard, whatever its height, and the mock moves up so the part stays in view over it. */
function settle() {
  const v = window.visualViewport
  const keys = draft && v ? Math.max(0, document.documentElement.clientHeight - v.height - v.offsetTop) : 0
  $('dock').style.bottom = `${keys}px`
  let lift = 0
  const b = draft && (draft.part || draft.f && anchorOf(draft.f)) ? heldBox() : null
  if (b) {
    const top = $('stage').getBoundingClientRect().top + EDGE
    // An open keyboard shows a piece of the page, which it may have moved: the piece's top, where rectangles are measured.
    const room = { top: Math.max(v ? v.pageTop - scrollY : 0, document.querySelector('.bar')!.getBoundingClientRect().bottom) + 12, bottom: $('sheet').getBoundingClientRect().top - 12 }
    lift = liftFor({ top: top + b.y, bottom: top + b.y + b.h }, room)
  }
  $('fit').style.transform = lift ? `translateY(${-lift}px)` : ''
}
for (const n of ['resize', 'scroll']) window.visualViewport?.addEventListener(n, settle)

/** This mock's words that were not sent open in the sheet again, once it is free. */
function bringUnsent() {
  const key = current()?.key, u = unsent.find((x) => x.key === key)
  if (!u || sheetOpen()) return
  unsent = unsent.filter((x) => x !== u)
  openSheet(u.draft, u.text)
}
/** Send what the sheet holds; the server's answer, or null when it did not go: why is said, and the words stay. */
async function deliver(d: Draft, key: string, title: string, body: object, text: string, could: string) {
  d.sending = true
  drawSheet()
  const res = await post('feedback', body).catch(() => null)
  const b = await res?.json().catch(() => null)
  d.sending = false
  if (draft === d) drawSheet()
  if (res?.ok) return b ?? {}
  // Its mock was left meanwhile: the words wait there.
  const left = draft !== d
  toast(`Could not ${could}: ${whyNot(res, b)}${left ? `. Your words are kept on ${title}.` : ''}`, 8000)
  if (left) { unsent.push({ key, draft: d, text }); bringUnsent() }
  return null
}
// Enter sends, Shift+Enter adds a line.
words.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $<HTMLFormElement>('composer').requestSubmit() } })
$('composer').addEventListener('submit', async (e) => {
  e.preventDefault()
  const d = draft, s = current(), text = words.value.trim()
  if (!d || !s || d.sending || d.f?.resolved) return
  if (!text) return words.focus()
  if (d.f) {
    if (typing() && !await deliver(d, s.key, s.title, { id: d.f.id, text }, text, 'save')) return
    d.f.text = text
    done(d, 'Saved.')
    return
  }
  // Holding another part made another draft: `d` is this one.
  const f = { kind: 'comment', screen: s.key, title: s.title, text, ...d.label && { label: d.label }, ...d.part && { about: d.part.text, tag: d.part.tag, nth: d.part.nth } }
  const b = await deliver(d, s.key, s.title, f, text, 'send')
  if (!b) return
  count('review-comment')
  mine.push({ at: new Date().toISOString(), ...b, visitor, name, ...f } as Feedback)
  done(d, 'Sent. Hold another part to comment.')
})
$('remove').addEventListener('click', async () => {
  const d = draft, s = current(), f = d?.f
  if (!d || !f || !s || d.sending || !confirm('Delete this comment?')) return
  if (!await deliver(d, s.key, s.title, { id: f.id, remove: true }, words.value, 'delete')) return
  f.kind = 'gone'
  done(d, 'Deleted.')
})
/** The server has it: the sheet closes, if it is still about it, and the pins follow. */
function done(d: Draft, said: string) {
  if (draft === d) closeSheet()
  toast(said, 4000)
  locate()
  drawPins()
  bringUnsent()
}

/** Ask the frame where this mock's open, anchored comments are, and the part the sheet is about; what shows follows
 * its answer. */
function locate() {
  if (map.role !== 'comment') return
  const anchors = own().filter((x) => x.f.screen === current()?.key && (x.open || x.f === draft?.f)).map((x) => anchorOf(x.f)).filter((a) => a != null)
  if (draft?.part) anchors.push({ id: 'new', text: draft.part.text, tag: draft.part.tag, nth: draft.part.nth })
  frame.contentWindow?.postMessage({ uxwoz: 'locate', n: ++asked, anchors, show: reach }, '*')
}

/** The pins, one on each part with an open comment, none while the sheet is open; the gold frame on the part it is about;
 * and the line at the bottom. */
function drawPins() {
  if (map.role !== 'comment') return
  const layer = $('pins'), all = own(), here = all.filter((x) => x.open && x.f.screen === current()?.key)
  // One on the whole screen, or on a part that is gone, is in the mock's corner.
  const pins = new Map(here.map((x) => [x.f.id, x.n]))
  pinLayer(layer, sheetOpen() || !located ? [] : withCorner(spots, pins.keys(), located, layer.clientWidth, layer.clientHeight), pins, (id) => {
    const f = mine.find((x) => x.id === id)
    if (f) openMine(f, document.activeElement?.matches(`[data-id="${id}"]:focus-visible`) ? `[data-id="${id}"]` : '')
  })
  for (const { f, n } of here) layer.querySelector(`[data-id="${f.id}"]`)?.setAttribute('aria-label', `Comment ${n}: ${f.text}`)
  layer.querySelector('.held')?.remove()
  const b = heldBox()
  if (b) {
    const ring = el('div', 'held')
    Object.assign(ring.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` })
    layer.append(ring)
  }
  $('foot').hidden = sheetOpen()
  $('hint').hidden = !!all.length
  $('mine').hidden = !all.length
  $('mine').textContent = `Your ${all.length} comment${all.length > 1 ? 's' : ''}`
}

// ---- Start

/** A link that shows nothing: why, and a way to the site. */
function note(text: string) {
  $('stage').hidden = true
  const home = el('a', '', 'Go to UXWoz') as HTMLAnchorElement
  home.href = '/'
  $('note').replaceChildren(el('p', '', text), home)
  $('note').hidden = false
  $('name').textContent = 'UXWoz'
}

async function init() {
  const res = await fetch(`/api/s/${token}/map`)
  if (!res.ok) return note((await res.json().catch(() => null))?.error ?? 'This link does not work any more.')
  map = await res.json()
  for (const s of map.screens) { byKey.set(s.key, s); byName.set(s.name, s) }
  if (!byKey.has(map.root)) return note('Nothing to show yet.')
  viewed()
  askRole()
  css = (await Promise.all(playerThemeFiles(map.theme).map((t) => fetch(`/themes/${t}.css`).then((r) => r.text())))).join('\n')
  if (map.role === 'comment') {
    const got = await fetch(`/api/s/${token}/feedback?visitor=${visitor}`).then((r) => r.json()).catch(() => null)
    mine = Array.isArray(got?.feedback) ? got.feedback : []
  }
  if (map.role === 'comment' && !name) return hello()
  start()
}

function start() {
  $('stage').hidden = false
  show(map.root)
}

/** The first comment link opened in this browser: what this is and the visitor's name, before the mock. */
function hello() {
  $('stage').hidden = true
  $('name').textContent = document.title = project()
  $('helloTitle').textContent = `Try ${project()}`
  $('hello').hidden = false
  if (matchMedia('(pointer: fine)').matches) $('who').focus()
}
$('hello').addEventListener('submit', (e) => {
  e.preventDefault()
  name = $<HTMLInputElement>('who').value.trim()
  if (!name) return $('who').focus()
  store.set('uxwoz:reviewer', name)
  $('hello').hidden = true
  $('who').blur()
  start()
})

init().catch((e) => { console.warn(e); note(`${couldNot('load this project')}.`) })
