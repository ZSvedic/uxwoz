// The model's HTML fragment as the srcdoc page of a sandboxed iframe. Runs in the browser too: no Node or Bun APIs.

/** A rule the project's first screen wrote in a <meta name="rule"> tag (SEED_RULES). */
export interface PickedRule { id: string; text: string }

/**
 * Remove a markdown fence (and prose around it) if the model added one, and words in front of the HTML: a mock starts
 * with a tag, so a sentence in front of it is the model talking (*Here is…*, a refusal). After such words the HTML starts
 * at <title>, or else at the first tag that begins a line; a tag inside the sentence (*using <article> cards*) is not
 * it. Of several fences, the first that holds a tag; inside it the code shows as it is. Mid-stream the cut never moves
 * back: nothing shows until a start is found. The code is never changed.
 */
export function extractFragment(raw: string): string {
  const blocks = [...raw.matchAll(/(?:^|\n)[ \t]*```[^\n`]*\n([\s\S]*?)(?:\n[ \t]*```|$)/g)].map((b) => b[1]!)
  if (blocks.length) return blocks.find((b) => /<[a-z!]/i.test(b)) ?? blocks[0]!
  if (/^\s*`{1,3}[^\n`]*$/.test(raw)) return '' // an opening fence, mid-stream
  return startOf(raw)
}

function startOf(raw: string): string {
  if (/^\s*</.test(raw)) return raw
  const title = raw.search(/<title[\s>]/i)
  const at = title >= 0 ? title : raw.search(/\n[ \t]*<[a-z!]/i)
  return at < 0 ? '' : raw.slice(at).trimStart()
}

/** True once the fragment holds text outside tags, the title, scripts and styles. */
export const hasVisibleText = (html: string): boolean =>
  html.replace(/<(style|script|title)[\s\S]*?(<\/\1>|$)|<[^>]*>|<[^>]*$/g, '').trim() !== ''

/** HTML text with its five common entities read. */
export const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

/** The short name the model gives a screen in its <title>, or '' if it gave none. */
export function screenName(html: string): string {
  const t = html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? ''
  return t.replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().slice(0, 60)
}

/** The window height of a screen made before devices; the export turns vh units into pixels of it. */
export const VIEWPORT_H = 800

/** The sizes a mockup can have: the frame of every screen, and how the model is told of it. 'phone' and 'desktop' are read from mockups made before, never offered. */
export const DEVICES = {
  'small-phone': { label: 'Small phone', width: 360, height: 500, request: 'a phone screen, 360 × 500 px; the screen scrolls inside it' },
  'large-phone': { label: 'Large phone', width: 412, height: 620, request: 'a phone screen, 412 × 620 px; the screen scrolls inside it' },
  laptop: { label: 'Laptop', width: 1280, height: 560, request: 'a laptop browser window, 1280 × 560 px; the page scrolls inside it' },
  monitor: { label: 'Monitor', width: 1920, height: 780, request: 'a large monitor\'s browser window, 1920 × 780 px; the page scrolls inside it' },
  phone: { label: 'Phone', width: 390, height: 844, request: 'a phone screen, 390 px wide' },
  desktop: { label: 'Desktop', width: 1024, height: 768, request: 'a desktop browser window, 1024 px wide' },
} as const
export type Device = keyof typeof DEVICES
/** The sizes a new mockup is offered, in /api/config. */
export const OFFERED_DEVICES: Device[] = ['small-phone', 'large-phone', 'laptop', 'monitor']
export const DEFAULT_DEVICE: Device = 'small-phone'
/** The window width of screens made before devices existed. */
export const LEGACY_WIDTH = 800
export const isDevice = (v: unknown): v is Device => typeof v === 'string' && Object.hasOwn(DEVICES, v)

/** An element on the way up from the pointer, as the wheel rule needs it. */
export interface Scrollable {
  overflowX: string; overflowY: string; scrollLeft: number; scrollTop: number
  scrollWidth: number; scrollHeight: number; clientWidth: number; clientHeight: number
}

/**
 * Whether a scroll gesture (dx, dy) belongs to a part of the screen: one of `chain` (the elements from the pointer up)
 * scrolls on the gesture's main axis and has room left that way. Else the canvas moves. Copied into the frame as source,
 * so it uses nothing from outside.
 */
export function scrollsFirst(chain: Scrollable[], dx: number, dy: number): boolean {
  const across = Math.abs(dx) > Math.abs(dy), d = across ? dx : dy
  if (!d) return false
  for (const e of chain) {
    const flow = across ? e.overflowX : e.overflowY
    if (flow !== 'auto' && flow !== 'scroll') continue
    const at = across ? e.scrollLeft : e.scrollTop, room = (across ? e.scrollWidth - e.clientWidth : e.scrollHeight - e.clientHeight) - 1
    if (room > 0 && (d < 0 ? at > 0 : at < room)) return true
  }
  return false
}

/** One finger on a screen: where it was (on the device's screen, which stays put while the frame moves under the
 *  finger), where it started, the swipe's axis once known, and whether the canvas has the swipe. */
export interface Swipe { x: number; y: number; x0: number; y0: number; across: boolean | null; canvas: boolean }

/**
 * One step of one finger to (x, y) on the device's screen. The swipe's axis is fixed once it has gone 6 px; while the
 * page under the finger can scroll that way (`takes`, the wheel's rule) the page has it and this gives null. Once it
 * cannot, the canvas has the rest of the swipe, both ways: this gives the step to scroll it by. Copied into the frame
 * as source, so it uses nothing from outside.
 */
export function swipeStep(s: Swipe, x: number, y: number, takes: (dx: number, dy: number) => boolean): { dx: number; dy: number } | null {
  const dx = s.x - x, dy = s.y - y
  s.x = x
  s.y = y
  if (s.across == null) {
    const ax = Math.abs(x - s.x0), ay = Math.abs(y - s.y0)
    if (ax + ay < 6) return null
    s.across = ax > ay
  }
  if (!s.canvas) {
    const d = s.across ? dx : dy
    if (!d || takes(s.across ? dx : 0, s.across ? 0 : dy)) return null
    s.canvas = true
  }
  return { dx, dy }
}

/**
 * 'rtl' for a mock whose letters are mostly Arabic, Hebrew or another script written from the right; '' for any other.
 * Its title, scripts and styles do not count. Copied into the frame as source, so it uses nothing from outside.
 */
export function dirOf(html: string): 'rtl' | '' {
  const text = html.replace(/<(script|style|title)\b[\s\S]*?<\/\1\s*>|<[^>]*>|&#?\w+;/gi, ' ')
  const count = (re: RegExp) => (text.match(re) ?? []).length
  return count(/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/g) * 2 > count(/\p{L}/gu) ? 'rtl' : ''
}

// Our script, before the model's markup: clicks on data-action controls become messages to the app,
// and the frame never navigates. While the screen streams (`final` false), controls do nothing.
const bootstrap = (final: boolean, key: string) => `(() => {
  'use strict' // so a mock's script cannot reach a function of this one through \`caller\` and call it with a click it made up
  const final = ${final}
  // A mock's own script runs in this page too, after this one. It must not be able to open a mock (a paid draw) by itself: so
  // this script takes out of its reach, before it runs, what a click message needs: its key (the app ignores an
  // action without it, so this script's text leaves the page at once), the app's window (\`parent\` can be replaced),
  // and the browser's own word on a real click (a page can fake \`navigator.userActivation\`, not \`isTrusted\`).
  const key = ${JSON.stringify(key)}, host = parent, apply = Reflect.apply
  document.currentScript?.remove()
  const ua = navigator.userActivation, uaActive = ua && Object.getOwnPropertyDescriptor(Object.getPrototypeOf(ua), 'isActive')?.get
  const clicked = (e) => !!e.isTrusted && (!ua || (uaActive ? apply(uaActive, ua, []) : !!ua.isActive))
  const tell = (m) => host.postMessage(key ? { ...m, key } : m, '*')
  // Holding a part comments on it (a comment link's player only: it sends { uxwoz: 'hold' }; until then this does
  // nothing). A press that stays put for HOLD_MS names the part under it, or no part for the page itself, and the click,
  // the scroll and the menu that would follow it are dropped, before any other listener. A finger that moves is
  // scrolling, a mouse that moves is dragging. \`released\`: the mouse's button went up. With \`only\` (the page has its
  // sheet open) a press can hold and scroll but uses nothing: a click is told as \`tapped\`.
  const HOLD_MS = 500, later = setTimeout
  let holds = false, only = false, hold = null, holding = false
  addEventListener('click', (e) => {
    if (!e.isTrusted || !holding && !only) return
    if (!holding) tell({ uxwoz: 'tapped' })
    holding = false
    e.preventDefault()
    e.stopImmediatePropagation()
  }, true)
  addEventListener('mousedown', (e) => { if (only) e.preventDefault() }, true) // no field takes the keyboard, no chooser opens
  addEventListener('pointerdown', (e) => {
    holding = false
    hold = null
    const mouse = e.pointerType === 'mouse'
    if (!holds || !e.isTrusted || !e.isPrimary || e.button !== 0 || e.ctrlKey) return
    // A mouse opens a chooser and moves a slider or a scrollbar as it goes down: a chooser's label is held instead. In
    // the field being typed in a hold is the browser's own (the caret, the words).
    if (mouse && (up(e.target, 'select,input[type=range],[role=slider]') || onBar(e, e.target))) return
    if (e.target === document.activeElement && document.hasFocus() && apply(matches, e.target, [FIELDS])) return
    const h = hold = { x: e.screenX, y: e.screenY, slack: mouse ? 4 : 10 }
    later(() => {
      if (hold !== h) return
      hold = drag = swipe = null
      holding = true
      getSelection()?.removeAllRanges()
      // The page itself, or a wrapper about as tall as it, is no part.
      const under = offAt(e) || e.target, t = partAt(under), whole = !t || !apply(matches, t, [PARTS]) && t.getBoundingClientRect().height > innerHeight * .7
      const action = actionAt(under)
      tell(whole ? { uxwoz: 'hold' } : { uxwoz: 'hold', part: describe(t), action, dead: !action && (dead(under) || deadLink(under)) })
    }, HOLD_MS)
  }, true)
  addEventListener('pointermove', (e) => { if (hold && Math.hypot(e.screenX - hold.x, e.screenY - hold.y) > hold.slack) hold = null }, true)
  addEventListener('pointercancel', () => { hold = null }, true)
  addEventListener('pointerup', (e) => { hold = null; if (holding && e.pointerType === 'mouse') tell({ uxwoz: 'released' }) }, true)
  addEventListener('touchend', (e) => { if (holding) e.preventDefault() }, { capture: true, passive: false })
  addEventListener('touchmove', (e) => { if (holding && e.cancelable) e.preventDefault() }, { capture: true, passive: false })
  addEventListener('contextmenu', (e) => { if (hold || holding) e.preventDefault() }, true)
  addEventListener('keydown', () => { holding = false }, true)
  // A form's press: a real press on one of its own submit controls (inside it, or tied to it by \`form\`), or Enter in
  // one of its fields. For a second after it the form's submit, or the mock's own script (it checked the form, then
  // clicks a control with an action or submits), may open one mock; then the press is used up. A script's click with no
  // such press opens nothing, and a script's requestSubmit() makes a trusted submit event too, so that word is not
  // enough. The DOM's own lookups and the clock are kept here, before the mock's script could replace them.
  const closest = Element.prototype.closest, matches = Element.prototype.matches, clock = performance, time = clock.now
  const up = (el, sel) => el instanceof Element ? apply(closest, el, [sel]) : null
  const nowMs = () => apply(time, clock, [])
  const SUBMIT = 'button:not([type=button]):not([type=reset]),input[type=submit],input[type=image]'
  // The action a click on \`t\` has: its own or its part's; a form's only on the button that sends it.
  const actionAt = (t) => {
    const a = up(t, '[data-action]'), c = up(t, 'button,input')
    return (a && a.tagName !== 'FORM' ? a : c && c.form && apply(matches, c, [SUBMIT]) ? c.form : null)?.getAttribute('data-action') || ''
  }
  // A control that is off takes no press (the theme lets it through to what is behind): the one at the point, if any.
  const offAt = (e) => all(':disabled').filter((el) => { const r = el.getBoundingClientRect(); return el.tagName !== 'FIELDSET' && e.target.contains(el) && r.left <= e.clientX && e.clientX <= r.right && r.top <= e.clientY && e.clientY <= r.bottom }).pop()
  let press = null, entered = false
  // Enter in a field makes the browser click the form's button too: the same press, perhaps used up by now.
  const again = (e) => entered && !e.detail
  const arm = (e, form, by) => { if (form && clicked(e)) press = { by, at: nowMs() } }
  addEventListener('click', (e) => {
    const c = up(e.target, 'button,input')
    if (!c || !apply(matches, c, [SUBMIT])) return
    if (again(e)) { if (press) press.by = c } else arm(e, c.form, c)
  }, true)
  addEventListener('keydown', (e) => {
    if (!e.isTrusted) return
    const form = e.key === 'Enter' && !e.isComposing && up(e.target, 'input')?.form
    entered = !!form
    if (form && !e.repeat) arm(e, form, form.querySelector('button,[type=submit]') || e.target)
  }, true)
  addEventListener('keyup', (e) => { if (e.isTrusted) entered = false }, true)
  // The control pressed within the last second, once; else null.
  const pressed = () => { const p = press; press = null; return p && nowMs() - p.at < 1000 ? p.by : null }
  // The sandbox gives a frame no storage: reading localStorage or sessionStorage throws, and a mock's script would
  // stop there. Each gets a store of its own that lasts as long as the frame.
  const stores = (win) => {
    for (const name of ['localStorage', 'sessionStorage']) {
      try { void win[name]; continue } catch {}
      const m = new Map()
      const api = { getItem: (k) => m.has(String(k)) ? m.get(String(k)) : null, setItem: (k, v) => { m.set(String(k), String(v)) }, removeItem: (k) => { m.delete(String(k)) }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null }
      const store = new Proxy(api, {
        get: (t, k) => k === 'length' ? m.size : k in t ? t[k] : m.get(k),
        set: (t, k, v) => { m.set(String(k), String(v)); return true },
        has: (t, k) => k in t || m.has(k),
        deleteProperty: (t, k) => { m.delete(k); return true },
        ownKeys: () => [...m.keys()],
        getOwnPropertyDescriptor: (t, k) => m.has(k) ? { value: m.get(k), enumerable: true, configurable: true, writable: true } : undefined,
      })
      try { Object.defineProperty(win, name, { value: store, configurable: true }) } catch {}
    }
  }
  stores(window)
  // The tab's history is the app's (its Back and Forward): a mock's script adds no step to it and takes none.
  try { history.pushState = history.replaceState; history.back = history.forward = history.go = () => {} } catch {}
  // Called for a real click or a form's press only: a script alone cannot start paid generations. One press, one mock.
  const go = (prompt, label, part) => {
    press = null
    if (!final || typeof prompt !== 'string' || !prompt.trim()) return
    acted()
    tell({ uxwoz: 'action', prompt: prompt.trim().slice(0, 500), label: String(label || '').slice(0, 80), part })
  }
  const labelOf = (el) => { const w = (n) => n.nodeType === 8 ? '' : n.childNodes?.length ? [...n.childNodes].map(w).join(' ') : n.textContent || ''; return el ? (el.getAttribute('aria-label') || w(el).trim() || el.value || '').trim().replace(/\\s+/g, ' ') : '' }
  addEventListener('pointerdown', () => parent.postMessage({ uxwoz: 'touch' }, '*'), true)
  // Pressed with a mouse or a finger, until the next key (a Tab into the frame is a keyup here): RING_CSS.
  addEventListener('pointerdown', () => document.documentElement.setAttribute('data-pressed', ''), true)
  for (const n of ['keydown', 'keyup']) addEventListener(n, () => document.documentElement.removeAttribute('data-pressed'), true)
  // A part of the screen, as the page pins a comment to it: its words, its tag, its place among the elements with the
  // same tag and words, and where it is in the frame's view (the page scrolls inside the frame).
  const PARTS = '[data-action],[aria-label],button,a,label,h1,h2,h3,h4,li,td,th,p,input,select,textarea'
  const all = (sel) => [...document.querySelectorAll(sel)]
  // A field is called by its label or its hint, never by what was typed in it; one with neither, by its kind. A label
  // is called by its own words, not its field's.
  const FIELDS = 'textarea,select,input:not([type=button]):not([type=submit]):not([type=reset]):not([type=image])'
  const KINDS = { select: 'Dropdown', checkbox: 'Checkbox', radio: 'Option', range: 'Slider' }
  const bareOf = (label) => { const c = label.cloneNode(true); for (const f of c.querySelectorAll('input,select,textarea')) f.remove(); return labelOf(c) }
  const fieldOf = (el) => el.getAttribute('aria-label') || [...el.labels || []].map(bareOf).join(' ').trim() || el.getAttribute('placeholder') || KINDS[el.tagName.toLowerCase()] || KINDS[el.type] || 'Text field'
  // A card is called by its heading, or by the bold words it starts with, not by all its words run together.
  const headOf = (el) => {
    if (/^(P|H\\d)$/.test(el.tagName) || el.getAttribute('aria-label')) return ''
    const h = el.querySelector?.('h1,h2,h3,h4,h5,h6'), b = !h && el.querySelector?.('strong,b'), t = labelOf(h || b || null)
    return h || t && labelOf(el).startsWith(t) ? t : ''
  }
  const short = (t) => t.length > 60 ? t.slice(0, 57) + '…' : t
  const altOf = (el) => el.getAttribute('alt') || el.querySelector?.('[alt]:not([alt=""])')?.getAttribute('alt') || ''
  const plainOf = (el) => short(labelOf(el) || altOf(el) || el.tagName.toLowerCase())
  const textOf = (el) => el.matches?.(FIELDS) ? short(fieldOf(el).trim().replace(/\\s+/g, ' ')) : el.tagName === 'LABEL' && short(bareOf(el)) || short(headOf(el)) || plainOf(el)
  // The part at a press: the nearest that has words (a picture's are its alt), so none is called *div* or *circle*.
  const partAt = (t) => {
    let el = t instanceof Element ? t.closest(PARTS) || t : null
    while (el && el !== document.body && !(el.matches(FIELDS) || labelOf(el) || altOf(el))) el = el.parentElement
    return el === document.body || el === document.documentElement ? null : el
  }
  // A line of words is as wide as its words, not as the page: its pin then sits at the last word, not under a neighbour.
  // Its room: what is free after the words in the line's own box.
  const boxOf = (el) => {
    const r = el.getBoundingClientRect(), words = /^(H\\d|P|LI|TD|TH)$/.test(el.tagName) && document.createRange?.()
    if (!words) return r
    words.selectNodeContents(el)
    const w = words.getBoundingClientRect()
    return w.width ? { left: w.left, top: r.top, width: w.width, height: r.height, room: Math.max(0, Math.floor(r.left + r.width - w.left - w.width)) } : r
  }
  const room = (el) => { const n = boxOf(el).room; return n ? { room: n } : {} }
  const describe = (el) => {
    const text = textOf(el), tag = el.tagName.toLowerCase(), r = boxOf(el)
    const nth = Math.max(0, all(tag).filter((x) => textOf(x) === text).indexOf(el))
    return { text, tag, nth, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }
  }
  // An anchor found again: the nth with the same tag and words (the first if there are fewer), else any part with the words.
  const find = (q, a) => {
    // A part's words were once run together ("Desk 1Desk 2"), a field was called by its tag or what it held, a card by
    // all its words: an anchor from then still matches.
    const bare = (t) => t.replace(/\\s/g, ''), is = (x) => [textOf(x), plainOf(x), labelOf(x) ? '' : x.tagName.toLowerCase()].some((t) => bare(t) === bare(a.text))
    const same = /^[a-z][a-z0-9]*$/.test(a.tag) ? q(a.tag).filter(is) : []
    return same[a.nth] || same[0] || q(PARTS).find(is) || null
  }
  // A part scrolled out of the frame's view has no pin.
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth }
  // While the screen streams, the page sends { uxwoz: 'stream', html }: its finished parts so far, grown into the
  // page in place (growInto), so what shows does not move. Parsed in a template, so no script in it runs. \`source\`:
  // the parts the page now shows were made from, first taken as it loads, before anyone opens or types into anything.
  const growInto = ${growInto}, dirOf = ${dirOf}
  const theme = document.querySelector('style') // the theme's text, the page's first style
  let source = null
  const sourceNow = () => { const m = document.querySelector('body > main'); if (m && !source) source = m.cloneNode(true) }
  if (!final) document.addEventListener('DOMContentLoaded', sourceNow)
  // A frame just loaded may not know its size yet: it scrolls once it does.
  let place = 0
  const toPlace = () => { if (place && innerHeight) { page().scrollTo({ top: place, behavior: 'instant' }); place = 0 } }
  addEventListener('resize', toPlace)
  addEventListener('message', (e) => {
    const d = e.source === host && e.data
    if (!d) return
    if (d.uxwoz === 'stream' && !final && typeof d.html === 'string') {
      const main = document.querySelector('body > main'), t = document.createElement('template')
      t.innerHTML = d.html
      sourceNow()
      if (main) { if (dirOf(d.html)) main.setAttribute('dir', 'rtl'); else main.removeAttribute('dir') }
      if (main && source) { growInto(main, source, t.content); source = t.content }
    }
    // Another theme, in the page as it is: nothing loads again, so what was typed and the scroll stay.
    if (d.uxwoz === 'theme' && theme && typeof d.css === 'string') { theme.textContent = d.css; unspillNow(); edges = ''; edgesSoon() }
    // The place the version before was scrolled to.
    if (d.uxwoz === 'scroll-to' && d.top > 0) { place = d.top; toPlace() }
    if (d.uxwoz === 'hold') { holds = true; only = !!d.only; document.documentElement.setAttribute('data-hold', '') }
    if (d.uxwoz === 'locate' && Array.isArray(d.anchors)) {
      // A part found but scrolled outside the view has no spot; its id is in away, so it is not taken for gone.
      // \`show\` is the id of the one to scroll to first, unless it is in view.
      const spots = [], away = []
      for (const a of d.anchors.slice(0, 200)) {
        if (!a || typeof a.text !== 'string') continue
        const el = find(all, { id: a.id, text: a.text, tag: String(a.tag || ''), nth: Math.max(0, Number(a.nth) || 0) })
        const r = el && a.id === d.show && el.getBoundingClientRect()
        if (r && (r.top < 0 || r.bottom > innerHeight || !inView(el))) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
        if (el && inView(el)) { const p = describe(el); spots.push({ id: a.id, x: p.x, y: p.y, w: p.w, h: p.h, ...room(el) }) }
        else if (el) away.push(a.id)
      }
      parent.postMessage({ uxwoz: 'located', n: d.n, spots, away }, '*')
    }
  })
  // The app's keys work while a screen has the focus.
  addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey
    const field = e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)
    const zoom = mod && ['=', '+', '-', '0', '[', ']'].includes(e.key)
    const fit = !mod && !e.altKey && e.shiftKey && !field && /^Digit1$/.test(e.code)
    if (!zoom && !fit && e.key !== 'Escape') return
    if (zoom) e.preventDefault()
    parent.postMessage({ uxwoz: 'key', key: e.key, code: e.code, shift: e.shiftKey, mod }, '*')
  })
  // The mouse's back and forward buttons walk the app's screens, not away from the page.
  addEventListener('mouseup', (e) => {
    if (e.button !== 3 && e.button !== 4) return
    e.preventDefault()
    parent.postMessage({ uxwoz: 'key', key: e.button === 3 ? '[' : ']', code: '', shift: false, mod: true }, '*')
  })
  document.addEventListener('click', (e) => {
    const el = up(e.target, '[data-action]')
    // A form with an action opens its mock on its submit (below), not on a click in it.
    if (!el || el.tagName === 'FORM') return
    if (!final) { e.preventDefault(); e.stopImmediatePropagation(); return }
    const prompt = el.getAttribute('data-action')
    if (!prompt) return
    e.preventDefault()
    // A script's click counts as the form's button the person pressed, whose words and place it gets.
    const by = clicked(e) && !again(e) ? el : pressed()
    if (by) go(prompt, labelOf(by), describe(by))
  }, true)
  // A followed link would show another page in the frame. A link to a full web address asks the app to open it
  // (a real click only); one the screen's own script or a data-action took does nothing here. Any other leads nowhere,
  // and the app says so, unless it does something: a script listens for a click on it or around it (heard, below),
  // it names a part of this page, or it is the bar's link to the mock it is in. A link with no address has nothing to
  // follow: a click on it is left to the control around or inside it (a <summary>, a <label>, a checkbox).
  const uses = (n) => heard.has(n) || !!n.onclick
  window.addEventListener('click', (e) => {
    const a = up(e.target, 'a')
    if (!a) return
    const taken = e.defaultPrevented, link = a.hasAttribute('href')
    if (link) e.preventDefault()
    if (taken || !final || a.hasAttribute('data-action') || !clicked(e)) return
    const url = (a.getAttribute('href') || '').trim()
    if (WEB.test(url)) { if (url.length <= 2000) tell({ uxwoz: 'open', url }) } else if (deadLink(e.target)) tell({ uxwoz: 'nowhere' })
  })
  const WEB = /^https?:\\/\\/\\S+$/i
  // Whether \`t\` is in a link that leads nowhere.
  const deadLink = (t) => {
    const a = up(t, 'a'), url = (a?.getAttribute('href') || '').trim(), around = [document, window]
    if (!a || WEB.test(url) || !a.hasAttribute('href') && up(t, 'summary,label,button,input,select,textarea')) return false
    for (let n = t; n; n = n.parentElement) around.push(n)
    return !around.some(uses) && !a.hasAttribute('aria-current') && !(url[0] === '#' && document.getElementById(url.slice(1)))
  }
  document.addEventListener('submit', (e) => {
    const p = e.target.getAttribute('data-action') || e.submitter?.getAttribute('data-action')
    const by = e.submitter || e.target.querySelector('button,[type=submit]') || e.target
    if (!p) return
    e.preventDefault()
    if (pressed()) go(p, labelOf(e.submitter) || labelOf(e.target.querySelector('button,[type=submit]')), describe(by))
  }, true)
  // A sandboxed submit would blank the frame; the model's handlers run first. One that only closes its dialog may.
  const closes = (e) => (e.submitter?.getAttribute('formmethod') || e.target.getAttribute('method') || '').toLowerCase() === 'dialog'
  window.addEventListener('submit', (e) => { if (!closes(e)) e.preventDefault() })
  // The page scrolls inside the frame: the app learns, at load and as it scrolls or grows, whether content lies
  // beyond the top or bottom edge (at most once a frame).
  const page = () => document.scrollingElement || document.documentElement
  let edges = '', queued = false
  // A bar or a button the mock pins at an edge (30 px in, where the fade is) must stay readable: that edge does not fade.
  const pinned = (y) => [.08, .3, .5, .7, .92].some((x) => {
    for (let el = document.elementFromPoint && document.elementFromPoint(innerWidth * x, y); el && el !== document.body; el = el.parentElement)
      if (/fixed|sticky/.test(getComputedStyle(el).position)) return el.getBoundingClientRect().height < innerHeight / 2
    return false
  })
  const edgesNow = () => {
    queued = false
    const p = page(), above = p.scrollTop > 1 && !pinned(30), below = p.scrollTop + p.clientHeight < p.scrollHeight - 1 && !pinned(innerHeight - 30)
    const key = above + ',' + below + ',' + Math.round(p.scrollTop) + ',' + p.scrollHeight
    if (key !== edges) { edges = key; parent.postMessage({ uxwoz: 'scroll', above, below, top: Math.round(p.scrollTop) }, '*') }
  }
  const edgesSoon = () => { if (!queued) { queued = true; requestAnimationFrame(edgesNow) } }
  addEventListener('scroll', edgesSoon, { passive: true })
  addEventListener('resize', edgesSoon)
  // A row of a mock wider than its screen wraps instead of running off the right edge; a part made to scroll sideways
  // (a card rail, a date strip), and a row inside one, stays as it is.
  const unspill = (els, css) => {
    const sideways = (el) => { for (let p = el; p && p !== document.body; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(css(p).overflowX)) return true; return false }
    for (const el of els) {
      const s = css(el)
      if (/flex/.test(s.display) && s.flexWrap === 'nowrap' && s.flexDirection.startsWith('row') && (el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth + 1) && !sideways(el)) el.style.flexWrap = 'wrap'
    }
  }
  const unspillNow = () => { if (final) unspill(document.querySelectorAll('body > main *'), getComputedStyle) }
  addEventListener('load', () => {
    unspillNow()
    new ResizeObserver(() => { unspillNow() }).observe(document.documentElement)
    edgesNow()
    const seen = new ResizeObserver(edgesSoon)
    seen.observe(document.body)
    const main = document.querySelector('main')
    if (main) seen.observe(main)
  })
  // A part under the pointer that can scroll that way (a card rail, or the page itself) takes the wheel; else the canvas moves.
  const scrollsFirst = ${scrollsFirst}
  const chain = (t) => {
    const out = []
    for (let el = t instanceof Element ? t : null; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const s = getComputedStyle(el)
      out.push({ overflowX: s.overflowX, overflowY: s.overflowY, scrollLeft: el.scrollLeft, scrollTop: el.scrollTop,
        scrollWidth: el.scrollWidth, scrollHeight: el.scrollHeight, clientWidth: el.clientWidth, clientHeight: el.clientHeight })
    }
    const h = getComputedStyle(document.documentElement), b = document.body ? getComputedStyle(document.body) : h
    const flow = (x, y) => { const f = x !== 'visible' ? x : y; return f === 'hidden' || f === 'clip' ? 'hidden' : 'auto' }
    const p = page()
    out.push({ overflowX: flow(h.overflowX, b.overflowX), overflowY: flow(h.overflowY, b.overflowY), scrollLeft: p.scrollLeft, scrollTop: p.scrollTop,
      scrollWidth: p.scrollWidth, scrollHeight: p.scrollHeight, clientWidth: p.clientWidth, clientHeight: p.clientHeight })
    return out
  }
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); parent.postMessage({ uxwoz: 'zoom', dy: e.deltaY, x: e.clientX, y: e.clientY }, '*'); return } // a pinch arrives as Ctrl+wheel
    if (scrollsFirst(chain(e.target), e.deltaX, e.deltaY)) return
    e.preventDefault()
    parent.postMessage({ uxwoz: 'wheel', dx: e.deltaX, dy: e.deltaY }, '*')
  }, { passive: false })
  // Touch: one finger belongs to the screen (the page scrolls natively, a tap clicks) until nothing under it can scroll
  // that way: then the rest of the swipe moves the canvas, as the wheel does (swipeStep). Two fingers move and zoom the
  // canvas. Points go out in the frame's pixels and, as sx, sy, sd, on the device's screen, which stays put while the
  // canvas moves and zooms this frame under the fingers; \`start\` begins a gesture (or a new count of fingers).
  const swipeStep = ${swipeStep}
  let pinch = null, swipe = null
  const mid = (a, b, x, y) => ({ x: (a[x] + b[x]) / 2, y: (a[y] + b[y]) / 2, d: Math.hypot(a[x] - b[x], a[y] - b[y]) })
  const at = (ts) => { const c = mid(ts[0], ts[1], 'clientX', 'clientY'), s = mid(ts[0], ts[1], 'screenX', 'screenY'); return { ...c, sx: s.x, sy: s.y, sd: s.d } }
  const begin = (e) => {
    pinch = e.touches.length > 1 ? { start: true } : null
    const t = e.touches.length === 1 ? e.touches[0] : null
    swipe = t ? { x: t.screenX, y: t.screenY, x0: t.screenX, y0: t.screenY, across: null, canvas: false } : null
  }
  for (const n of ['touchstart', 'touchend', 'touchcancel']) addEventListener(n, begin, { passive: true })
  addEventListener('touchmove', (e) => {
    if (!swipe || e.touches.length !== 1) return
    const s = swipeStep(swipe, e.touches[0].screenX, e.touches[0].screenY, (dx, dy) => scrollsFirst(chain(e.target), dx, dy))
    if (!s) return
    if (e.cancelable) e.preventDefault()
    if (s.dx || s.dy) parent.postMessage({ uxwoz: 'wheel', dx: s.dx, dy: s.dy }, '*')
  }, { passive: false })
  addEventListener('touchmove', (e) => {
    if (!pinch || e.touches.length < 2) return
    e.preventDefault()
    const p = at(e.touches)
    parent.postMessage({ uxwoz: 'pinch', x: p.x, y: p.y, d: p.d, sx: p.sx, sy: p.sy, sd: p.sd, start: pinch.start }, '*')
    pinch.start = false
  }, { passive: false })
  addEventListener('gesturestart', (e) => e.preventDefault()) // Safari's own pinch would zoom the page
  // A mouse drags a mock's content as a finger does on a phone: a press anywhere (a row, a link, a button too) but on
  // a field, a chooser, a slider, a scrollbar or text already selected, then a move of a few px, scrolls the part
  // under it while it can (the wheel's rule); then the rest of the drag moves the canvas (swipeStep). A drag
  // selects no text, drags no link, and clicks nothing.
  const FIRM = 'input,select,textarea,option,[contenteditable],[role=slider],[draggable=true]'
  // A scrollbar: the strip a scrollbar takes, or, where scrollbars float over the content (a Mac), the last 16 px of
  // anything under the pointer that scrolls that way.
  const BAR = 16
  const onBar = (e, t) => {
    const d = document.documentElement
    if (e.clientX >= d.clientWidth || e.clientY >= d.clientHeight) return true
    for (let el = t; el; el = el.parentElement) {
      const page = el === d || el === document.body, s = getComputedStyle(el), p = page ? d : el
      const r = page ? { left: 0, top: 0, right: d.clientWidth, bottom: d.clientHeight } : el.getBoundingClientRect()
      const ys = p.scrollHeight > p.clientHeight + 1 && (page || /auto|scroll/.test(s.overflowY))
      const xs = p.scrollWidth > p.clientWidth + 1 && (page || /auto|scroll/.test(s.overflowX))
      if (ys && e.clientX >= r.right - BAR) return true
      if (xs && e.clientY >= r.bottom - BAR) return true
    }
    return false
  }
  const inSelection = (t) => { const s = getSelection(); return !!s && !s.isCollapsed && s.containsNode(t, true) }
  let drag = null, dragged = false
  addEventListener('dragstart', (e) => { if (drag) e.preventDefault() }, true)
  addEventListener('pointerdown', (e) => {
    drag = null
    if (e.pointerType !== 'mouse' || e.button !== 0 || !(e.target instanceof Element) || up(e.target, FIRM) || onBar(e, e.target) || inSelection(e.target)) return
    drag = { s: { x: e.screenX, y: e.screenY, x0: e.screenX, y0: e.screenY, across: null, canvas: false }, t: e.target, on: false }
  }, true)
  addEventListener('pointermove', (e) => {
    if (!drag) return
    if (!(e.buttons & 1)) return void (drag = null)
    const d = drag, dx = d.s.x - e.screenX, dy = d.s.y - e.screenY
    const step = swipeStep(d.s, e.screenX, e.screenY, (x, y) => scrollsFirst(chain(d.t), x, y))
    if (d.s.across == null) return
    if (!d.on) { d.on = true; try { document.documentElement.setPointerCapture(e.pointerId) } catch {} }
    getSelection()?.removeAllRanges()
    if (step) { if (step.dx || step.dy) parent.postMessage({ uxwoz: 'wheel', dx: step.dx, dy: step.dy }, '*'); return }
    const sx = d.s.across ? dx : 0, sy = d.s.across ? 0 : dy
    for (let el = d.t; el; el = el.parentElement) {
      if (el === document.body || el === document.documentElement) { page().scrollBy(sx, sy); break }
      if (scrollsFirst(chain(el).slice(0, 1), sx, sy)) { el.scrollBy(sx, sy); break }
    }
  }, true)
  addEventListener('pointerup', () => { dragged = !!drag?.on; drag = null; if (dragged) setTimeout(() => { dragged = false }) }, true)
  window.addEventListener('click', (e) => { if (dragged) { dragged = false; e.preventDefault(); e.stopImmediatePropagation() } }, true)
  // What the mock's script listens to for clicks, from here on (this script's own are above, or added with ours).
  const heard = new WeakSet(), sends = new WeakSet(), listen = EventTarget.prototype.addEventListener
  EventTarget.prototype.addEventListener = function (type, ...rest) {
    if (/^(click|(mouse|pointer)(down|up)|touch(start|end))$/.test(type)) heard.add(this || window)
    if (type === 'submit') sends.add(this || window)
    return apply(listen, this || window, [type, ...rest])
  }
  const ours = (type, f) => apply(listen, window, [type, f, true])
  // A button, or a row that looks clickable (a role, a hand for a pointer), that does nothing: the app says so. It does
  // nothing when no script listens to it or to a part around it, and within a quarter of a second of a real click
  // nothing in the page changed, scrolled or was refused, no field got other words or the keyboard, and no timer was set or
  // dialog asked for (a script that listens to the whole page may have had nothing to do with it). A field, a label, a
  // fold, a link, a control marked as off and a toggle that is on are left alone.
  const CONTROL = 'button,[role=button],[role=link],[role=tab],[role=menuitem],[role=option],[role=switch],[role=checkbox],[role=radio]'
  const FIELD = 'a,summary,label,input,select,textarea,option,audio,video,[contenteditable]'
  const DOES = '[type=reset],[popovertarget],[commandfor],[aria-current],[aria-selected=true],[aria-pressed=true],[aria-checked=true],[aria-disabled=true]'
  const QUIET_MS = 250
  let watch = null
  const acted = () => { if (watch) watch.acted = true }
  for (const n of ['scroll', 'input', 'change', 'invalid', 'toggle']) ours(n, acted)
  for (const n of ['setTimeout', 'setInterval', 'requestAnimationFrame', 'alert', 'confirm', 'prompt']) {
    const was = window[n]
    if (was) window[n] = function (...a) { acted(); return apply(was, window, a) }
  }
  // What a script can change with no change to the page's elements: what its fields hold, and where the keyboard is.
  const held = () => [document.activeElement, ...all('input,select,textarea').flatMap((f) => [f.value, f.checked])]
  const dead = (t) => {
    if (!(t instanceof Element) || up(t, FIELD)) return false
    const c = up(t, CONTROL) || (getComputedStyle(t).cursor === 'pointer' ? t : null)
    if (!c || c.disabled || apply(matches, c, [DOES])) return false
    const act = up(t, '[data-action]'), form = c.form && c.type === 'submit' ? c.form : null
    if (act && (act.tagName !== 'FORM' || form)) return false
    for (let n = t; n && n !== document.body; n = n.parentElement) if (uses(n)) return false
    if (form && (sends.has(document) || sends.has(window))) return false
    for (let n = form; n; n = n.parentElement) if (sends.has(n) || n.onsubmit) return false
    return true
  }
  ours('click', (e) => {
    if (watch) watch.stop()
    if (!final || !clicked(e) || !dead(e.target)) return
    const seen = new MutationObserver((list) => { if (list.some((m) => m.attributeName !== 'data-pressed')) mine.acted = true })
    const was = held()
    const mine = watch = { acted: false, stop: () => { seen.disconnect(); if (watch === mine) watch = null } }
    seen.observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
    later(() => {
      if (watch !== mine) return
      mine.stop()
      const now = held()
      if (!mine.acted && !e.defaultPrevented && now.length === was.length && now.every((v, i) => v === was[i])) tell({ uxwoz: 'nowhere' })
    }, QUIET_MS)
  })
})()`

// Controls that open another screen are blue in every theme, the rest a neutral ink, so Pico's own
// blue cannot be mistaken for them. Blue links show their underline only on hover, so a tab bar looks
// the same whatever markup the model chose. A form with an action prompt has a blue submit button.
const GO = `[data-action]:not(form), form[data-action] :is(button:not([type="button"]), [type="submit"])`
export const NAV_CSS = `main { --pico-primary: #373c44; --pico-primary-background: #525f7a; --pico-primary-border: #525f7a;
  --pico-primary-underline: rgba(55, 60, 68, .5); --pico-primary-hover: #1f2329; --pico-primary-hover-background: #48536b;
  --pico-primary-hover-border: #48536b; --pico-primary-hover-underline: #1f2329; --pico-primary-focus: rgba(82, 95, 122, .25);
  --pico-primary-inverse: #fff; }
main :is(${GO}) { color: #2a5bd7 !important; border-color: #2a5bd7 !important; text-decoration-color: #2a5bd7 !important; }
main :is(button, [role="button"], input, select):is(${GO}) { background-color: #e9effc !important; }
main a:is(${GO}) { text-decoration-line: none !important; }
main a:is(${GO}):hover { text-decoration-line: underline !important; }
main [aria-current="page"] { font-weight: 700 !important; text-decoration-line: underline !important; text-underline-offset: .25em; }`

// Our layout rules, after the theme. A mock is as wide as its frame: Pico stops a page at 1200 or 1450 px (a main the
// model wrote inside keeps the limit it gave it). Pico grows its text with the window; a fixed 16 px keeps
// screens in scale with the app around them. Pico paints its background on the page only, so a part with its own
// data-theme gets it painted too (Mockup keeps it paper). A wrapper that is a screen's own look (a themed main, div or
// section, or a main with a background) reaches the screen's sides, and its top or bottom when nothing shows above or
// below it. A card in a bulleted list gets no bullet, nor does an item
// of a list the model gave none; a checkbox's label is as wide as its place, so what it puts at the right edge gets there; on a wide screen a field is no wider than a field needs, and still stands under its label's words. In a top bar the
// name stands level with the list of links. Pico leaves no room under a bar of bare links, between a link, a button or a
// div and the heading after it, nor between a button or a link of the page itself (← Back) and the next block, nor between a row with a button
// in it and a card or a field's label. Each
// gets what stands between other parts, but not where the model lays that part out or places it itself, where a button
// with a type has that room below it already, or where Pico gives a heading its own, larger space (after SPACED). In a
// list or a card the line under a link stays close to it, as under a plain title. These give way to any style of the model's. Every
// rule that uses :has() stands alone: a browser without it drops that rule only. The export uses them too.
const OWN_LOOK = 'body > main > :is(:is(main, div, section)[data-theme], main[style*="background"])'
const SHOWN = ':not(title, meta, script, style)'
const FLOW = ':where(:not([style*="display"], nav, hgroup))'
const UNPLACED = ':where(:not([style*="absolute"], [style*="fixed"]))'
const SPACED = ':where(article, address, blockquote, dl, figure, form, ol, p, pre, table, ul)'
const FORMED = 'label, form, fieldset'
export const SCREEN_CSS = `body > main { --pad-y: 20px; --pad-x: 24px; width: 100%; max-width: none; margin: 0; padding: var(--pad-y) var(--pad-x); box-sizing: border-box; }
@media (max-width: 600px) { body > main { --pad-y: 16px; --pad-x: 16px; } }
main [data-theme] { background-color: var(--pico-background-color); color: var(--pico-color); }
${OWN_LOOK} { margin-inline: calc(-1 * var(--pad-x)); padding-inline: var(--pad-x); }
${OWN_LOOK}:not(${SHOWN} ~ *) { margin-top: calc(-1 * var(--pad-y)); padding-top: var(--pad-y); }
${OWN_LOOK}:not(:has(~ ${SHOWN})) { margin-bottom: calc(-1 * var(--pad-y)); padding-bottom: var(--pad-y); }
main ul > li:has(> :is(article, details, fieldset)) { list-style: none; }
:where([type=checkbox], [type=radio]) + small { display: inline; width: auto; margin: 0; }
label:has([type=checkbox], [type=radio]) { width: auto; }
[style*="list-style"] > li { list-style: inherit; }
:where(nav:not([style*="column"])) { align-items: center; }
:where(:is(main, header:not([style*="display"])) > nav:not([style*="position"], :has(ul, ol))) { margin-bottom: .75rem; }
${FLOW} > :where(a, button:not([type]), div)${UNPLACED} + :is(h1, h2, h3, h4, h5, h6):not(${SPACED} ~ *)${UNPLACED} { margin-top: .75rem; }
${FLOW} > :where(main > a, a[role="button"], button:not([type]))${UNPLACED} + :is(p, ul, div, section, article, ${FORMED})${UNPLACED} { margin-top: .75rem; }
${FLOW} > :where(div, header)${UNPLACED}:where(:has(> :is(button:not([type]), a[role="button"])):not(:has(> button[type]))) + :is(article, ${FORMED})${UNPLACED} { margin-top: .75rem; }
@media (min-width: 900px) { main :is(input:not([type="checkbox"], [type="radio"], [type="range"]), select, textarea, button[type="submit"]):not([role="group"] > *, [role="search"] > *) { max-width: 36rem; }
  :where(label > :is(input:not([type="checkbox"], [type="radio"], [type="range"]), select):not([type="checkbox"] ~ *, [type="radio"] ~ *)) { display: block; } }
:root { --pico-font-size: 100%; --pico-spacing: .75rem; --pico-typography-spacing-vertical: .75rem;
  --pico-block-spacing-vertical: .75rem; --pico-block-spacing-horizontal: 1rem;
  --pico-form-element-spacing-vertical: .5rem; --pico-form-element-spacing-horizontal: .75rem; }`
// The keyboard's ring: dark with white inside, so it shows on any background (Pico's is a pale grey). A field keeps its
// own, which a click shows too. A select pressed with a mouse or a finger counts as `:focus-visible` as well: the frame's
// script marks the page `data-pressed` until the next key. A mock's own outline wins; the white must beat the theme's `!important` button shadow.
// In the frame only, not in the export.
const TYPED = ':not(input:not([type=checkbox], [type=radio], [type=range], [type=submit], [type=button], [type=reset], [type=image]), textarea, [contenteditable], [data-pressed] select)'
const RING_CSS = `main :focus-visible:where(${TYPED}), main details summary:focus-visible:not([role]) { outline: 3px solid #1f2329; outline-offset: 2px; box-shadow: 0 0 0 2px #fff !important; }`
// While holding comments (the script's `holds`), an iPhone's own answers to a long press stay away: a link's menu, the
// text's selection and, on a field nobody types in, its loupe.
const HOLD_CSS = `[data-hold], [data-hold] * { -webkit-touch-callout: none; }
[data-hold], [data-hold] :is(input, textarea):not(:focus) { -webkit-user-select: none; user-select: none; }`
// In the frame the page scrolls inside the device's size and fills it at least, so a bar pinned to the bottom sits
// at the frame's bottom; vh units are the frame's own. A screen's own-look wrapper grows to fill the frame. A fieldset is
// as wide as its screen, not as its widest row (the browser's default), so a row in it wraps or scrolls inside it.
const FRAME_CSS = `html { overscroll-behavior: contain; }\nhtml, body { margin: 0; }\nbody > main { min-height: 100vh; }
body > main:has(> :is(:is(main, div, section)[data-theme], main[style*="background"])) { display: flex; flex-direction: column; }
${OWN_LOOK} { flex-grow: 1; }\nfieldset { min-inline-size: 0; }\n${RING_CSS}\n${HOLD_CSS}\n${SCREEN_CSS}`

/** What a mock's page may load: what is inside it, `data:` and `blob:` images, and fonts from `fonts`. Nothing else. */
export const contentPolicy = (fonts = "'none'") => `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; `
  + `script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src ${fonts}; form-action 'none'">`

/**
 * The iframe's srcdoc: theme CSS inlined, our script, the fragment in <main>. The frame has its device's size (the
 * caller sets it) and the page scrolls inside. `origin` serves the theme's font: the frame has no origin of its own.
 */
export function framePage(fragment: string, css: string, final: boolean, key = '', origin = globalThis.location?.origin): string {
  const style = css.replace(/<\/style/gi, '<\\/style')
  return `<!doctype html><html data-theme="light"><head><meta charset="utf-8">${contentPolicy(origin && `${origin}/themes/`)}`
    + `<meta name="viewport" content="width=device-width, initial-scale=1">`
    + `<style>${style}</style><style>${FRAME_CSS}\n${NAV_CSS}</style><script>${bootstrap(final, key)}</script></head>`
    + `<body${final ? '' : ' style="cursor:progress"'}><main${dirOf(fragment) && ' dir="rtl"'}>${fragment}</main></body></html>`
}

/** The iframe's sandbox flags: scripts and forms, no same-origin access to the app. */
export const FRAME_SANDBOX = 'allow-scripts allow-forms'

/** Add a streaming mock's newly finished parts at most this often while chunks arrive. */
export const REBUILD_MS = 300

// ---- A mock while it streams: only finished parts show, and they are added in place.

/** Elements whose finished children show as they come; every other element shows once its closing tag has arrived. */
const CONTAINERS = new Set(['main', 'div', 'section', 'article', 'header', 'footer', 'aside', 'form', 'fieldset', 'body', 'html'])
/** Elements whose text is not markup. */
const RAW = new Set(['script', 'style', 'title', 'textarea'])

/**
 * Whether a container's attributes make it one part, shown once finished: a later child would move the earlier ones.
 * That is a row of columns (Pico's grid, a group, a flex row, a grid whose columns fit their count), content centred
 * or spread along its axis, a bar pinned to an edge, or a part marked shared (`data-component`).
 */
export function wholePart(attrs: string): boolean {
  const attr = (n: string) => {
    const m = attrs.match(new RegExp(`(?:^|\\s)${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>"']+))`, 'i'))
    return m ? (m[1] ?? m[2] ?? m[3] ?? '') : null
  }
  if (attr('data-component') != null || attr('role')?.trim().toLowerCase() === 'group') return true
  if ((attr('class') ?? '').toLowerCase().split(/\s+/).includes('grid')) return true
  const s = (attr('style') ?? '').toLowerCase().replace(/\s+/g, '')
  if (/(^|;)position:(fixed|sticky|absolute)/.test(s)) return true
  if (/(justify|align|place)-(content|items):(center|end|flex-end|space|baseline|last)/.test(s)) return true
  if (/(^|;)display:(inline-)?flex/.test(s) && !/flex-(direction|flow):column/.test(s)) return true
  return /(^|;)display:(inline-)?grid/.test(s) && /auto-fit|grid-auto-flow:column/.test(s)
}

/** Elements that sit in a line with their neighbours: a run of them (and the text between) shows only whole. */
const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'br', 'button', 'canvas', 'cite', 'code', 'data', 'del', 'dfn', 'em', 'i', 'img',
  'input', 'ins', 'kbd', 'label', 'mark', 'meter', 'output', 'progress', 'q', 's', 'samp', 'select', 'small', 'span', 'strong', 'sub',
  'sup', 'svg', 'textarea', 'time', 'u', 'var', 'wbr', 'math', 'video', 'audio', 'picture', 'iframe', 'object', 'embed'])
/** Elements that show nothing: they join the parts around them. */
const UNSEEN = new Set(['title', 'meta', 'link', 'style', 'script', 'template', 'base'])
/** Start tags that end an open <p>, as HTML's parser ends it. */
const ENDS_P = /^(address|article|aside|blockquote|details|dialog|div|dl|fieldset|figcaption|figure|footer|form|h[1-6]|header|hgroup|hr|main|menu|nav|ol|p|pre|section|table|ul)$/
/** Elements whose end tag may be left out, and the start tags of siblings that end them. */
const ENDED_BY: Record<string, RegExp> = {
  p: ENDS_P, li: /^li$/, dt: /^(dt|dd)$/, dd: /^(dt|dd)$/, tr: /^(tr|tbody|thead|tfoot)$/, td: /^(td|th|tr|tbody|thead|tfoot)$/,
  th: /^(td|th|tr|tbody|thead|tfoot)$/, option: /^(option|optgroup)$/, thead: /^(tbody|tfoot)$/, tbody: /^(tbody|tfoot)$/,
}

/**
 * Where an element whose end tag may be left out ends, as HTML's parser ends it: after its end tag, at the start of a
 * sibling that ends it (a block ends a `p`), or at its parent's end tag. `implied`: no end tag of its own. -1: not yet.
 */
export function optionalEnd(html: string, start: number, tag: string): { end: number; implied: boolean } | -1 {
  const at = new RegExp(OPEN_TAG.source, 'iy')
  at.lastIndex = start
  const open = at.exec(html)
  if (!open) return -1
  const re = /<script\b[\s\S]*?<\/script\s*>|<!--[\s\S]*?-->|<(\/?)([a-z][\w-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*?(\/?)>/gi
  re.lastIndex = start + open[0].length
  const inside: string[] = []
  for (let m; (m = re.exec(html));) {
    if (!m[2]) continue
    const name = m[2].toLowerCase()
    if (m[1]) {
      if (!inside.length && name === tag) return { end: m.index + m[0].length, implied: false }
      const k = inside.lastIndexOf(name)
      if (k >= 0) inside.length = k
      else return { end: m.index, implied: true } // its parent's end
    } else {
      if ((!inside.length || tag === 'p') && ENDED_BY[tag]!.test(name)) return { end: m.index, implied: true }
      if (!m[3] && !VOID.has(name)) inside.push(name)
    }
  }
  return -1
}

/**
 * The finished parts of a fragment still streaming, as HTML that closes the containers it opened. A container shows
 * its finished children; any other element (a table, a list, a paragraph, a button, an svg) only once complete. A run
 * of inline parts and text shows only whole, once a block or the container's end follows it: a taller part joining
 * the line would move the earlier ones. End tags HTML lets a writer leave out are found where the parser puts them.
 * Scripts and comments are left out. Each call on a longer reply gives the same parts or more.
 */
export function finishedParts(html: string): string {
  const open: string[] = [], tagAt = new RegExp(OPEN_TAG.source, 'iy'), closeAt = /<\/([a-z][\w-]*)\s*>/iy
  let out = '', i = 0, safe = { len: 0, open: [] as string[] }, run = false
  const done = () => { safe = { len: out.length, open: [...open] }; run = false }
  // A block begins, or its container ends: the line of inline parts before it is whole.
  const block = () => { if (run) done() }
  while (i < html.length) {
    const lt = html.indexOf('<', i)
    if (lt < 0) break // text that no tag follows yet
    if (lt > i) {
      const text = html.slice(i, lt)
      out += text
      if (text.trim()) run = true
      i = lt
    }
    if (html.startsWith('<!', i)) {
      const end = html.indexOf(html.startsWith('<!--', i) ? '-->' : '>', i)
      if (end < 0) break
      i = end + (html.startsWith('<!--', i) ? 3 : 1)
      continue
    }
    if (html[i + 1] === '/') {
      closeAt.lastIndex = i
      const m = closeAt.exec(html)
      if (!m) break
      const k = open.lastIndexOf(m[1]!.toLowerCase())
      if (k >= 0) { block(); out += open.slice(k).reverse().map((t) => `</${t}>`).join(''); open.length = k; done() }
      i += m[0].length
      continue
    }
    tagAt.lastIndex = i
    const m = tagAt.exec(html)
    if (!m) {
      if (/[a-z]/i.test(html[i + 1] ?? 'a')) break // a tag still arriving
      out += '<'
      run = true
      i++
      continue
    }
    const tag = m[1]!.toLowerCase(), after = i + m[0].length, inline = INLINE.has(tag), unseen = UNSEEN.has(tag)
    if (!inline && !unseen) block()
    if (RAW.has(tag)) {
      const close = new RegExp(`</${tag}\\s*>`, 'gi')
      close.lastIndex = after
      const c = close.exec(html)
      if (!c) break
      if (tag !== 'script') out += html.slice(i, c.index + c[0].length)
      i = c.index + c[0].length
      if (inline) run = true
    } else if (m[3] || VOID.has(tag)) {
      out += m[0]
      i = after
      if (inline) run = true
      else if (!unseen) done()
    } else if (CONTAINERS.has(tag) && !wholePart(m[2]!)) {
      out += m[0]
      open.push(tag)
      i = after
    } else {
      const o = ENDED_BY[tag] ? optionalEnd(html, i, tag) : { end: elementEnd(html, i), implied: false }
      if (o === -1 || o.end < 0) break
      out += html.slice(i, o.end).replace(/<script\b[\s\S]*?<\/script\s*>/gi, '') + (o.implied ? `</${tag}>` : '')
      i = o.end
      if (inline) run = true
      else if (!unseen) done()
    }
  }
  return out.slice(0, safe.len) + safe.open.reverse().map((t) => `</${t}>`).join('')
}

/** HTML in which no script can run: no <script> element, no `on…` attribute, no frame's own page (`srcdoc`). What a
 *  streaming frame gets. */
export function inert(html: string): string {
  return html.replace(/<script\b[\s\S]*?(<\/script\s*>|$)/gi, '').replace(new RegExp(OPEN_TAG.source, 'gi'), (tag, name: string, attrs: string, self: string) =>
    /\s(on|srcdoc)/i.test(attrs) ? `<${name}${attrs.replace(/\s+(?:on[^\s=>"'/]*|srcdoc)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?(?=[\s/>]|$)/gi, '')}${self ? '/' : ''}>` : tag)
}

/** A node as growInto needs it: the DOM's, or a test's. */
export interface GrowNode {
  nodeType: number; nodeName: string; data?: string; childNodes: ArrayLike<GrowNode>
  getAttributeNames?(): string[]; getAttribute?(n: string): string | null
  append(n: GrowNode): void; remove(): void; cloneNode(deep: boolean): GrowNode
}

/**
 * Grow the page's `live` nodes from the parts they were made from (`was`) to the parts now (`now`). Sources are
 * compared, not the live page: a node whose source did not change is kept as it is (a <details> opened stays open) and
 * grown in turn; from the first difference on, the rest is replaced by copies of `now`. What shows already is never
 * rebuilt, so it does not move or flash. Copied into the frame as source, so it uses nothing from outside.
 */
export function growInto(live: GrowNode, was: GrowNode, now: GrowNode): void {
  const l = Array.from(live.childNodes), w = Array.from(was.childNodes), n = Array.from(now.childNodes)
  const same = (x: GrowNode, y: GrowNode) => {
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) return false
    if (x.nodeType !== 1) return true
    const a = x.getAttributeNames!(), b = y.getAttributeNames!()
    return a.length === b.length && a.every((k) => x.getAttribute!(k) === y.getAttribute!(k))
  }
  let i = 0
  for (; i < l.length && i < w.length && i < n.length && same(w[i]!, n[i]!) && l[i]!.nodeName === n[i]!.nodeName; i++) {
    if (n[i]!.nodeType === 1) growInto(l[i]!, w[i]!, n[i]!)
    else if (w[i]!.data !== n[i]!.data) l[i]!.data = n[i]!.data
  }
  for (const x of l.slice(i)) x.remove()
  for (const y of n.slice(i)) live.append(y.cloneNode(true))
}

// Tags read with quotes in mind: tree.ts's linksIn.

/** An opening tag, its attributes read with quotes in mind (a `>` inside a quoted value is no end). */
export const OPEN_TAG = /<([a-z][\w-]*)((?:\s+[^\s=>"'/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)\s*(\/?)>/gi
export const VOID = new Set(['input', 'img', 'br', 'hr', 'area', 'col', 'embed', 'source', 'wbr', 'meta', 'link'])

/** Where the element whose opening tag starts at `start` ends, nested ones counted, scripts skipped; -1 when it has no end yet. */
export function elementEnd(html: string, start: number): number {
  // A sticky copy: OPEN_TAG's own lastIndex must stay 0, as matchAll starts from it.
  const at = new RegExp(OPEN_TAG.source, 'iy')
  at.lastIndex = start
  const open = at.exec(html)
  if (!open) return -1
  const tag = open[1]!.toLowerCase(), after = start + open[0].length
  if (open[3] || VOID.has(tag)) return after
  const re = new RegExp(`<script\\b[\\s\\S]*?</script\\s*>|<(/?)${tag}\\b(?:[^>"']|"[^"]*"|'[^']*')*>`, 'gi')
  re.lastIndex = after
  let depth = 1
  for (let m; (m = re.exec(html));) {
    if (/^<script/i.test(m[0]) && tag !== 'script') continue
    depth += m[1] ? -1 : 1
    if (!depth) return m.index + m[0].length
  }
  return -1
}
