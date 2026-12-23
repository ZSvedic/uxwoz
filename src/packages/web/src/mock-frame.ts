// A mock's frame given another page, on the canvas and in the player, with no step added to the tab's history.

/** A page that has not loaded by then shows anyway. */
const WAIT_MS = 1000

/**
 * Show `page` in the place of `old`, and return the frame that has it. A frame that has a page already is never given
 * another: that adds a step to the tab's history, and Back would do nothing once. A fresh frame loads under it instead,
 * and the old one goes once the new page is painted, so nothing flashes. `loaded` runs when the page has loaded.
 */
export function showPage(old: HTMLIFrameElement, page: string, loaded: () => void): HTMLIFrameElement {
  const first = !old.hasAttribute('srcdoc')
  const frame = first ? old : old.cloneNode() as HTMLIFrameElement
  frame.srcdoc = page
  frame.addEventListener('load', loaded)
  if (first) return frame
  // `old` may be waiting under an older one itself: it was never seen, so it goes at once.
  const over = old.nextElementSibling
  const seen = over instanceof HTMLIFrameElement ? over : old
  old.before(frame)
  if (seen !== old) old.remove()
  Object.assign(seen.style, { position: 'absolute', left: '0', top: '0' })
  const swap = () => {
    if (!frame.isConnected || !seen.isConnected) return
    const focused = document.activeElement === seen
    seen.remove()
    if (focused) frame.focus({ preventScroll: true })
  }
  frame.addEventListener('load', () => requestAnimationFrame(() => requestAnimationFrame(swap)))
  setTimeout(swap, WAIT_MS)
  return frame
}
