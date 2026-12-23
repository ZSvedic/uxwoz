// The keyboard's place (spec/behavior.md, From the keyboard): back where it was when a menu, a panel, a card or the red
// pill that had it closes; kept through a list drawn again; into a mock that became current; inside an open panel. A
// person with a mouse or a finger sees no ring and finds nothing out of reach. No page module is imported here, and
// the DOM is touched only inside functions.

const $ = (id: string) => document.getElementById(id)
/** What stands over the dimmed page, the top one first. */
const PANELS = ['account', 'generate', 'menuPanel']
/** What opens over something else and closes again: what has the focus in one of them is not where it goes back to. */
const POP = '.menu, .side-menu, .generate, .error-pill, .flip'
const STOPS = 'a[href], button, input, select, textarea, [tabindex="0"]'

/** The person goes by the keyboard (or a screen reader): so until a mouse or a finger moves, and from the next Tab. */
let keys = true
/** Where the focus last was outside what opens and closes, and the one of those it is (or was) in now. */
let last: Element | null = null, pop: Element | null = null
/** Where it was put back to when the last one closed. */
let returned: Element | null = null
let quiet = false

export const byKeys = () => keys
/** The focus is being put somewhere by this file: a rule does not open for typing. */
export const isQuiet = () => quiet

const shown = (e: Element) => e.isConnected && e.getClientRects().length > 0
const usable = (e: Element | null | undefined): e is HTMLElement => !!e && shown(e) && e !== document.body && !e.matches(':disabled')
  && !e.closest('[inert]') && getComputedStyle(e).visibility === 'visible'
const lost = () => !usable(document.activeElement)
/** What had the focus closed, and nothing has it since. */
const dropped = () => !!pop && !shown(pop) && lost()
const stops = (box: Element | null) => [...box?.querySelectorAll(STOPS) ?? []]

/** What a panel gives the focus to: its first control that shows, ✕ only when there is no other. */
export function firstIn(panel: Element) {
  const all = stops(panel).filter(usable)
  return all.find((e) => !e.matches('.close')) ?? all[0] ?? null
}

/** Give the focus to an element: nothing scrolls, and it has a ring only for the keyboard. */
export function put(e: Element | null | undefined) {
  if (!e) return
  guard() // a panel that has just closed leaves the page behind it open again
  quiet = true
  // A field shows its ring for everyone, as the browser does it.
  const ring = e.matches('input, textarea') ? {} : { focusVisible: keys }
  try { (e as HTMLElement).focus({ preventScroll: true, ...ring }) } finally { quiet = false }
}

/** The panel open over the dimmed page. */
const over = () => PANELS.map($).find((p) => p && !p.hidden && (p.id !== 'generate' || p.classList.contains('open')))

/** While a panel is open, Tab and a screen reader stay in it (and the pill over it). Only for them: a press on the bar
 *  still does what it says. */
function guard() {
  const top = over()
  for (const id of ['toolbar', 'stage', ...PANELS]) { const e = $(id); if (e) e.inert = keys && !!top && e !== top && !e.hidden }
}

/** The focus was in something that closed or went: back to what opened it, else to the current mock's buttons. */
export function putBack() {
  guard()
  if (!lost()) return
  const top = over()
  returned = top ? firstIn(top) : usable(last) ? last : [...document.querySelectorAll('.acts .act')].find(usable) ?? null
  put(returned)
}

/** The same a frame later, when what opens in the place of what closed has taken the focus itself. */
export function closedSoon() { requestAnimationFrame(() => { if (dropped()) putBack(); else guard() }) }

/** Draw a list or a card again: the focus stays at its place in it. */
export function keepPlace(box: () => Element | null, rebuild: () => void) {
  const a = document.activeElement, was = box(), at = a && was?.contains(a) ? stops(was).indexOf(a) : -1
  rebuild()
  if (at < 0 || !lost()) return
  const now = stops(box()), to = now.slice(at).find(usable) ?? now.reverse().find(usable)
  if (to) put(to)
  else putBack()
}

/** Into the current mock, so the next Tab is its first control. `walked`: from another mock's frame; else from the menu
 *  or panel it was chosen in, for the keyboard, and only while the focus is still where that left it. */
export function toMock(walked = false) {
  const a = document.activeElement, frame = document.querySelector('.card.current iframe')
  if (!frame || frame.parentElement!.contains(a)) return
  if (walked || (keys && (dropped() || (a && a === returned)))) put(frame)
}

export function initFocus() {
  addEventListener('focusin', (e) => {
    const t = e.target as Element
    pop = t.closest(POP)
    if (!pop) last = t
  })
  const pointer = (e: PointerEvent) => {
    if (!e.isTrusted || (e.type === 'pointermove' && !e.movementX && !e.movementY)) return
    if (e.type === 'pointerdown' && !(e.target as Element).closest?.(POP)) pop = null // the person went elsewhere
    if (keys) { keys = false; guard() }
  }
  addEventListener('pointermove', pointer, { capture: true, passive: true })
  addEventListener('pointerdown', pointer, true)
  addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Tab' && !keys) { keys = true; guard() } }, true)
  const seen = new MutationObserver(closedSoon)
  for (const id of [...PANELS, 'dropMenu', 'zoomMenu', 'error']) seen.observe($(id)!, { attributes: true, attributeFilter: ['hidden', 'class'] })
}
