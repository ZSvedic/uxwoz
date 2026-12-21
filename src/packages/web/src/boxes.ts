// The box right of Home: Rules, a page of the ruled pad with its buttons under it while current (cards.ts draws them
// and the cards it flips to). Rules are edited in place, and added there empty. Under its page, while mocks are old,
// a line says how many and Redraw old mocks (cards.ts runs it). Export writes markdown. A page or a
// card that scrolls shows its scroll corners (`watchEdges`).

import type { Boxes } from '@uxwoz/core'
import { LIMITS } from '@uxwoz/core/keys'
import { BOXES as BAR } from './bar.ts'
import { REDRAW_BUTTON, boxTitle, edgesOf, oldLine } from './flip.ts'

/** A box: Rules is the only one. */
export type Box = 'rules'
export type BoxOp = { op: 'add' | 'set' | 'delete'; box: 'rules'; id?: string; text?: string } | { op: 'undo-box'; box: Box }

/** An element with its class and its children (text or elements). */
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: (Node | string)[]) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  e.append(...kids)
  return e
}

export function button(text: string, title: string, run: () => void, cls = 'box-btn') {
  const b = el('button', cls, text)
  b.title = title
  b.addEventListener('click', run)
  return b
}

/** The boxes shown are the tour's: nothing in them can be typed into. */
let readOnly = false

/** An entry new since the user looked: marked (` fresh`); nothing is new in the tour. */
const fresh = (x: { seen?: boolean }) => (readOnly || x.seen ? '' : ' fresh')

/** Buttons that change a box (✕): none in the tour. */
const changes = <T,>(kids: T[]): T[] => (readOnly ? [] : kids)

/** Text the user types in place (`.field`): Enter or leaving the field saves it, Esc puts it back. Plain text in the
 *  tour. It takes typing only once a press on the current box opens it (`openField`), or at once when `open`; leaving
 *  it closes it again, so a press that only makes a box current never starts an edit. From the keyboard, Tab to it in
 *  the current box opens it, and Enter opens one reached while its box was not current. */
function editable<E extends HTMLElement>(e: E, save: (text: string) => void, open = false): E {
  if (readOnly) return e
  e.classList.add('field')
  e.tabIndex = 0
  if (open) e.contentEditable = 'plaintext-only'
  e.spellcheck = false
  const was = () => e.dataset.was ?? ''
  e.dataset.was = e.textContent ?? ''
  const fromKeys = () => {
    if (e.isContentEditable || !e.closest('.box.current')) return false
    e.contentEditable = 'plaintext-only'
    getSelection()?.selectAllChildren(e)
    getSelection()?.collapseToEnd()
    return true
  }
  e.addEventListener('focus', () => { if (e.matches(':focus-visible')) fromKeys() })
  e.addEventListener('keydown', (k) => {
    if (!e.isContentEditable) { if (k.key === 'Enter' && fromKeys()) k.preventDefault(); return }
    if (k.key === 'Enter') { k.preventDefault(); e.blur() }
    // Select all selects the field's text, not the page's: typing then replaces it (some browsers did nothing).
    if ((k.metaKey || k.ctrlKey) && !k.altKey && k.key.toLowerCase() === 'a') { k.preventDefault(); getSelection()?.selectAllChildren(e) }
    if (k.key === 'Escape') { e.textContent = was(); e.blur(); k.stopPropagation() }
  })
  e.addEventListener('blur', () => {
    e.removeAttribute('contenteditable')
    const t = (e.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (t !== was().trim()) save(t)
  })
  return e
}

/** A press on a field of the current box: the field takes typing, and the press puts the cursor in it. */
export function openField(target: Element) {
  const f = target.closest<HTMLElement>('.field')
  if (!f || f.isContentEditable) return
  // Focused already by the press that made its box current: let go, so this press focuses it again and a phone
  // shows its keyboard.
  if (f === document.activeElement) f.blur()
  f.contentEditable = 'plaintext-only'
}

const HINTS: Record<Box, string> = {
  rules: 'One sentence each that several mocks follow. Tap one to change it.',
}
/** The boxes left to right, in the bar's and the dropdown's order. */
export const BOX_ORDER: Box[] = BAR.map(([b]) => b)

/** Scroll corners, as a mock's: `el` gets `above` and `below` while it has more beyond that edge, checked as it
 *  scrolls, changes size or gets new content (at most once a frame). Returns what stops it. */
export function watchEdges(el: HTMLElement): () => void {
  let queued = false
  const now = () => { queued = false; const e = edgesOf(el); el.classList.toggle('above', e.above); el.classList.toggle('below', e.below) }
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(now) } }
  const sizes = new ResizeObserver(soon)
  const watch = () => { sizes.disconnect(); for (const x of [el, ...el.children]) sizes.observe(x); soon() }
  const content = new MutationObserver(watch)
  content.observe(el, { childList: true, subtree: true, characterData: true })
  el.addEventListener('scroll', soon, { passive: true })
  watch()
  return () => { sizes.disconnect(); content.disconnect(); el.removeEventListener('scroll', soon) }
}

/** The boxes: their sections, each with a place for its buttons (`.acts`). */
export function createSide() {
  const root = el('div', 'boxes')
  const sections = {} as Record<Box, HTMLElement>
  for (const name of BOX_ORDER) {
    const body = el('div', 'box-body')
    const s = el('section', `box box-${name}`, el('h3'), el('p', 'box-hint', HINTS[name]), body, el('p', 'box-hint box-old'), el('div', 'acts box-acts'))
    s.dataset.box = name
    watchEdges(body)
    sections[name] = s
    root.append(s)
  }
  return { el: root, sections }
}

/** Add rule: an empty rule in place with the cursor in it; left empty, it goes. */
export function addEmpty(box: HTMLElement, op: (o: BoxOp) => void) {
  const body = box.querySelector<HTMLElement>('.box-body')!
  const text = editable(el('span', 'rule-text'), (t) => op({ op: 'add', box: 'rules', text: t }), true)
  text.dataset.placeholder = 'A new rule, one sentence'
  const row = el('div', 'rule', el('b', '', 'new:'), ' ', text)
  const hint = box.querySelector<HTMLElement>('.box-hint:not(.box-old)')!
  text.addEventListener('blur', () => { if (!text.textContent?.trim()) { row.remove(); hint.hidden = body.children.length > 0 } })
  body.append(row)
  hint.hidden = true
  body.scrollTop = body.scrollHeight
  text.focus()
}

/** True while the user types in a field inside `box`. */
const typing = (box: HTMLElement) => document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable && box.contains(document.activeElement)

/** How many entries a box has, against its limit. */
export const countLabel = (n: number, name: Box) => `${n} of ${LIMITS[name]}`

/** Mark the current box: a gold border. A field opened in a box no longer current, and not typed in, closes. */
export const markBox = (side: ReturnType<typeof createSide>, current: Box | null) => {
  for (const [name, s] of Object.entries(side.sections)) {
    s.classList.toggle('current', name === current)
    if (name !== current) for (const f of s.querySelectorAll('.field[contenteditable]')) if (f !== document.activeElement) f.removeAttribute('contenteditable')
  }
}

/** Draw the boxes' headers and the rules, and under Rules the old mocks' line (`old` of them; its button waits while
 *  `busy`). A box the user is typing in is left alone. */
export function renderSide(side: ReturnType<typeof createSide>, v: { boxes: Pick<Boxes, 'rules'>; current: Box | null; tour?: boolean; old?: number; busy?: boolean; redraw?: () => void }, op: (o: BoxOp) => void) {
  readOnly = !!v.tour
  markBox(side, v.current)
  for (const name of BOX_ORDER) {
    const s = side.sections[name]
    const n = v.boxes[name].length
    // Rebuilt only when it says something new.
    const h3 = s.querySelector('h3')!, said = countLabel(n, name)
    if (h3.dataset.said !== said) h3.replaceChildren(boxTitle(name), el('small', '', ` ${said}`))
    h3.dataset.said = said
    if (!typing(s)) s.querySelector<HTMLElement>('.box-hint:not(.box-old)')!.hidden = n > 0
  }
  const old = side.sections.rules.querySelector<HTMLElement>('.box-old')!, n = readOnly ? 0 : v.old ?? 0
  old.hidden = !n
  if (old.dataset.said !== oldLine(n)) old.replaceChildren(oldLine(n), ' ', button(REDRAW_BUTTON, 'Draws Home again if it is old, then up to five old mocks', () => v.redraw?.()))
  old.dataset.said = oldLine(n)
  old.querySelector('button')!.disabled = !!v.busy
  const rules = side.sections.rules.querySelector<HTMLElement>('.box-body')!
  if (!typing(rules)) rules.replaceChildren(...v.boxes.rules.map((r) => el('div', `rule${fresh(r)}`, el('b', '', `${r.id}:`), ' ',
    editable(el('span', 'rule-text', r.text), (t) => op(t ? { op: 'set', box: 'rules', id: r.id, text: t } : { op: 'delete', box: 'rules', id: r.id })),
    ...changes([button('✕', `Delete rule ${r.id}`, () => op({ op: 'delete', box: 'rules', id: r.id }))]))))
}

/** Rules as markdown, for Export. */
export function boxesMarkdown(app: string, b: Pick<Boxes, 'rules'>): string {
  return [`# Rules of ${app}`, '', ...b.rules.map((r) => `- **${r.id}**: ${r.text}`), ''].join('\n')
}
