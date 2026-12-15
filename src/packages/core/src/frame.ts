// The model's HTML fragment as the srcdoc page of a sandboxed iframe. Runs in the browser too: no Node or Bun APIs.

/** A rule a reply wrote around the head of its screen: the project's first Draw asks for them (SEED_RULES). */
export interface PickedRule { id: string; text: string }

/**
 * Remove a markdown fence (and prose around it) if the model added one, and words in front of the HTML: a mock starts
 * with a tag, so a sentence in front of it is the model talking (*Here is…*, a refusal). After such words the HTML starts
 * at <title>, or else at the first tag that begins a line; a tag inside the sentence (*using <article> cards*) is not
 * it. Of several fences, the first that holds a tag; inside it the code shows as it is. Mid-stream the cut never moves
 * back: nothing shows until a start is found. The code is never changed, but for the rule lines (readReply).
 */
export const extractFragment = (raw: string): string => readReply(raw).html

/**
 * A reply read: its screen (extractFragment), and the rule lines "rule short-id: the rule" written before the screen's
 * first element other than its <title> and <meta> (the project's first screen writes them, SEED_RULES). Such a line is
 * cut out wherever it stands there, before the title or after it; it ends at its line's end or at the first `<`, where
 * the screen goes on. A line still arriving shows nothing.
 */
export function readReply(raw: string): { html: string; rules: PickedRule[] } {
  const rules: PickedRule[] = []
  const found = [...raw.matchAll(/(?:^|\n)[ \t]*```[^\n`]*\n([\s\S]*?)(?:\n[ \t]*```|$)/g)], blocks = found.map((b) => b[1]!)
  if (blocks.length) {
    // Rules may sit before the fences, or in a fence of their own: the screen is in the first fence that holds a tag.
    headRules(`${raw.slice(0, found[0]!.index)}\n`, rules)
    // A closed fence's last line is whole.
    found.forEach((f, n) => headRules(/```\s*$/.test(f[0]) ? `${blocks[n]}\n` : blocks[n]!, rules))
    const block = blocks.find((b) => /<[a-z!]/i.test(headRules(b, []))) ?? blocks[0]!
    return { html: headRules(block, []), rules }
  }
  if (/^\s*`{1,3}[^\n`]*$/.test(raw)) return { html: '', rules } // an opening fence, mid-stream
  return { html: startOf(headRules(raw, rules)), rules }
}

/** The text with the rule lines of its head cut out (pushed to `rules`); the head is everything before its first
 *  element other than <title> and <meta>. */
function headRules(text: string, rules: PickedRule[]): string {
  const t = text.replace(/\r/g, '')
  let out = '', i = 0, cut = false
  for (;;) {
    // The blank after a rule line goes with it.
    const j = i + /^\s*/.exec(t.slice(i))![0].length, rest = t.slice(j), from = cut ? j : i
    cut = false
    const keep = /^<title\b[\s\S]*?<\/title\s*>|^<meta\b[^>]*>/i.exec(rest)
    if (keep) { out += t.slice(from, j + keep[0].length); i = j + keep[0].length; continue }
    const rule = /^[-*]?[ \t]*rule[ \t]+([\w-]+)[ \t]*:[ \t]*([^<\n]*)/i.exec(rest)
    // The start of a line that may still become a rule shows nothing yet.
    if (!rule && /^[-*]?[ \t]*(r(u(l(e([ \t]+[\w-]*[ \t]*)?)?)?)?)?$/i.test(rest)) return out
    // Before any tag, another line (a sentence, a line that is no rule) is words in front: startOf drops them.
    const line = !rule && !/</.test(out) && /^[^<\n]*\n/.exec(rest)
    if (line) { out += t.slice(from, j + line[0].length); i = j + line[0].length; continue }
    if (!rule) return out + t.slice(from)
    const after = j + rule[0].length
    if (after >= t.length) return out // the line is still arriving
    const said = rule[2]!.trim()
    if (said) rules.push({ id: rule[1]!.toLowerCase(), text: said })
    i = after
    cut = true
  }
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

/** The one-sentence design idea the model gives a screen in <meta name="idea">, or '' if it gave none. */
export function screenIdea(html: string): string {
  const tag = html.match(/<meta\s+name=["']idea["'][^>]*>/i)?.[0] ?? ''
  const t = tag.match(/content=(?:"([^"]*)"|'([^']*)')/i)
  const s = t?.[1] ?? t?.[2] ?? ''
  return decode(s).replace(/\s+/g, ' ').trim().slice(0, 140)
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

/** A part glued to the window (`position: fixed`) in the frame's pixels, with its own side padding; `seen`: not
 *  hidden (visibility, opacity 0). */
export interface GluedPart { x: number; y: number; w: number; h: number; padL: number; padR: number; seen: boolean }

/**
 * What the page does for the parts glued to the window (W × H, the mock's side space `side`). A visible part that
 * touches the window's top or bottom edge (a bar) gets room at that edge, so the page's first and last rows scroll out
 * from under it. A part that reaches both the left and the right edge gets the side space as padding, so its content
 * keeps off the edges. Any other part (a floating button, a centred dialog, a hidden toast) is left as drawn, and so is
 * one taller than half the window (a sheet). Copied into the frame as source, so it uses nothing from outside.
 */
export function glued(parts: GluedPart[], W: number, H: number, side: number): { top: number; bottom: number; pads: { left: number; right: number }[] } {
  let top = 0, bottom = 0
  const pads = parts.map((p) => {
    const none = { left: 0, right: 0 }
    if (!p.seen || p.w <= 0 || p.h <= 0 || p.h > H / 2 || p.x >= W || p.x + p.w <= 0 || p.y >= H || p.y + p.h <= 0) return none
    if (p.y <= 1) top = Math.max(top, p.y + p.h)
    if (p.y + p.h >= H - 1) bottom = Math.max(bottom, H - p.y)
    if (p.x > 1 || p.x + p.w < W - 1) return none
    return { left: Math.max(0, Math.ceil(side - p.padL)), right: Math.max(0, Math.ceil(side - p.padR)) }
  })
  return { top: Math.ceil(top), bottom: Math.ceil(bottom), pads }
}

// Our script, before the model's markup: clicks on data-action controls become messages to the app,
// and the frame never navigates. While the screen streams (`final` false), controls do nothing.
const bootstrap = (final: boolean, key: string, natural: boolean) => `(() => {
  const final = ${final}
  // A mock's own script runs in this page too, after this one. It must not be able to open a mock (a paid draw): so
  // this script takes out of its reach, before it runs, what a click message needs: its key (the app ignores an
  // action without it, so this script's text leaves the page at once), the app's window (\`parent\` can be replaced),
  // and the browser's own word on a real click (a page can fake \`navigator.userActivation\`, not \`isTrusted\`).
  const key = ${JSON.stringify(key)}, host = parent, apply = Reflect.apply
  document.currentScript?.remove()
  const ua = navigator.userActivation, uaActive = ua && Object.getOwnPropertyDescriptor(Object.getPrototypeOf(ua), 'isActive')?.get
  const clicked = (e) => !!e.isTrusted && (!ua || (uaActive ? apply(uaActive, ua, []) : !!ua.isActive))
  const tell = (m) => host.postMessage(key ? { ...m, key } : m, '*')
  // A form opens a mock only on a submit that follows, within a second, a real press on one of its own submit
  // controls or Enter in one of its fields: a script's requestSubmit() makes a trusted submit event too. The DOM's
  // own lookups are kept here, before the mock's script could replace them.
  const closest = Element.prototype.closest, matches = Element.prototype.matches
  const up = (el, sel) => el instanceof Element ? apply(closest, el, [sel]) : null
  let armed = null
  const arm = (e, form) => { if (e.isTrusted && form) armed = { form, at: performance.now() } }
  addEventListener('click', (e) => {
    const c = up(e.target, 'button,input')
    if (c && apply(matches, c, ['button:not([type=button]):not([type=reset]),input[type=submit],input[type=image]'])) arm(e, up(c, 'form'))
  }, true)
  addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && up(e.target, 'input')) arm(e, up(e.target, 'form'))
  }, true)
  const pressed = (form) => { const a = armed; armed = null; return !!a && a.form === form && performance.now() - a.at < 1000 }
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
  // Only a real click opens a screen: a script cannot start paid generations.
  const go = (e, prompt, label, part) => {
    if (!final || typeof prompt !== 'string' || !prompt.trim() || !clicked(e)) return
    tell({ uxwoz: 'action', prompt: prompt.trim().slice(0, 500), label: String(label || '').slice(0, 80), part })
  }
  const labelOf = (el) => { const w = (n) => n.nodeType === 8 ? '' : n.childNodes?.length ? [...n.childNodes].map(w).join(' ') : n.textContent || ''; return el ? (el.getAttribute('aria-label') || w(el).trim() || el.value || '').trim().replace(/\\s+/g, ' ') : '' }
  addEventListener('pointerdown', () => parent.postMessage({ uxwoz: 'touch' }, '*'), true)
  // A part of the screen, as the page pins a comment to it: its words, its tag, its place among the elements with the
  // same tag and words, and where it is in the frame's view (the page scrolls inside the frame).
  const PARTS = '[data-action],[aria-label],button,a,label,h1,h2,h3,h4,li,td,th,p,input,select'
  const all = (sel) => [...document.querySelectorAll(sel)]
  const textOf = (el) => { const t = labelOf(el) || el.tagName.toLowerCase(); return t.length > 60 ? t.slice(0, 57) + '…' : t }
  const partAt = (t) => t instanceof Element ? t.closest(PARTS) || t : null
  const describe = (el) => {
    const text = textOf(el), tag = el.tagName.toLowerCase(), r = el.getBoundingClientRect()
    const nth = Math.max(0, all(tag).filter((x) => textOf(x) === text).indexOf(el))
    return { text, tag, nth, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }
  }
  // An anchor found again: the nth with the same tag and words (the first if there are fewer), else any part with the words.
  const find = (q, a) => {
    // A part's words were once run together ("Desk 1Desk 2"): an anchor from then still matches without its spaces.
    const bare = (t) => t.replace(/\\s/g, ''), is = (x) => textOf(x) === a.text || bare(textOf(x)) === bare(a.text)
    const same = /^[a-z][a-z0-9]*$/.test(a.tag) ? q(a.tag).filter(is) : []
    return same[a.nth] || same[0] || q(PARTS).find(is) || null
  }
  // A part scrolled out of the frame's view has no pin.
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth }
  // The page's comment mode: after { uxwoz: 'name-part' }, the part under the pointer has an outline and the next
  // click names it instead of using it; { uxwoz: 'name-part', off: true } stops it. Until then this does nothing.
  let naming = false, lit = null, litStyle = ''
  const light = (el) => {
    if (el === lit) return
    if (lit) lit.style.outline = litStyle
    lit = el
    if (el) { litStyle = el.style.outline; el.style.outline = '2px solid #f5c542' }
  }
  // While the screen streams, the page sends { uxwoz: 'stream', html }: its finished parts so far, grown into the
  // page in place (growInto), so what shows does not move. Parsed in a template, so no script in it runs. \`source\`:
  // the parts the page now shows were made from, first taken as it loads, before anyone opens or types into anything.
  const growInto = ${growInto}
  const pinBoxes = ${pinBoxes}, pinSide = ${pinSide}
  let source = null
  const sourceNow = () => { const m = document.querySelector('body > main'); if (m && !source) source = m.cloneNode(true) }
  if (!final) document.addEventListener('DOMContentLoaded', sourceNow)
  addEventListener('message', (e) => {
    const d = e.source === host && e.data
    if (!d) return
    if (d.uxwoz === 'stream' && !final && typeof d.html === 'string') {
      const main = document.querySelector('body > main'), t = document.createElement('template')
      t.innerHTML = d.html
      sourceNow()
      if (main && source) { growInto(main, source, t.content); source = t.content; glue() }
    }
    if (d.uxwoz === 'name-part') { naming = !d.off; if (!naming) light(null) }
    if (d.uxwoz === 'locate' && Array.isArray(d.anchors)) {
      // A part found but scrolled outside the view has no spot; its id is in away, so it is not taken for gone.
      // Each spot says the corner its pin sits on (pinSide): the first that covers no other part in view (not one
      // inside it or around it) and no pin before it, and stays inside the mock.
      const spots = [], away = [], taken = []
      let others = null
      for (const a of d.anchors.slice(0, 200)) {
        if (!a || typeof a.text !== 'string') continue
        const el = find(all, { id: a.id, text: a.text, tag: String(a.tag || ''), nth: Math.max(0, Number(a.nth) || 0) })
        if (el && inView(el)) {
          const p = describe(el)
          // The parts in view and their boxes, read once per locate (it is asked on every scroll).
          if (!others) others = all(PARTS).map((o) => { const r = o.getBoundingClientRect(); return { o, x: r.left, y: r.top, w: r.width, h: r.height } })
            .filter((b) => b.w > 0 && b.h > 0 && b.x + b.w > 0 && b.y + b.h > 0 && b.x < innerWidth && b.y < innerHeight)
          const near = others.filter((b) => b.o !== el && !b.o.contains(el) && !el.contains(b.o))
          const tries = pinBoxes(p), side = pinSide(tries, near.concat(taken), innerWidth, innerHeight)
          taken.push(tries.find((t) => t.side === side))
          spots.push({ id: a.id, x: p.x, y: p.y, w: p.w, h: p.h, side })
        }
        else if (el) away.push(a.id)
      }
      parent.postMessage({ uxwoz: 'located', n: d.n, spots, away }, '*')
    }
  })
  addEventListener('pointerover', (e) => { if (naming) light(partAt(e.target)) }, true)
  addEventListener('click', (e) => {
    if (!naming) return
    naming = false
    light(null)
    e.preventDefault(); e.stopImmediatePropagation()
    const t = partAt(e.target)
    if (t) parent.postMessage({ uxwoz: 'part', ...describe(t) }, '*')
  }, true)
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
    if (prompt) { e.preventDefault(); go(e, prompt, labelOf(el), describe(el)) }
  }, true)
  // A followed link would show another page in the frame. A link to a full web address asks the app to open it
  // (a real click only); one the screen's own script or a data-action took, or with no address, does nothing here.
  window.addEventListener('click', (e) => {
    const a = e.target instanceof Element && e.target.closest('a[href]')
    if (!a) return
    const taken = e.defaultPrevented
    e.preventDefault()
    if (taken || !final || a.hasAttribute('data-action') || !clicked(e)) return
    const url = (a.getAttribute('href') || '').trim()
    if (/^https?:\\/\\/\\S+$/i.test(url) && url.length <= 2000) tell({ uxwoz: 'open', url })
  })
  document.addEventListener('submit', (e) => {
    const p = e.target.getAttribute('data-action') || e.submitter?.getAttribute('data-action')
    const by = e.submitter || e.target.querySelector('button,[type=submit]') || e.target
    if (!p) return
    e.preventDefault()
    if (pressed(e.target)) go(e, p, labelOf(e.submitter) || labelOf(e.target.querySelector('button,[type=submit]')), describe(by))
  }, true)
  // A sandboxed submit would blank the frame; the model's handlers run first.
  window.addEventListener('submit', (e) => e.preventDefault())
  // The page scrolls inside the frame: the app learns, at load and as it scrolls or grows, whether content lies
  // beyond the top or bottom edge (at most once a frame).
  // With them, for a component's card in its box (\`natural\`), its natural widths: the narrowest it lays out in without
  // spilling (\`min\`) and as wide as it gets with nothing wrapped (\`max\`), and its height (\`h\`) at its width now, a bar
  // pinned to an edge taken into the flow.
  // Measured under a style taken out again at once, so the page never shows it, and with the room a scrollbar takes,
  // so the widest line does not wrap beside it. Not while it streams: it keeps its width, and is measured once done.
  const natural = ${natural}
  const page = () => document.scrollingElement || document.documentElement
  const widths = () => {
    const m = document.querySelector('body > main')
    if (!natural || !final || !m) return {}
    const s = document.createElement('style'), bar = Math.max(0, innerWidth - document.documentElement.clientWidth)
    const at = (w) => { s.textContent = 'body > main { width: ' + w + ' !important } body > main > * { position: static !important }'; return Math.ceil(m.getBoundingClientRect().width) + bar }
    document.head.append(s)
    const min = at('min-content'), max = at('max-content')
    // Its height at the width it has now, not stretched to the frame's.
    s.textContent = 'body > main { min-height: 0 !important } body > main > * { position: static !important }'
    const h = Math.ceil(m.getBoundingClientRect().height)
    s.remove()
    return { min, max, h }
  }
  let edges = '', queued = false
  const edgesNow = () => {
    queued = false
    const p = page(), above = p.scrollTop > 1, below = p.scrollTop + p.clientHeight < p.scrollHeight - 1, n = widths()
    const key = above + ',' + below + ',' + Math.round(p.scrollTop) + ',' + p.scrollHeight + ',' + n.min + ',' + n.max + ',' + n.h
    if (key !== edges) { edges = key; parent.postMessage({ uxwoz: 'scroll', above, below, ...n }, '*') }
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
  // A bar glued to the window (position: fixed) at its top or bottom: the page keeps room for it there, and one as wide
  // as the window keeps the mock's side space (glued). Not in a component's card.
  const glued = ${glued}
  const glue = () => {
    const m = document.querySelector('body > main'), d = document.documentElement
    if (!m || natural) return
    const els = [...m.querySelectorAll('*')].filter((el) => getComputedStyle(el).position === 'fixed')
    const parts = els.map((el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return { x: r.left, y: r.top, w: r.width, h: r.height, padL: parseFloat(s.paddingLeft) || 0, padR: parseFloat(s.paddingRight) || 0, seen: s.visibility !== 'hidden' && parseFloat(s.opacity) > 0 } })
    const g = glued(parts, d.clientWidth, d.clientHeight, els.length ? parseFloat(getComputedStyle(m).getPropertyValue('--pad-x')) || 0 : 0)
    els.forEach((el, i) => {
      const p = g.pads[i]
      if (p.left) el.style.paddingLeft = parts[i].padL + p.left + 'px'
      if (p.right) el.style.paddingRight = parts[i].padR + p.right + 'px'
    })
    const room = (n) => n ? 'calc(var(--pad-y) + ' + n + 'px)' : ''
    if (m.style.paddingTop !== room(g.top)) m.style.paddingTop = room(g.top)
    if (m.style.paddingBottom !== room(g.bottom)) m.style.paddingBottom = room(g.bottom)
  }
  addEventListener('load', () => {
    unspillNow()
    glue()
    new ResizeObserver(() => { unspillNow(); glue() }).observe(document.documentElement)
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
    if (e.pointerType !== 'mouse' || e.button !== 0 || naming || !(e.target instanceof Element) || up(e.target, FIRM) || onBar(e, e.target) || inSelection(e.target)) return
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

// Our layout rules, after the theme. Pico grows its text with the window; a fixed 16 px keeps
// screens in scale with the app around them. Pico paints its background on the page only, so a part with its own
// data-theme gets it painted too (Mockup keeps it paper). A wrapper that is a screen's own look (a themed main, div or
// section, or a main with a background) reaches the screen's sides, and its top or bottom when nothing shows above or
// below it. A card in a bulleted list gets no bullet; on a wide screen a field is no wider than a field needs. Every
// rule that uses :has() stands alone: a browser without it drops that rule only. The export uses them too.
const OWN_LOOK = 'body > main > :is(:is(main, div, section)[data-theme], main[style*="background"])'
const SHOWN = ':not(title, meta, script, style)'
export const SCREEN_CSS = `body > main { --pad-y: 20px; --pad-x: 24px; width: 100%; margin: 0; padding: var(--pad-y) var(--pad-x); box-sizing: border-box; }
@media (max-width: 600px) { body > main { --pad-y: 16px; --pad-x: 16px; } }
main [data-theme] { background-color: var(--pico-background-color); color: var(--pico-color); }
${OWN_LOOK} { margin-inline: calc(-1 * var(--pad-x)); padding-inline: var(--pad-x); }
${OWN_LOOK}:not(${SHOWN} ~ *) { margin-top: calc(-1 * var(--pad-y)); padding-top: var(--pad-y); }
${OWN_LOOK}:not(:has(~ ${SHOWN})) { margin-bottom: calc(-1 * var(--pad-y)); padding-bottom: var(--pad-y); }
main ul > li:has(> :is(article, details, fieldset)) { list-style: none; }
@media (min-width: 900px) { main :is(input:not([type="checkbox"], [type="radio"], [type="range"]), select, textarea, button[type="submit"]):not([role="group"] > *, [role="search"] > *) { max-width: 36rem; } }
:root { --pico-font-size: 100%; --pico-spacing: .75rem; --pico-typography-spacing-vertical: .75rem;
  --pico-block-spacing-vertical: .75rem; --pico-block-spacing-horizontal: 1rem;
  --pico-form-element-spacing-vertical: .5rem; --pico-form-element-spacing-horizontal: .75rem; }`
// In the frame the page scrolls inside the device's size and fills it at least, so a bar pinned to the bottom sits
// at the frame's bottom; vh units are the frame's own. A screen's own-look wrapper grows to fill the frame. A fieldset is
// as wide as its screen, not as its widest row (the browser's default), so a row in it wraps or scrolls inside it.
const FRAME_CSS = `html { overscroll-behavior: contain; }\nhtml, body { margin: 0; }\nbody > main { min-height: 100vh; }
body > main:has(> :is(:is(main, div, section)[data-theme], main[style*="background"])) { display: flex; flex-direction: column; }
${OWN_LOOK} { flex-grow: 1; }\nfieldset { min-inline-size: 0; }\n${SCREEN_CSS}`

/**
 * The iframe's srcdoc: theme CSS inlined, our script, the fragment in <main>. The frame has its device's size (the
 * caller sets it) and the page scrolls inside. `natural`: a component's card, told its natural widths (the scroll message).
 */
export function framePage(fragment: string, css: string, final: boolean, key = '', natural = false): string {
  const style = css.replace(/<\/style/gi, '<\\/style')
  return `<!doctype html><html data-theme="light"><head><meta charset="utf-8">`
    + `<meta name="viewport" content="width=device-width, initial-scale=1">`
    + `<style>${style}</style><style>${FRAME_CSS}\n${NAV_CSS}</style><script>${bootstrap(final, key, natural)}</script></head>`
    + `<body${final ? '' : ' style="cursor:progress"'}><main>${fragment}</main></body></html>`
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
 * or spread along its axis, a bar pinned to an edge, or a component pasted in.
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

/** The corner of its part a comment's pin sits on: top left, top right, bottom left, bottom right. */
export type PinSide = 'tl' | 'tr' | 'bl' | 'br'
/** A box in the frame's pixels. */
export interface PinRect { x: number; y: number; w: number; h: number }

/**
 * The four places of a pin (`size` px) by a part, in the order they are tried: outside the part, its sharp corner 2 px
 * over one of the part's corners. Copied into the frame as source, so it uses nothing from outside.
 */
export function pinBoxes(p: PinRect, size = 22): (PinRect & { side: PinSide })[] {
  const o = 2, left = p.x - size + o, right = p.x + p.w - o, top = p.y - size + o, bottom = p.y + p.h - o
  return [
    { side: 'tl', x: left, y: top, w: size, h: size }, { side: 'tr', x: right, y: top, w: size, h: size },
    { side: 'bl', x: left, y: bottom, w: size, h: size }, { side: 'br', x: right, y: bottom, w: size, h: size },
  ]
}

/**
 * The first of `tries` (pinBoxes) inside the mock (W × H) that covers none of `others` (the other parts, and the pins
 * placed before it); top left when all four are taken. A sliver (5 px) does not count, over a part or past the mock's
 * edge: a pin grazing the row above, or a part 16 px from the edge, keeps its top left. Copied into the frame as source.
 */
export function pinSide(tries: (PinRect & { side: PinSide })[], others: PinRect[], W: number, H: number): PinSide {
  const I = 5, hit = (a: PinRect, b: PinRect) => a.x + I < b.x + b.w && b.x < a.x + a.w - I && a.y + I < b.y + b.h && b.y < a.y + a.h - I
  const t = tries.find((t) => t.x >= -I && t.y >= -I && t.x + t.w <= W + I && t.y + t.h <= H + I && !others.some((o) => hit(t, o)))
  return t ? t.side : 'tl'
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

// Paste by ID and the current link: the two things code adds to a stored screen when it shows it.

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

/** Where a part became a component: its place in a screen's HTML and its ID. */
export interface Cut { start: number; end: number; id: string }

/** The screen with each cut part replaced by an empty paste of its component, as filing leaves it (`cuts` do not overlap). */
export function cutParts(html: string, cuts: Cut[]): string {
  let out = html
  for (const c of [...cuts].sort((a, b) => b.start - a.start)) out = `${out.slice(0, c.start)}<div data-component="${c.id}"></div>${out.slice(c.end)}`
  return out
}

/**
 * The parts a screen drew in place under a component ID (`data-component="ID"` with visible text inside), outermost
 * first, none inside another: each with its HTML, the attribute taken out (else it would paste itself).
 */
export function drawnParts(html: string): (Cut & { html: string })[] {
  const out: (Cut & { html: string })[] = []
  for (const m of html.matchAll(OPEN_TAG)) {
    const id = m[2]!.match(/(?:^|\s)data-component\s*=\s*["']?([\w-]+)/i)?.[1]?.toLowerCase(), start = m.index!
    if (!id || out.some((c) => start < c.end)) continue
    const end = elementEnd(html, start)
    const part = end < 0 ? '' : html.slice(start, end).replace(/\s+data-component\s*=\s*(["']?)[\w-]+\1/i, '')
    if (hasVisibleText(part)) out.push({ start, end, id, html: part })
  }
  return out
}

/** A first Home as stored once its drawn shared parts became components (adoptDrawn): an empty paste in each place. */
export const asAdopted = (html: string) => cutParts(html, drawnParts(html))

/** Each element with `data-component="ID"` becomes that component's HTML, three levels deep; an unknown ID stays as it is. */
export function pasteComponents(html: string, components: Record<string, string>, depth = 3): string {
  let out = '', at = 0
  for (const m of html.matchAll(OPEN_TAG)) {
    const id = m.index! >= at && m[2]!.match(/(?:^|\s)data-component\s*=\s*["']?([\w-]+)/i)?.[1]?.toLowerCase()
    if (!id || components[id] == null) continue
    const end = elementEnd(html, m.index!)
    out += html.slice(at, m.index) + (depth > 1 ? pasteComponents(components[id], components, depth - 1) : components[id])
    at = end < 0 ? m.index! + m[0].length : end
  }
  return out + html.slice(at)
}

/** Every control whose data-action opens the screen it sits on (`@name`) gets aria-current="page". */
export function markCurrent(html: string, name: string | undefined): string {
  if (!name || !/^[\w-]+$/.test(name)) return html
  const re = new RegExp(`(<[a-z][\\w-]*\\b[^>]*?\\sdata-action\\s*=\\s*(["'])\\s*@${name}\\s*(?::(?:(?!\\2)[\\s\\S])*)?\\2)`, 'gi')
  return html.replace(re, '$1 aria-current="page"')
}
