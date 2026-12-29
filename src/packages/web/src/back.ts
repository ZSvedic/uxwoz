// Android's Back (spec/behavior.md, From the keyboard): it closes what is open, the top one first, and moves nothing
// behind it. By `CloseWatcher`, which Chrome there asks before it goes back; without one, Back is the browser's alone.
// No step is added to the history. Nothing is imported here, and the DOM is touched only inside `initBack`.

/** Something Back can close. */
export interface Layer { open: () => boolean; close: () => void }
/** The browser's CloseWatcher: it asks once, then it is spent. */
export interface Watcher { onclose: (() => void) | null; destroy(): void }

/** One watcher while anything is open, whatever is: Back closes the top layer, and what is left gets a new watcher. */
export class Back {
  private watcher: Watcher | null = null
  private esc = false
  /** `layers`: the top one first. `later`: once the key's own event is done. */
  constructor(private layers: Layer[], private make: () => Watcher, private later: (f: () => void) => unknown = (f) => setTimeout(f)) {}

  /** Something opened or closed. */
  check() {
    const open = this.layers.some((l) => l.open())
    if (open && !this.watcher) (this.watcher = this.make()).onclose = () => this.asked()
    if (!open && this.watcher) { this.watcher.destroy(); this.watcher = null }
  }

  /** Esc asks the watcher too, right after the page's own listeners: they alone say what Esc closes. */
  escape() { this.esc = true; this.later(() => { this.esc = false }) }

  private asked() {
    this.watcher = null
    if (!this.esc) this.layers.find((l) => l.open())?.close()
    this.check()
  }
}

/** What opens over the page, the top one first, each with the button that closes it: Back closes it as that does. */
const PANELS = [['menuPanel', 'menuClose'], ['dropMenu', 'nameButton'], ['zoomMenu', 'zoomValue'], ['account', 'accountClose'], ['generate', 'genClose']] as const

let back: Back | null = null
/** The card a mock or Rules is flipped to came or went (cards.ts). */
export const checkBack = () => back?.check()

/** `card`: the flipped card, under all the others. */
export function initBack(card: Layer) {
  const Native = (globalThis as { CloseWatcher?: new () => Watcher }).CloseWatcher
  if (!Native) return
  const $ = (id: string) => document.getElementById(id)!
  // New project shows by itself while the page starts, with nothing open: only `.open` is one to close.
  const open = (p: HTMLElement) => !p.hidden && (p.id !== 'generate' || p.classList.contains('open'))
  back = new Back([...PANELS.map(([id, button]) => ({ open: () => open($(id)), close: () => $(button).click() })), card], () => new Native())
  const seen = new MutationObserver(checkBack)
  for (const [id] of PANELS) seen.observe($(id), { attributes: true, attributeFilter: ['hidden', 'class'] })
  addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Escape') back!.escape() }, true)
  checkBack()
}
