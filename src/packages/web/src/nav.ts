// Where the user is: the current mock or box, the ← → steps, the address and Back and Forward, the project from the
// server applied, and the tour's last mock coming into view.

import { normalizePrompt } from '@uxwoz/core/keys'
import type { CacheEntry } from '@uxwoz/core'
import type { Box } from './boxes.ts'
import { count, viewed } from './analytics.ts'
import { addStep as addStepTo, addressOf, cameFrom, addressStep, landing, readAddress, restoreTrail, stepOf, stepTo, undrawnStep, type Trail } from './address.ts'
import { canvas, openLast, openTour, side, start } from './app.ts'
import { focusBox, lookAt, seenSoon } from './cards.ts'
import { failed, hint, post } from './net.ts'
import { Said, whyNot } from './plain.ts'
import { shareToken } from './sharing.ts'
import { all, draw } from './screens.ts'
import { renderToolbar } from './bar.ts'
import { drawing, state, store } from './state.ts'

/** `link`: a click in the mock shown before led here. */
export function setCurrent(key: string | null, link = false) {
  const m = state.making
  if (m ? stepNow() === key : state.current === key && !state.box) return
  if (m) m.left = key !== m.key
  // The mock being drawn is current by itself (`drawing`): it is no place to open the project at yet.
  if (m && !m.left) { state.box = null; addStep() }
  else {
    state.current = key
    state.box = null
    saveCurrent(link)
  }
  draw()
  toured()
}

export const currentKey = (app: string) => `uxwoz:current:${normalizePrompt(app)}`
export function saveCurrent(link = false) {
  if (!state.app || !state.current) return
  store.set(currentKey(state.app), state.current)
  addStep(link)
}

// ---- ← and →: every mock or box that became current is a step (address.ts), and an entry of the browser's history

let trail: Trail = { steps: [], at: -1 }
/** A step is being taken by ← →, Back or Forward: it adds none. `pending`: the step ← or → went to, until the
 *  address of it arrives; `click`: a mock's own Back goes there, which keeps the zoom as any click in a mock. */
const walk = { moving: false, pending: null as number | null, click: false }
const stepNow = () => drawing()?.key ?? (state.box ? `box:${state.box}` : state.current)

/** Reaching a mock or box any way but ← and → ends the steps here, as a browser's history does. */
export function addStep(link = false) {
  const s = stepNow()
  if (s && !walk.moving) setTrail(addStepTo(trail, s, link))
}

/** The steps, kept for this tab and project so a reload keeps them (`restoreTrail`). */
const trailKey = () => `uxwoz:trail:${state.app ?? ''}`
function setTrail(t: Trail) {
  trail = t
  try { if (state.app) sessionStorage.setItem(trailKey(), JSON.stringify(t)) } catch { /* private mode */ }
}

/** A project opened: one step, the mock showing. On a reload or the browser's Back and Forward (`restore`) its steps
 *  as this tab left them, when the mock showing is where they were; never on an open from the menu, where the
 *  browser's history behind the page is another project's, nor on an address typed or pasted (no `at` in its entry's
 *  state): the entry before it may be another site's. An edit link has no such entries. */
export function resetTrail(restore = false) {
  restore &&= !!shareToken || typeof history.state?.at === 'number'
  let saved: string | null = null
  try { saved = state.app ? sessionStorage.getItem(trailKey()) : null } catch { /* private mode */ }
  setTrail(restoreTrail(saved, stepNow(), restore, there))
  walk.pending = null
  walk.click = false
}

/** A step still there: a mock drawn or being drawn, or a box shown (a tab's steps from before may name a box that went). */
const there = (s: string) => (s.startsWith('box:') ? !!state.boxes && !side.el.hidden && s.slice(4) in side.sections : state.making?.key === s || !!state.entries.get(s)?.versions.length)

/** The index of the nearest step in a direction that is still there (mocks deleted since are skipped). */
export const trailStep = (dir: 1 | -1) => stepTo(trail, dir, stepNow(), there)

/** In the tour, → with no step ahead goes on to the next mock, the one the current mock's button leads to. */
export function tourNext(): string | null {
  if (!state.tour || state.box || !state.current) return null
  for (const [key, n] of state.tree) if (n.parent === state.current && state.entries.get(key)?.versions.length) return key
  return null
}

/** ← and →: the mock or box looked at before, or after. The browser's history moves along, so its Back and Forward
 *  stay the same steps (an edit link writes no address, so it goes there at once). */
export function walkTrail(dir: 1 | -1) {
  const i = trailStep(dir)
  if (i != null) walkTo(i)
}

/** A mock's own Back: to the mock whose click led to it, the same step as the browser's Back; false when no click did. */
export function walkBack(from: string): boolean {
  const i = trail.steps[trail.at] === from ? cameFrom(trail, there) : null
  if (i != null) walkTo(i, true)
  return i != null
}

function walkTo(i: number, click = false) {
  if (!shareToken && !address.hold) {
    walk.pending = i
    walk.click = click
    return history.go(i - trail.at)
  }
  setTrail({ ...trail, at: i })
  walk.moving = true
  try { goTo(trail.steps[i]!, click) } finally { walk.moving = false }
}

/** A box became current (the bar, the dropdown, a press in it, ← →): a step, and its address. */
export function boxShown() {
  addStep()
  syncAddress()
  renderToolbar()
}

/** Bring a box into view and make it current; in the tour nothing is marked seen, since that would change it. A
 *  navigation: the glide ends at 75% of the box's 100% at least. */
export function showBox(box: Box) {
  if (side.el.hidden || !side.sections[box]) return
  canvas.navigate(() => { if (state.tour) { focusBox(box); canvas.showBox(side.sections[box]) } else lookAt(box) })
  boxShown()
}

/** Make a mock current and glide to it, or a box (`box:<name>`): the dropdown, ← →, Back and Forward, so the glide
 *  ends at 75% of the target's 100% at least; `click`: from a click in a mock, which keeps the zoom. */
export function goTo(step: string, click = false) {
  if (step.startsWith('box:')) return showBox(step.slice(4) as Box)
  if (!there(step)) return
  canvas.moved = performance.now()
  setCurrent(step)
  if (click) canvas.reveal(step)
  else canvas.navigate(() => canvas.reveal(step))
}

/** The tour's last mock (the deepest) came into view: counted once in this browser. */
function toured() {
  if (!state.tour || !state.current) return
  const mocks = all()
  const level = (e: CacheEntry) => state.tree.get(e.key)?.level ?? 0
  const last = mocks.reduce<CacheEntry | undefined>((a, e) => (!a || level(e) >= level(a) ? e : a), undefined)
  if (state.current !== last?.key || store.get('uxwoz:toured')) return
  store.set('uxwoz:toured', '1')
  count('tour-end')
  post('/api/step', { step: 'toured' }).catch(() => {})
}

/** The project as the server sent it: its mocks, Rules and Rules' Undo. */
export function applyMap(map: { entries: CacheEntry[]; boxes?: typeof state.boxes; past?: typeof state.past }) {
  Object.assign(state, { entries: new Map(map.entries.map((e) => [e.key, e])), boxes: map.boxes ?? state.boxes, past: map.past ?? state.past })
  if (state.current && !state.entries.has(state.current)) state.current = null
  draw()
  // New entries in the box being looked at count as seen after a moment, as at a look.
  if (state.box && !side.el.hidden) seenSoon(state.box)
}

// ---- The address: `/m/<project>/<mock>`, `/m/<project>/box-rules`, `/tour/<mock>` (an edit link keeps its own)

/** Counts projects being opened, whose draws are half done, and the page's own opening (from 1, until init has
 * opened what the address names: that never adds a step). `lost`: what the address names could not be loaded, and nothing
 * is open: it stays as it is, to be tried again. */
export const address = { hold: 1, lost: false }

/** Write the address of what shows: a new step whenever the mock or box shown changes, or in place of this one (a
 * reload, Back and Forward); a redraw of the same mock writes nothing. What shows is counted (analytics.ts).
 * A new mock is a step from the start of its draw, so Back leads to the mock before it: with no ID of its own yet, its
 * entry keeps that mock's address and names it in its state (`mock`), and gets its own once it is stored. A project
 * opened meanwhile stops the draw and takes its entry. Each entry's state has the index of its step (`at`). */
export function syncAddress(inPlace = false) {
  if (state.app) address.lost = false
  if (address.hold || address.lost) return
  if (!shareToken) {
    const now = stepNow(), begun = history.state?.mock
    if (drawing()) {
      // A Home begun in the place of another one's draw takes its entry.
      if (begun !== now) history[begun && !there(begun) ? 'replaceState' : 'pushState']({ at: trail.at, mock: now }, '')
    } else {
      const want = addressOf(state.app, state.entries, state.current, state.box, state.tour)
      const stopped = !!begun && !there(begun)
      const how = addressStep(begun && begun !== now ? '' : location.pathname, want, inPlace || begun === now || stopped)
      if (stopped && !inPlace && state.app && want === location.pathname) undrawn(begun) // the same mock again: its own entry is the one before
      else if (how) history[how === 'push' ? 'pushState' : 'replaceState']({ at: trail.at }, '', want)
      // An address opened as it is: its entry says which step it is too, so a reload keeps the steps (`resetTrail`).
      else if (inPlace && typeof history.state?.at !== 'number') history.replaceState({ at: trail.at }, '')
    }
  }
  viewed()
}

/** A new mock's draw failed or was stopped: the browser goes back to the step before it, when it is still on the
 *  mock's. The steps ahead went when the draw began, as at any new step. */
export function undrawn(key: string) {
  setTrail(undrawnStep(trail, key))
  if (shareToken || history.state?.mock !== key) return
  history.replaceState({ at: history.state.at }, '')
  history.back()
}

/** An address that names nothing here (deleted, or another person's): `/`, a word why, and what `/` opens. */
export async function notHere() {
  history.replaceState(null, '', '/')
  hint('That project is not here.')
  await openLast(true)
}

/** Open what the address names; when it could not be loaded, the red pill says so and offers to try again. */
export async function follow(path = location.pathname) {
  if (location.pathname !== path) history.pushState(null, '', path)
  try { await followAddress() } catch (e) {
    address.lost = !state.app
    failed('open the project', e, () => follow(path))
  }
}

/** Open what the address names (a reload, a pasted address, Back and Forward): a project or the tour at a mock or box, or what `/` opens. */
async function followAddress() {
  let at = readAddress(location.pathname)
  if (!at) return openLast(true)
  const tour = at.mid === null
  const root = state.app ? state.entries.get(normalizePrompt(state.app)) : undefined
  const begun = history.state?.mock as string | undefined
  if (state.app && (tour ? state.tour : !state.tour && root?.mid === at.mid)) {
    // The step of a mock no longer being drawn: its own address if it was stored, else the one of the mock before it.
    if (begun && state.making?.key !== begun) {
      history.replaceState({ at: history.state.at }, '', there(begun) ? addressOf(state.app, state.entries, begun) : null)
      at = readAddress(location.pathname)!
    }
    const step = at.box ? `box:${at.box}` : undefined
    const l = step ? null : landing(state.app, state.entries, at.at, tour)
    if (!step && !l) return notHere()
    // A mock deleted since: Home, in place of the dead address, and a word why.
    if (l?.why) { history.replaceState(history.state, '', addressOf(state.app, state.entries, l.entry.key, null, tour) ?? '/'); hint(l.why) }
    const s = history.state?.mock ?? step ?? l!.entry.key
    // Along the steps when it is on them (the one ← or → went to first), so ← and → still lead where they did.
    const p = walk.pending, click = walk.click
    walk.pending = null
    walk.click = false
    const i = stepOf(trail, s, [p, history.state?.at])
    if (i >= 0) setTrail({ ...trail, at: i })
    walk.moving = i >= 0
    // One that shows already (the step before a draw that failed) stays as it is.
    try { if (s !== stepNow() || l?.why) goTo(s, click) } finally { walk.moving = false }
    renderToolbar()
    return
  }
  if (tour) return openTour({ at: at.at, box: at.box }, true)
  const res = await fetch('/api/apps').catch(() => null)
  // 401: a visitor with no person yet has no projects. Any other failure does not say that the project is not here.
  if (!res?.ok && res?.status !== 401) throw new Said(whyNot(res, null))
  const apps = res!.ok ? (await res!.json() as { apps: { app: string; id?: string }[] }).apps : []
  const app = apps.find((a) => a.id === at.mid)?.app
  if (!app) return notHere()
  await start(app, false, { sid: at.at, box: at.box, inPlace: true, begun })
}

// An edit link keeps its own address, so it has nothing to follow.
addEventListener('popstate', () => { if (!shareToken) void follow() })
