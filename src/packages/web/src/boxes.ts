// The box right of Home: Rules, a page of the ruled pad with its buttons under it while current (cards.ts draws them
// and the cards it flips to). Rules are edited in place, and added there empty. Under its page, while mocks are old,
// a line says how many and Redraw old mocks (cards.ts runs it). A page or a
// card that scrolls shows its scroll corners (`watchEdges`).

import type { Boxes } from '@uxwoz/core'
import { LIMITS } from '@uxwoz/core/keys'
import { byKeys, isQuiet, keepPlace, put, putBack } from './focus.ts'
import { BOX_TITLE, REDRAW_BUTTON, edgesOf, oldLine } from './flip.ts'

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
  if (text === '✕') b.setAttribute('aria-label', title)
  b.addEventListener('click', run)
  return b
}

/** The boxes shown are the tour's: nothing in them can be typed into. */
let readOnly = false

/** An entry new since the user looked: marked (` fresh`); nothing is new in the tour. */
const fresh = (x: { seen?: boolean }) => (readOnly || x.seen ? '' : ' fresh')

/** Buttons that change a box (✕): none in the tour. */
const changes = <T,>(kids: T[]): T[] => (readOnly ? [] : kids)

/** A change to the box; `refused` runs when it was not made, before the box is drawn again. */
type Op = (o: BoxOp, refused?: () => void) => unknown

/** The words of rules that were not taken (too long, no connection), by project (its ID, so one drawn again starts
 *  clean) and rule (`+1`, `+2`… for new ones): they stay in their fields until saved or put back. `was`: the stored
 *  sentence they would replace. `back`: the cursor goes back in when the box is next drawn. */
export class Kept {
  private words = new Map<string, { text: string; was: string; back: boolean }>()
  put(project: string, id: string, text: string, was: string) { this.words.set(`${project}|${id}`, { text, was, back: true }) }
  get(project: string, id: string) { return this.words.get(`${project}|${id}`) }
  drop(project: string, id: string) { this.words.delete(`${project}|${id}`) }
  /** A project's rules as they are stored now: words whose rule went or reads otherwise (✕, Undo, another tab) go. The
   *  new rules' places are what is left without a rule. */
  news(project: string, rules: { id: string; text: string }[]): string[] {
    const ids = [...this.words.keys()].filter((k) => k.startsWith(`${project}|`)).map((k) => k.slice(project.length + 1))
    for (const id of ids) if (!id.startsWith('+') && rules.find((r) => r.id === id)?.text !== this.get(project, id)!.was) this.drop(project, id)
    return ids.filter((id) => id.startsWith('+'))
  }
}
const kept = new Kept()
let project = ''
let added = 0

/** Text the user types in place (`.field`): Enter or leaving the field saves it, Esc puts it back. Plain text in the
 *  tour. It takes typing only once a press on the current box opens it (`openField`), or at once when `open`; leaving
 *  it closes it again, so a press that only makes a box current never starts an edit. From the keyboard, Tab to it in
 *  the current box opens it, and Enter opens one reached while its box was not current. Words that were refused (`kept`,
 *  by the rule's `id`) stay in it: Enter sends them again, leaving them as they are does not, and emptied the field
 *  shows what is stored again (a phone has no Esc). */
function editable<E extends HTMLElement>(e: E, id: string, save: (text: string, refused: () => void) => void, open = false): E {
  if (readOnly) return e
  e.classList.add('field')
  e.tabIndex = 0
  e.setAttribute('role', 'textbox')
  e.setAttribute('aria-label', id.startsWith('+') ? 'New rule' : `Rule ${id}`)
  if (open) e.contentEditable = 'plaintext-only'
  e.spellcheck = false
  const was = () => e.dataset.was ?? ''
  e.dataset.was = e.textContent ?? ''
  const of = project, held = kept.get(of, id)
  if (held) { e.textContent = held.text; e.classList.add('kept') }
  let entered = false
  const fromKeys = () => {
    if (e.isContentEditable || e.dataset.sent || !e.closest('.box.current')) return false
    e.contentEditable = 'plaintext-only'
    getSelection()?.selectAllChildren(e)
    getSelection()?.collapseToEnd()
    return true
  }
  e.addEventListener('focus', () => { if (!isQuiet() && e.matches(':focus-visible')) fromKeys() })
  // Done with the field: the keyboard stays on the rule, or goes to Add rule when an empty one went.
  const leave = () => { e.blur(); if (byKeys()) { if (e.isConnected) put(e); else putBack() } }
  e.addEventListener('keydown', (k) => {
    if (!e.isContentEditable) { if (k.key === 'Enter' && fromKeys()) k.preventDefault(); return }
    if (k.key === 'Enter') { k.preventDefault(); entered = true; leave() }
    // Select all selects the field's text, not the page's: typing then replaces it (some browsers did nothing).
    if ((k.metaKey || k.ctrlKey) && !k.altKey && k.key.toLowerCase() === 'a') { k.preventDefault(); getSelection()?.selectAllChildren(e) }
    if (k.key === 'Escape') { e.textContent = was(); leave(); k.stopPropagation() }
  })
  e.addEventListener('blur', () => {
    if (!e.isContentEditable) return // nothing was typed: its words may be on their way already
    e.removeAttribute('contenteditable')
    const t = (e.textContent ?? '').replace(/\s+/g, ' ').trim()
    const again = entered
    entered = false
    const held = kept.get(of, id)
    if (!again && t === held?.text) return
    kept.drop(of, id)
    e.classList.remove('kept')
    if (held && !t) return void (e.textContent = was())
    if (t === was().trim()) return
    e.dataset.sent = 'yes' // on its way: it does not open again until the box is drawn with it, or it is refused
    save(t, () => { delete e.dataset.sent; if (t) kept.put(of, id, t, was()) })
  })
  return e
}

/** A press on a field of the current box: the field takes typing, and the press puts the cursor in it. */
export function openField(target: Element) {
  const f = target.closest<HTMLElement>('.field')
  if (!f || f.isContentEditable || f.dataset.sent) return
  // Focused already by the press that made its box current: let go, so this press focuses it again and a phone
  // shows its keyboard.
  if (f === document.activeElement) f.blur()
  f.contentEditable = 'plaintext-only'
}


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

/** The box: its section, with a place for its buttons (`.acts`). */
export function createSide() {
  const body = el('div', 'box-body')
  const s = el('section', 'box box-rules', el('h3'), el('p', 'box-hint', 'One sentence each that several mocks follow. Tap one to change it.'),
    body, el('p', 'box-hint box-old'), el('div', 'acts box-acts'))
  s.dataset.box = 'rules'
  watchEdges(body)
  return { el: el('div', 'boxes', s), sections: { rules: s } }
}

/** A rule not saved yet, `id` its place in `kept`; left empty, it goes. */
function newRow(box: HTMLElement, op: Op, id: string, open = false) {
  const text = editable(el('span', 'rule-text'), id, (t, refused) => op({ op: 'add', box: 'rules', text: t }, refused), open)
  text.dataset.placeholder = 'A new rule, one sentence'
  const row = el('div', 'rule', el('b', '', 'new:'), ' ', text)
  text.addEventListener('blur', () => {
    if (text.textContent?.trim()) return
    row.remove()
    box.querySelector<HTMLElement>('.box-hint:not(.box-old)')!.hidden = box.querySelector('.box-body')!.children.length > 0
  })
  return { row, text }
}

/** Add rule: an empty rule in place with the cursor in it. */
export function addEmpty(box: HTMLElement, op: Op) {
  const body = box.querySelector<HTMLElement>('.box-body')!
  const { row, text } = newRow(box, op, `+${++added}`, true)
  body.append(row)
  box.querySelector<HTMLElement>('.box-hint:not(.box-old)')!.hidden = true
  body.scrollTop = body.scrollHeight
  text.focus()
}

/** True while the user types in a field inside `box`. */
const typing = (box: HTMLElement) => document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable && box.contains(document.activeElement)

/** How many rules the box has, against its limit. */
export const countLabel = (n: number) => `${n} of ${LIMITS.rules}`

/** Mark the box while current: a gold border. A field opened in it once it is no longer current, and not typed in, closes. */
export const markBox = (side: ReturnType<typeof createSide>, current: Box | null) => {
  const s = side.sections.rules
  s.classList.toggle('current', !!current)
  if (!current) for (const f of s.querySelectorAll('.field[contenteditable]')) if (f !== document.activeElement) f.removeAttribute('contenteditable')
}

/** Draw the box's header and the rules, and under Rules the old mocks' line (`old` of them; its button waits while
 *  `busy`). A box the user is typing in is left alone. Words that were refused are drawn in their fields, the cursor
 *  back in them unless the person went on to something else. */
export function renderSide(side: ReturnType<typeof createSide>, v: { project: string; boxes: Pick<Boxes, 'rules'>; current: Box | null; tour?: boolean; old?: number; busy?: boolean; redraw?: () => void }, op: Op) {
  readOnly = !!v.tour
  project = v.project
  markBox(side, v.current)
  const s = side.sections.rules, count = v.boxes.rules.length
  // Rebuilt only when it says something new.
  const h3 = s.querySelector('h3')!, said = countLabel(count)
  if (h3.dataset.said !== said) h3.replaceChildren(BOX_TITLE, el('small', '', ` ${said}`))
  h3.dataset.said = said
  const old = side.sections.rules.querySelector<HTMLElement>('.box-old')!, n = readOnly ? 0 : v.old ?? 0
  old.hidden = !n
  if (old.dataset.said !== oldLine(n)) old.replaceChildren(oldLine(n), ' ', button(REDRAW_BUTTON, 'Draws Home again if it is old, then up to five old mocks', () => v.redraw?.()))
  old.dataset.said = oldLine(n)
  old.querySelector('button')!.disabled = !!v.busy
  const rules = side.sections.rules.querySelector<HTMLElement>('.box-body')!
  if (typing(rules)) return
  const news = kept.news(project, v.boxes.rules)
  s.querySelector<HTMLElement>('.box-hint:not(.box-old)')!.hidden = count + news.length > 0
  keepPlace(() => rules, () => rules.replaceChildren(...v.boxes.rules.map((r) => el('div', `rule${fresh(r)}`, el('b', '', `${r.id}:`), ' ',
    editable(el('span', 'rule-text', r.text), r.id, (t, refused) => op(t ? { op: 'set', box: 'rules', id: r.id, text: t } : { op: 'delete', box: 'rules', id: r.id }, refused)),
    ...changes([button('✕', `Delete rule ${r.id}`, () => op({ op: 'delete', box: 'rules', id: r.id }))]))),
  ...news.map((id) => newRow(s, op, id).row)))
  // The cursor goes back into the words just refused, when nothing else has it.
  const ids = [...v.boxes.rules.map((r) => r.id), ...news], at = ids.findIndex((id) => kept.get(project, id)?.back)
  if (at < 0) return
  for (const id of ids) { const k = kept.get(project, id); if (k) k.back = false }
  const field = rules.children[at]!.querySelector<HTMLElement>('.field')!
  if (!v.current || (document.activeElement && document.activeElement !== document.body && document.activeElement !== field)) return
  field.contentEditable = 'plaintext-only'
  field.focus()
  getSelection()?.selectAllChildren(field)
  getSelection()?.collapseToEnd()
}
