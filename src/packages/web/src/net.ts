// Talking to the server: fetches, the NDJSON screen streams, a streaming frame, and the red pill and the hint.

import { REBUILD_MS, extractFragment, finishedParts, hasVisibleText, inert, type Device } from '@uxwoz/core/frame'
import { whyOf, type FailedWhy } from './analytics.ts'
import type { DrawEvent as ScreenEvent } from './server.ts'
import { canvas } from './app.ts'
import { el } from './boxes.ts'
import { draw } from './screens.ts'
import { STARTERS } from '../../core/src/starters.ts'
import { hintWords, liveHint, liveWords, loadMe, movesOnly, openCard, ownBefore, paysHere, refused, sideAct } from './account-ui.ts'
import { keepPlace, putBack } from './focus.ts'
import { PILL_BOTTOM, Said, couldNot, pillBottom, whyNot } from './plain.ts'
import { $, generate, state, store } from './state.ts'

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
  return res.text()
}

export async function themeCss(theme: string): Promise<string> {
  if (state.css[theme] == null) {
    const pico = state.css.pico ?? (state.css.pico = await fetchText('/themes/pico.css'))
    // `clean` is Pico alone; any other theme is a drop-in stylesheet loaded after Pico.
    state.css[theme] = theme === 'clean' ? pico : pico + '\n' + await fetchText(`/themes/${theme}.css`)
  }
  return state.css[theme]!
}

/** A card's frame while it streams: its finished parts, added at most every REBUILD_MS (canvas.show loads the page
 *  once, then grows it in place). */
export function streamInto(id: string, css: string) {
  let raw = '', shown = '', last = 0, timer: ReturnType<typeof setTimeout> | undefined
  const build = (force: boolean) => {
    const now = Date.now()
    if (!force && now - last < REBUILD_MS) return void (timer ??= setTimeout(() => { timer = undefined; build(true) }, REBUILD_MS - (now - last)))
    const fragment = finishedParts(extractFragment(raw))
    if (fragment === shown || !hasVisibleText(fragment)) return
    last = now
    shown = fragment
    // No script runs while it streams.
    canvas.show(id, inert(fragment), false, css)
  }
  return {
    push: (text: string) => { raw += text; build(false) },
    cancel: () => { clearTimeout(timer); timer = undefined },
  }
}
export type StreamRenderer = ReturnType<typeof streamInto>

// ---- Errors

/** A red pill at the bottom of the canvas, until closed, or until something newer is said or done; `again`: its *Try again*. */
export function showError(msg: string | null, again?: () => unknown) {
  $('errorText').textContent = msg ?? ''
  if (again) {
    const b = el('button', '', el('u', '', 'Try again'))
    b.addEventListener('click', () => { showError(null); again() })
    $('errorText').append(' ', b)
  }
  $('error').hidden = !msg
  above = !!msg && !!panelOpen()
  if (msg) endHintNow()
  else showLasting()
}
/** Something a person asked for failed: the red pill says what and why, in plain words. */
export function failed(what: string, err?: unknown, again?: () => unknown) {
  if (err && !(err instanceof Said)) console.warn(err)
  const text = couldNot(what, err)
  showError(again ? text.replace(/, try again$/, '') : text, again) // its button says so
}

$('errorClose').addEventListener('click', () => showError(null))

/** Said once to a screen reader, by the page's one polite live region; what shows (the hint, the note) says nothing itself. */
export function say(text: string) {
  const p = el('p', '', text)
  $('said').append(p)
  setTimeout(() => p.remove(), 10_000)
}

let hintTimer: ReturnType<typeof setTimeout> | undefined
/** The hint shown is about this project (`untilDrawn`, an example's sentence): it ends when its Home is drawn, but stays
 *  5 s at least, to be read; and at once when another project opens. */
let hintUntilDrawn = '', hintAt = 0
const HINT_READ_MS = 5000
/**
 * Briefly say what was done, or why a click does nothing: a mock is being drawn, or the control leads nowhere. It takes
 * an old red pill's place. `ms`: how long it stays (2.5 s); `untilDrawn`: the project it is about; it goes when
 * the next design ends, if sooner.
 */
export function hint(text = 'One mock at a time: wait until this one is drawn.', o: { ms?: number; untilDrawn?: string } = {}) {
  const h = $('hint')
  say(text)
  h.textContent = text
  h.hidden = false
  $('error').hidden = true
  h.classList.remove('press')
  above = !!panelOpen()
  hintUntilDrawn = o.untilDrawn ?? ''
  hintAt = Date.now()
  clearTimeout(hintTimer)
  hintTimer = setTimeout(endHintNow, o.ms ?? 2500)
  place()
}
export function endHintNow() {
  clearTimeout(hintTimer)
  hintTimer = undefined
  hintUntilDrawn = ''
  showLasting()
}

/** Another project (or the tour) opens: an example's sentence goes. */
export const endExampleHint = (app = '') => { if (hintUntilDrawn && hintUntilDrawn !== app) endHintNow() }

/** The panel over the dimmed canvas, if any. */
const panelOpen = () => [$('account'), generate, $('menuPanel')].find((c) => !c.hidden)
/** The brief hint or the red pill shown was raised with a panel open, or opened it (`lift`): it stands over it. An older
 *  one stays under the dim, so it covers nothing of the panel. */
let above = false
export function lift() { above = true; place() }

let settling: ReturnType<typeof setTimeout> | undefined
/**
 * Where the pill shown stands: at the canvas's bottom, but never over the buttons under a mock: closer to the edge, or
 * above them where they leave no room below. One raised with a panel open (`above`) is over the dimmed canvas, right
 * under the panel, or at the window's bottom (above a phone's keyboard) where that has no room.
 */
function place() {
  clearTimeout(settling)
  const bad = !$('error').hidden, p = bad ? $('error') : $('hint')
  if (p.hidden) return
  const area = p.parentElement!.getBoundingClientRect(), h = p.offsetHeight, me = p.getBoundingClientRect()
  const open = panelOpen(), card = open === $('menuPanel') ? undefined : open
  above &&= !!open
  const over = above && (bad || !!hintTimer)
  let bottom = PILL_BOTTOM
  if (over) {
    const v = visualViewport, end = Math.min(area.bottom, v ? v.offsetTop + v.height : area.bottom) - PILL_BOTTOM
    bottom = area.bottom - Math.min(end, card ? card.getBoundingClientRect().bottom + 10 + h : end)
  } else {
    const acts = [...document.querySelectorAll('.acts .act')].map((b) => b.getBoundingClientRect())
      .filter((b) => b.width && b.right > me.left && b.left < me.right && b.top < area.bottom && b.bottom > area.top)
    bottom = pillBottom(h, area.bottom, acts)
  }
  p.classList.toggle('over', over)
  p.style.bottom = `${bottom}px`
}
/** Again once the canvas stands still, scrolled or zoomed: the buttons moved. */
export const settle = () => { clearTimeout(settling); settling = setTimeout(place, 100) }
$('stage').addEventListener('scroll', settle, { passive: true })
addEventListener('resize', settle)
visualViewport?.addEventListener('resize', settle)

/**
 * The one hint that stays (account-ui.ts, `liveHint`): after a live design, until the visitor's next click or key,
 * or a press on it. A brief hint shows over it, then gives it back. None with no mockup open, nor under the red pill.
 * A visitor's has **Register**: a press on it opens the account card, and the keys that lead to it leave the hint.
 */
let liveOn = false
/** The live design was in a project of the person's own, not an example. */
let liveOwn = false
{ const left = liveHint(store.get('uxwoz:hint'), 'start'); if (left) store.set('uxwoz:hint', left) }
function liveEvent(event: 'live' | 'act' | 'veteran') {
  const now = liveHint(store.get('uxwoz:hint'), event)
  if (now) store.set('uxwoz:hint', now)
  liveOn = now === 'due' && (event === 'live' || liveOn)
  if (liveOn && event === 'live') {
    liveOwn = ownBefore([state.app ?? ''], STARTERS.map((s) => s.prompt))
    say(hintWords(liveWords(liveOwn)))
  }
  showLasting()
}
/** A model drew a mock's design (it cost more than 0): the hint is only for who paid it (a visitor or a user). */
export const liveDesign = () => { if (paysHere()) liveEvent('live') }
/** Recent is known: a browser first seen with a project of the person's own never shows the hint. */
export const beginHint = (veteran: boolean) => { if (veteran) liveEvent('veteran') }
/** The visitor did something (a click in a screen too): the hint goes. */
export function endHint() {
  if (!liveOn) return
  const had = $('hint').contains(document.activeElement)
  liveEvent('act')
  if (had) putBack()
}
export function showLasting() {
  if (!hintTimer) lasting()
  place()
  settle()
}
function lasting() {
  const h = $('hint'), mine = !noteText && liveOn && !!state.app, on = (!!noteText || mine) && !!$('error').hidden
  const live = liveWords(liveOwn) // as the person is now: signed in from another tab, there is no Register
  const text = !on ? '' : mine ? hintWords(live) : noteText
  // Only when it changed: Register keeps the keyboard's place while the canvas settles.
  if (h.textContent !== text) keepPlace(() => h, () => h.replaceChildren(...on && mine && live.register ? [`${live.text} `, registerButton(live.register.button), ` ${live.register.rest}`] : [text]))
  h.hidden = !on
  h.classList.toggle('press', on && mine)
}
function registerButton(word: string) {
  const b = el('button', 'again', el('b', '', word))
  b.type = 'button'
  b.addEventListener('click', () => { openCard('register'); endHint() }) // the card takes the focus first
  return b
}

/** The note at the bottom of the canvas while a design is drawn (*Drawing Care log…*, *Making the change…*), until it
 *  is done; a brief hint shows over it, the red pill hides it. */
let noteText = ''
export function note(text: string | null) {
  noteText = text ?? ''
  if (text) say(text)
  showLasting()
}
/** On the hint's Register: its own click ends the hint. */
const onRegister = (e: Event) => !!(e.target as Element).closest?.('.hint-pill button')
addEventListener('pointerdown', (e) => { if (!onRegister(e)) endHint() }, true)
addEventListener('keydown', (e: KeyboardEvent) => { if (!movesOnly(e.key) && !(onRegister(e) && (e.key === 'Enter' || e.key === ' '))) endHint() }, true)

/** A refusal the account card or the red pill already answered (account-ui.ts): no "Could not" pill on top. */
class Answered extends Error {}

async function* readEvents(res: Response, heard: () => void): AsyncGenerator<ScreenEvent> {
  if (!res.ok || !res.body) {
    const b = await res.json().catch(() => ({}))
    if (refused(res.status, b)) throw new Answered()
    throw new Said(whyNot(res, b), res.status < 500)
  }
  const decoder = new TextDecoder()
  let buf = ''
  for await (const bytes of res.body as unknown as AsyncIterable<Uint8Array>) {
    heard()
    buf += decoder.decode(bytes, { stream: true })
    let nl: number
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl)
      buf = buf.slice(nl + 1)
      if (line.trim()) yield JSON.parse(line)
    }
  }
}

/** A project's map by its id; with `device`, by its sentence: the project of it at that size, or the id one would get (`app` in the answer). */
export const mapOf = (app: string, device?: Device) => fetch(`/api/map?app=${encodeURIComponent(app)}${device ? `&device=${device}` : ''}`)
export const post = (url: string, body: object, signal?: AbortSignal) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal })

/**
 * Stream a screen request as the one busy job: each event to `on` (with the theme's CSS), an error or
 * a stream that ends early to the red pill (`failed`), then `after(failed, answered, why)`,
 * `why` for the counts. The server gives up after 20 s; when nothing at all comes for `SILENT_MS`, the connection is
 * dead without an error (a tunnel), and the page gives up too.
 */
const SILENT_MS = 30_000
export async function stream(url: string, body: object, what: string, on: (ev: ScreenEvent, css: string) => unknown, after: (failed: boolean, answered: boolean, why: FailedWhy) => void) {
  showError(null)
  state.busy?.abort()
  const ctrl = new AbortController()
  state.busy = ctrl
  draw() // the buttons and the cards wait while busy
  let bad = false, answered = false, why: FailedWhy = 'other', finished = false, silent = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const heard = () => {
    clearTimeout(timer)
    const at = Date.now()
    // Far too late: the page slept (a locked phone), and what came meanwhile is not read yet.
    timer = setTimeout(() => { if (Date.now() - at > SILENT_MS + 2000) return heard(); silent = true; ctrl.abort() }, SILENT_MS)
  }
  try {
    const css = await themeCss(state.theme)
    heard()
    for await (const ev of readEvents(await post(url, body, ctrl.signal), heard)) {
      if (ev.type === 'error') throw new Said(ev.message)
      finished ||= ev.type === 'done'
      await on(ev, css)
    }
    if (!finished && !ctrl.signal.aborted) throw new Said('the connection dropped, try again')
  } catch (e) {
    const err = silent ? new Said('the connection dropped, try again') : e
    bad = silent ? !finished : !ctrl.signal.aborted
    const msg = err instanceof Said ? err.message : ''
    // Both sides refused by the meter: the account card, as for a refusal at the door.
    const act = bad && !(err instanceof Answered) ? sideAct(msg) : undefined
    answered = bad && (err instanceof Answered || !!act)
    why = whyOf(msg, answered || (err instanceof Said && err.refused))
    if (act) act.run()
    else if (bad && !answered) failed(what, err)
  } finally {
    clearTimeout(timer)
    if (state.busy === ctrl) note(null) // else a newer draw has its own note, or `stopMaking` took this one's
    after(bad, answered, why)
    if (state.busy === ctrl) state.busy = null
    // An example's sentence, shown while its Home drew: it goes now, or once it has been up 5 s.
    if (hintUntilDrawn) { clearTimeout(hintTimer); hintTimer = setTimeout(endHintNow, Math.max(0, hintAt + HINT_READ_MS - Date.now())) }
    loadMe() // the free screens left, after a live design or a refusal
    draw().catch((e) => failed('show the mocks', e))
  }
}
