// The browser side: builds the canvas and the box beside it, opens and closes projects and the tour, and starts the
// page. screens.ts, nav.ts, cards.ts, bar.ts, menu.ts and net.ts do the rest; state.ts holds what they share.
// Those modules import each other in a circle, so the code at their top level (listeners, loops) may use only
// its own module and state.ts; anything else waits inside a function. Bun's dev server fails the page otherwise.

import { screenKey, sentenceOf } from '@uxwoz/core/keys'
import { plannedScreens } from '@uxwoz/core/tree'
import type { CacheEntry } from '@uxwoz/core'
import type { Device } from '@uxwoz/core/frame'
import { createSide, openField, type Box } from './boxes.ts'
import { Canvas } from './canvas.ts'
import { accountClosed, closeCard, focusBox, onTool, unseen } from './cards.ts'
import { endExampleHint, failed, hint, mapOf, post, settle, showError, showLasting, themeCss } from './net.ts'
import { Said, whyNot } from './plain.ts'
import { landing, readAddress } from './address.ts'
import { address, applyMap, boxShown, currentKey, follow, goTo, notHere, resetTrail, setCurrent, showBox, syncAddress, tourNext, trailStep, undrawn, walkTrail } from './nav.ts'
import { again, movedTo, all, cardClosed, draw, echo, labelOf, onAction, openScreen, stopMaking, treeParent } from './screens.ts'
import { closeMenus, initBar } from './bar.ts'
import { bringBack, closeMenu, drawAgain, initMenu, loadRecent, openMenu, recent, tellBack } from './menu.ts'
import { isThere } from './new-project.ts'
import { editLinkApp, loadShared, renderPage, shareToken } from './sharing.ts'
import { initAccount } from './account-ui.ts'
import { initBack } from './back.ts'
import { initFocus, toMock } from './focus.ts'
import { $, drawing, generate, state, store } from './state.ts'
import './design/fx.ts' // the speaker and the whoosh

export const side = createSide()
// A press in the box makes it current (a step). Its buttons and the card it flipped to leave things as they are. Only a
// press on the box already current edits a field.
side.sections.rules.addEventListener('pointerdown', (e) => {
  const t = e.target as Element
  if (t.closest('.acts, .flip') || echo()) return
  if (state.box) openField(t)
  focusBox('rules')
  boxShown()
})
export const canvas = new Canvas($('stage'), {
  action: onAction,
  focus: (key) => { if (!echo()) setCurrent(key) },
  tool: onTool,
  zoomed: (z) => { $('zoomPct').textContent = `${Math.round(z * 100)}%`; settle() },
}, side.el)

// ---- Projects

/**
 * Open a project: its mocks from the cache, else (unless `make` is false) its Home. `at`: the mock (`sid`) or box its
 * address names (else the mock last looked at here), whether the address changes in place, and the mock its history
 * entry was `begun` for: shown if it was stored since, else its step goes. `device`: the size of a Home drawn now;
 * with `bySize` (New project), `app` is a sentence, and the project of it at that size opens, or is made. The id of the
 * project opened; null when a newer open took over, or there was none.
 */
export async function start(app: string, make = true, at: { sid?: string | null; box?: Box | null; inPlace?: boolean; device?: Device; bySize?: boolean; begun?: string } = {}) {
  // Its draws write no address until it is open: then one, as a new step unless in place.
  address.hold++
  try { return await openProject(app, make, at.sid, at.box ?? null, at.device, !!at.bySize, !!at.inPlace, at.begun) } finally { address.hold--; syncAddress(at.inPlace) }
}

/** A project's boxes and their Undo, as none: the map of the project opened brings its own. */
const noBoxes = () => { state.boxes = null; state.past = { rules: [] } }

/** `restore`: opened by a reload or the browser's Back and Forward (in place), so the tab's steps come back. */
async function openProject(asked: string, make: boolean, sid: string | null | undefined, box: Box | null, device: Device | undefined, bySize: boolean, restore: boolean, begun?: string): Promise<string | null> {
  showError(null)
  endExampleHint(sentenceOf(asked))
  const n = ++state.starts
  const res = await mapOf(asked, bySize ? device : undefined)
  // 401: a first-time visitor of the public app, who has no person (and so no projects) until the first mock.
  if (!res.ok && res.status !== 401) throw new Said(whyNot(res, null))
  const map = res.ok ? await res.json() as { app?: string; entries: CacheEntry[] } : { entries: [] }
  if (n !== state.starts) return null // a newer project was opened meanwhile
  // Its id: as its Home has it, else (none yet) as the server says.
  const id = bySize ? map.app ?? asked : asked, app = map.entries.find((e) => e.key === screenKey(id, null))?.app ?? id
  if (!make && !map.entries.length) {
    store.set('uxwoz:app', '')
    if (sid !== undefined) await notHere()
    return null
  }
  // The project is there (or is to be made): a design still drawn for the one open before stops.
  stopMaking()
  noBoxes()
  state.app = app
  state.tour = false
  state.flip = state.box = null
  store.set('uxwoz:app', app)
  generate.classList.remove('open')
  applyMap(map)
  const root = screenKey(app, null)
  // The mock the address names; one deleted since lands on Home, with a word why.
  const l = sid !== undefined && !box ? landing(app, state.entries, sid) : null
  if (sid !== undefined && !box && !l) { await notHere(); return null }
  const made = begun && state.entries.get(begun)?.versions.length ? state.entries.get(begun) : undefined
  const named = made ?? l?.entry
  if (l?.why) hint(l.why)
  const saved = named?.key ?? store.get(currentKey(app))
  state.current = saved && state.entries.get(saved)?.versions.length ? saved : state.entries.get(root)?.versions.length ? root : null
  resetTrail(restore)
  if (begun && !made) undrawn(begun)
  // A first Home: a step from the start of its draw, as any new mock, so Back leads to the project open before; the
  // address stays that one's until Home is stored.
  if (!state.entries.has(root)) {
    address.hold--
    try { await openScreen(null, null, null, device); return app } finally { address.hold++ }
  }
  await draw()
  loadShared()
  // The current mock at 100%.
  canvas.fit(state.current ?? root)
  if (box) showBox(box)
  else toMock()
  return app
}

/** The tour: a read-only project from /api/tour, at the mock (by name) or box its address names, else its first mock. */
export async function openTour(at: { at?: string | null; box?: Box | null } = {}, inPlace = false) {
  address.hold++
  try {
    showError(null)
    endExampleHint()
    const n = ++state.starts
    const res = await fetch('/api/tour')
    if (!res.ok) throw new Said(whyNot(res, null))
    const map = await res.json() as { entries: CacheEntry[] }
    if (n !== state.starts) return
    const app = map.entries[0]?.app
    if (!app) throw new Error('the tour is missing')
    stopMaking()
    noBoxes()
    Object.assign(state, { app, tour: true, flip: null, box: null })
    generate.classList.remove('open')
    applyMap(map)
    const l = landing(app, state.entries, at.at ?? null, true)
    if (l?.why) hint(l.why)
    // The steps are matched against the mock the address names; setCurrent then shows it.
    state.current = l?.entry.key ?? null
    resetTrail(inPlace)
    state.current = null
    if (l) { setCurrent(l.entry.key); canvas.fit(l.entry.key) } else await draw()
    if (at.box) showBox(at.box)
    else toMock()
  } finally { address.hold--; syncAddress(inPlace) }
}

/** What `/` opens: the project open last here, else the newest in Recent (`except` one just deleted), else the tour. */
export async function openLast(inPlace = false, except?: string) {
  const last = store.get('uxwoz:app')
  if (last && last !== except) { await start(last, false, { inPlace }); if (state.app) return }
  await loadRecent()
  const newest = recent().find((a) => a.app !== except)
  if (newest) { await start(newest.app, false, { inPlace }); if (state.app) return }
  await openTour({}, inPlace)
}

/**
 * Signed in: Recent is the account's. The open project came along with its address, but under a new id when the account
 * had its sentence at another size, or gave way to the account's own of that sentence and size: opened again from there,
 * where it was. Then the request the meter refused is sent again.
 */
async function signedIn() {
  const app = state.app, home = app && !state.tour ? state.entries.get(screenKey(app, null)) : undefined
  await loadRecent()
  if (app && home && app === state.app) {
    const size = home.versions[0]?.device
    const now = (recent().find((a) => a.id === home.mid) ?? recent().find((a) => isThere({ text: app, size }, [a])))
    if (now && (now.app !== app || now.id !== home.mid)) {
      const at = readAddress(location.pathname)
      movedTo(app, now.app)
      await start(now.app, false, { sid: now.id === home.mid ? at?.at : null, box: at?.box, inPlace: true }).catch((e) => failed('open the project', e))
    }
  }
  void again()
}

export function closeMockup() {
  state.busy?.abort()
  store.set('uxwoz:app', '')
  noBoxes()
  Object.assign(state, { app: null, tour: false, entries: new Map(), current: null, box: null, making: null, revising: null, flip: null })
  resetTrail()
  loadRecent()
  draw()
}

$('startOver').addEventListener('click', () => { closeMenus(); deleteApp(true).catch((e) => failed('start over', e)) })
$('deleteApp').addEventListener('click', () => { closeMenus(); deleteApp(false).catch((e) => failed('open the next project', e)) })

/** Delete every mock of the open project, after asking; then draw Home again, or open the newest other project, or the tour. */
async function deleteApp(again: boolean) {
  const app = state.app
  if (!app || state.tour) return
  const n = state.entries.size
  if (!n) return hint() // its Home is being drawn: nothing to delete yet
  const what = `${n === 1 ? 'the only mock of this project' : `all ${n} mocks of this project`} and its rules, with its reviewer links and their feedback`
  if (!confirm(again ? `Start over? This deletes ${what} and draws Home again.` : `Delete ${what}?`)) return
  state.busy?.abort()
  // Start over draws Home again at the project's size, not the window's, and the project keeps its name.
  const home = state.entries.get(screenKey(app, null)), device = home?.versions[0]?.device
  const res = await post('/api/delete-app', { app }).catch(() => null)
  if (!res?.ok) return showError('Could not delete the project')
  store.set(currentKey(app), '')
  if (again) { loadRecent(); return drawAgain(app, device, home?.project) }
  store.set('uxwoz:app', '')
  await openLast(true, app)
}


async function init() {
  bringBack()
  initFocus()
  initBack({ open: () => !!state.flip, close: closeCard })
  const cfg = await (await fetch('/api/config')).json()
  if (cfg.warning) showError(cfg.warning)
  initBar({
    canvas,
    canStep: (dir) => trailStep(dir) != null || (dir === 1 && tourNext() != null),
    walk: (dir) => { const next = dir === 1 && trailStep(1) == null ? tourNext() : null; if (next) goTo(next); else walkTrail(dir) },
    look: showBox,
    go: (key) => { goTo(key); toMock() },
    make: (e) => { if (state.tour) return; if (state.making?.key === e.key) return goTo(e.key); if (state.busy) return hint(); openScreen(`@${e.name}`, e.parent!.key, e.parent!.label) },
    view: () => ({
      app: state.app, current: state.current, box: state.box, making: drawing() && (drawing()!.version?.name || drawing()!.name), hasBoxes: !!state.boxes && !side.el.hidden,
      mocks: [...all(), ...plannedScreens(all()).map((e) => ({ ...e, planned: true }))],
    }),
    parentOf: treeParent,
    nameOf: labelOf,
    unseen: (box) => (state.tour ? 0 : unseen(box).length), // the tour counts nothing new
    openMenu,
    closeMenu,
  })
  initMenu(cfg)
  initAccount({ post, showError, closeMenus, signedUp: signedIn, dismissed: () => { cardClosed(); accountClosed(); showLasting() }, roleChanged: () => { renderPage(); loadShared(); showLasting() }, say: (t) => hint(t) }, { ...cfg, editLink: !!shareToken })
  state.themes = cfg.themes
  const theme = store.get('uxwoz:theme')
  state.theme = state.themes.some((t) => t.id === theme) ? theme! : cfg.defaultTheme
  await loadRecent()
  await themeCss(state.theme)
  // An address opens its project or the tour at its mock or box; else `/` opens the project open last, the newest,
  // or the tour. An edit link keeps its own address. Until then no draw writes an address; then it replaces this one.
  try {
    if (!shareToken && readAddress(location.pathname)) return await follow()
    if (shareToken) {
      // An edit link opens in the theme the owner works in.
      const last = await editLinkApp()
      if (last && state.themes.some((t) => t.id === last.theme)) { state.theme = last.theme; await themeCss(state.theme) }
      if (last) return await start(last.app, false, { inPlace: true })
    }
    else return await openLast(true)
    draw()
  } finally { address.hold--; syncAddress(true); tellBack() }
}

init().catch((e) => failed('open UXWoz', e, () => location.reload()))
