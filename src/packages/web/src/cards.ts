// The cards a mock or a box flips to (spec/behavior.md, The buttons under a mock, and Boxes): Edit, History, Info and
// 🎲's Describe it differently, laid over the mock's screen or the box in place, the same size. The buttons under the
// current box. The boxes' changes (`boxOp`) and what is new in a box.
// What the cards say is worked out in flip.ts (no DOM).

import { screenKey, sentenceOf } from '@uxwoz/core/keys'
import { isOld, plannedScreens } from '@uxwoz/core/tree'
import type { CacheEntry } from '@uxwoz/core'
import { modelLabel } from '@uxwoz/core/models'
import { count } from './analytics.ts'
import { addEmpty, button, el, markBox, watchEdges, type Box, type BoxOp } from './boxes.ts'
import { canvas, side } from './app.ts'
import { hint, post, say, showError } from './net.ts'
import { whyNot } from './plain.ts'
import { refused } from './account-ui.ts'
import { applyMap, setCurrent } from './nav.ts'
import { all, another, deleteQuestion, draw, hooks, labelOf, removeScreen, revise, undo, views } from './screens.ts'
import { isShared, loadShared, screenFeedback, shareToken } from './sharing.ts'
import { commentsList, commentsSig, showRing } from './comments.ts'
import { talkButton } from './voice.ts'
import { checkBack } from './back.ts'
import { closedSoon, keepPlace, put } from './focus.ts'
import { drawing, enterSubmits, state } from './state.ts'
import {
  anotherAsks, arrived, boxButtons, boxFields, boxRows, BOX_TITLE, boxUndoLive, draftsOf, mockFields, pressedOf, redoAt, redrawNext, titleOf, undoLive, versionRows,
  type Draft, type Fields, type Row, type Tool,
} from './flip.ts'

// ---- The boxes' changes

/** A change to the boxes, or its Undo; the server answers with the whole project. True when it was done, else
 *  `refusedOp` keeps the words typed (boxes.ts) before the box is drawn again. */
export async function boxOp(o: BoxOp | { op: 'seen'; box: Box; ids: string[] }, refusedOp?: () => void): Promise<boolean> {
  const app = state.app
  if (!app) return false
  // The tour is read-only: nothing is sent that would change it.
  if (state.tour) { if (o.op !== 'seen') hint('Off in the tour.'); return false }
  // A change starts: an earlier red pill goes.
  if (o.op !== 'seen') showError(null)
  const res = await post('/api/box', { app, ...o }).catch(() => null)
  const body = await res?.json().catch(() => null)
  if (body?.entries && app === state.app) applyMap(body)
  if (res?.ok && !body?.error) {
    if (o.op === 'undo-box') count('undo', { on: 'rules' })
    else if (o.op !== 'seen') count('change-rule', { how: o.op === 'set' ? 'change' : o.op })
    return true
  }
  refusedOp?.()
  if (res && refused(res.status, body)) { draw(); return false }
  // A 400 is the server's own sentence about the rule.
  showError(res?.status === 400 && body?.error ? body.error : `Could not change Rules: ${whyNot(res, body)}`)
  draw()
  return false
}

/** What is new in a box since the user last looked: its entries by ID. */
export const unseen = (box: Box): string[] => (state.boxes?.[box] ?? []).filter((x) => !x.seen).map((x) => x.id)

/** The bar or the dropdown: glide to a box, which becomes current; after a moment its new entries are no longer marked. */
export function lookAt(box: Box) {
  if (side.el.hidden) return
  focusBox(box)
  canvas.showBox(side.sections[box])
  seenSoon(box)
}

/** The boxes whose new entries wait their 3 seconds. */
const seeing = new Set<Box>()
/** A box looked at, or getting new entries while it is current: 3 s later what was new then counts as seen, while that
 *  project is still open. Only the entries new at the start count: one added meanwhile stays marked until the map
 *  that brings it (applyMap) starts its own 3 s. The tour changes nothing. */
export function seenSoon(box: Box) {
  const ids = unseen(box), app = state.app
  if (!ids.length || state.tour || seeing.has(box)) return
  seeing.add(box)
  setTimeout(() => {
    seeing.delete(box)
    if (state.app === app && !state.tour) boxOp({ op: 'seen', box, ids })
  }, 3000)
}

/** True while Redraw old mocks runs. */
let redrawing = false
/** Redraw old mocks: Home first when it is old, then up to five old mocks, nearest Home first, one at a time, each an
 *  Edit with REDRAW. A failure, or another project opened, stops it; what is still old stays counted under Rules.
 *  `pressed`: by the person, not sent again after a sign-up. */
export async function redrawOld(pressed = true) {
  if (state.tour) return hint('Off in the tour.')
  if (state.busy || redrawing) return hint()
  const app = state.app
  if (!app) return
  redrawing = true
  if (pressed) count('redraw-old')
  try {
    for (const round of [0, 1]) {
      const keys = redrawNext(all(), state.boxes?.rev ?? 0, round > 0)
      // Refused by the meter: after a sign-up the whole run starts again, not this one mock.
      for (const key of keys) if (state.app !== app || !(await revise(key, null, undefined, true, () => redrawOld(false)))) return
      // Home went alone: the mocks follow, drawn from its new version.
      if (round || !keys.length || keys[0] !== screenKey(app, null)) return
    }
  } finally {
    redrawing = false
  }
}

// ---- What is current

/** Make a box current, its buttons its own. The boxes' content is not redrawn, so the press still lands. */
export function focusBox(box: Box) {
  if (state.box === box && !drawing()) return
  if (state.making) state.making.left = true
  state.box = box
  markBox(side, box)
  canvas.render(views(), !!state.busy)
  renderCards()
}

type Target = { kind: 'mock'; key: string } | { kind: 'box'; box: Box }

/** What the buttons are under now: a box, or the current mock. */
function current(): Target | null {
  if (state.box) return { kind: 'box', box: state.box }
  const key = drawing()?.key ?? state.current
  return key ? { kind: 'mock', key } : null
}
const idOf = (t: Target | null) => (!t ? '' : t.kind === 'box' ? `box:${t.box}` : t.key)

/** Which target the card is flipped on: another one current flips it back. */
let flippedOn = ''

/** Flip what is current to a card, or back (null). */
function flip(tool: Tool | null) {
  state.flip = tool
  flippedOn = tool ? idOf(current()) : ''
  if (tool === 'info' && current()?.kind === 'mock') loadShared() // its comments, fresh
  canvas.render(views(), !!state.busy) // the pressed button under the mock
  renderCards()
}
export const closeCard = () => flip(null)

/** The card to open again once the account card that came over it closes. */
let waiting: (() => void) | null = null
/** The account card closed: what it refused opens again. */
export function accountClosed() {
  const w = waiting
  waiting = null
  w?.()
}

/** A draw from a card failed: the card opens again with its words, after the account card if that opened, unless the
 *  person went on to another mock or opened a card, a menu or a panel meanwhile; the words then wait in it. */
function reopen(t: Target, tool: Tool) {
  if (document.querySelector('.account-card:not([hidden])')) { waiting = () => reopen(t, tool); return }
  const open = document.querySelector('.side-menu:not([hidden]), .menu:not([hidden]), .generate.open')
  if (!open && !state.flip && idOf(current()) === idOf(t)) flip(tool)
}

/** A mock made current and flipped to a card at once (a pin, a comment in Feedback). */
export function flipTo(key: string, tool: Tool) {
  if (state.current !== key || state.box) setCurrent(key)
  flip(tool)
}

/** A button under the current mock (canvas.ts): Edit, History and Info flip it (the same again flips back), 🎲 draws
 *  another design or, after two, flips to Describe it differently. All grey in the tour; only Info while a design is drawn. */
export function onTool(key: string, tool: string) {
  if (state.tour) return hint('Off in the tour.')
  const e = state.entries.get(key), making = state.making?.key === key
  if (making ? tool !== 'info' : !e?.versions.length) return
  if (!making && (state.current !== key || state.box)) setCurrent(key)
  // A new mock is not stored yet, so it is no step: only a current box gives way to it.
  if (making && state.box) { state.box = null; draw() }
  const want: Tool = tool === 'another' ? 'describe' : tool as Tool
  if (state.flip === want) return closeCard()
  if (tool !== 'info' && (state.busy || state.revising?.key === key)) return hint()
  if (tool !== 'another') return flip(want)
  // After two designs from the same words 🎲 asks for new words (screens.ts calls the hook); else one more design.
  hooks.describe = (k) => flipTo(k, 'describe')
  if (anotherAsks(e!)) return flip('describe')
  if (state.flip) closeCard()
  another(key)
}

/** A button under the current box. */
function onBoxTool(box: Box, tool: string) {
  if (state.tour) return hint('Off in the tour.')
  if (tool === 'add') { closeCard(); return addEmpty(side.sections[box], boxOp) }
  const want = tool as Tool
  if (state.flip === want) return closeCard()
  flip(want)
}

// ---- The cards

/** The card on show: where it lies, what it shows (`sig`: drawn again only when that changed), its element, and what
 *  stops its scroll corners. */
let shown: { host: HTMLElement; sig: string; el: HTMLElement; stop: () => void } | null = null
/** What was typed in an Edit or Describe field, by target, kept while the card flips back and forth, and through a
 *  reload of this tab, until its draw is done. */
const DRAFTS = 'uxwoz:drafts'
const drafts = draftsOf((() => { try { return sessionStorage.getItem(DRAFTS) } catch { return null } })())
function setDraft(id: string, d: Draft | null) {
  if (d?.text) drafts.set(id, d)
  else drafts.delete(id)
  try { sessionStorage.setItem(DRAFTS, JSON.stringify([...drafts])) } catch { /* private mode */ }
}
/** The drafts with words from Hold to talk in them, for the counts. */
const spoken = new Set<string>()

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Lay the card for what is current, take away one that no longer fits, and put the buttons under the current box.
 *  Called on every draw. */
export function renderCards() {
  const t = current()
  if (state.flip && (idOf(t) !== flippedOn || !t || (t.kind !== 'box' && !entryOf(t)))) {
    state.flip = null
    flippedOn = ''
    canvas.render(views(), !!state.busy) // no button stays dark for the card that went
  }
  renderBoxButtons()
  canvas.cardLaid(layCard(t))
  checkBack()
}

/** Lay the card, or take it away; true when it is one just opened. */
function layCard(t: Target | null): boolean {
  const host = !state.flip || !t ? null : t.kind === 'mock' ? canvas.face(t.key)?.screen ?? null : side.sections[t.box]
  if (!host || !t || !state.flip) return drop()
  const sig = `${idOf(t)}|${state.flip}|${signature(t, state.flip)}`
  if (shown && shown.host === host && shown.sig === sig) return update(t)
  const typing = shown?.host === host && shown.el.contains(document.activeElement) && document.activeElement?.matches('textarea')
  if (typing && shown!.sig.startsWith(`${idOf(t)}|${state.flip}|`)) return update(t) // a field being typed in stays as it is
  const scroll = shown?.host === host ? shown.el.scrollTop : 0
  const fresh = !shown || shown.host !== host || !shown.sig.startsWith(`${idOf(t)}|${state.flip}|`)
  const tool = state.flip, card = el('div', 'flip')
  card.setAttribute('role', 'group')
  card.setAttribute('aria-label', titleOf(tool, nameOf(t)))
  if (fresh && !reduced()) card.classList.add('turn')
  keepPlace(() => host.querySelector(':scope > .flip'), () => { drop(); card.append(...build(t, tool)); host.append(card) })
  // The same card drawn again (Resolve, Reopen) keeps its scroll; a detached element cannot hold one.
  if (!fresh) card.scrollTop = scroll
  host.closest('.card, .box')?.classList.add('flipped')
  // Its scroll corners, as a mock's: the card says which edges have more (canvas.css).
  shown = { host, sig, el: card, stop: watchEdges(card) }
  update(t)
  if (state.flip === 'info') showRing(card)
  if (fresh) put(card.querySelector('textarea') ?? card.querySelector('.close'))
  return fresh
}

function drop() {
  if (!shown) return false
  shown.host.closest('.card, .box')?.classList.remove('flipped')
  shown.stop()
  shown.el.remove()
  shown = null
  closedSoon()
  return false
}

/** The buttons that wait: Make the change and Draw again while a design is drawn. */
function update(t: Target) {
  const wait = t.kind === 'mock' && !!state.busy
  for (const b of shown?.el.querySelectorAll<HTMLButtonElement>('button.primary') ?? []) b.disabled = wait
  return false
}

/** A mock as its card reads it. One being drawn for the first time has no versions yet, only what its link says. */
function entryOf(t: Target): CacheEntry | undefined {
  if (t.kind === 'box') return
  const e = state.entries.get(t.key)
  if (e?.versions.length) return e
  if (state.making?.key !== t.key) return
  if (t.key === screenKey(state.app!, null)) return { key: t.key, app: state.app!, action: null, parent: null, versions: [] }
  return plannedScreens(all()).find((p) => p.key === t.key)
}

/** What a card shows, as a string: Edit and Describe hold a field, so only their target counts. */
function signature(t: Target, tool: Tool): string {
  if (tool === 'edit' || tool === 'describe') return ''
  if (tool === 'history') return t.kind === 'box' ? JSON.stringify([boxRowsOf(t.box).map((r) => [r.label, r.at]), boxUndoLive(pastOf(t.box))]) : JSON.stringify(rowsOf(t).map((r) => [r.label, r.at, r.showing]))
  return JSON.stringify(fieldsOf(t)) + (t.kind === 'mock' ? commentsSig(t.key) : '')
}

const rowsOf = (t: Target): Row[] => versionRows(entryOf(t)!, Date.now())
const pastOf = (box: Box) => state.past[box] ?? []
const boxRowsOf = (box: Box) => boxRows(box, pastOf(box))

function fieldsOf(t: Target): Fields {
  if (t.kind === 'box') return boxFields(t.box, state.boxes!, pastOf(t.box))
  const e = entryOf(t)!
  const node = state.tree.get(e.key), parent = node?.parent ? state.entries.get(node.parent) : undefined
  // While it is drawn the tree knows its first link only: the one pressed is the click's.
  const m = state.making, label = m?.key === e.key && m.parent === node?.parent && m.label || node?.label
  const home = state.app ? state.entries.get(screenKey(state.app, null)) : undefined
  const old = isOld(e, home, state.boxes?.rev ?? 0)
  return [...mockFields(e, parent ? { name: labelOf(parent), label: label ?? '' } : null, modelLabel, old), ...shareToken ? [] : screenFeedback(e.key)]
}

const nameOf = (t: Target) => (t.kind === 'box' ? BOX_TITLE : labelOf(entryOf(t)!))

/** The card's parts: its title with ✕, then what the tool shows. */
function build(t: Target, tool: Tool): Node[] {
  const head = el('h4', '', el('span', '', titleOf(tool, nameOf(t))), button('✕', 'Flip back (Esc)', closeCard, 'close'))
  return [head, ...tool === 'edit' ? editCard(t) : tool === 'describe' ? describeCard(t) : tool === 'history' ? historyCard(t) : infoCard(t)]
}

/** A field, then its button and 🎙️ Hold to talk right of it, in a form: Enter sends, Shift+Enter adds a line. Sent
 *  empty, it says `empty`. What was typed stays for the card until `send` says it was done, so a failed draw keeps it
 *  and opens the card again (`reopen`); `again` is the same try, for after a sign-up. */
function fieldForm(t: Target, label: string, text: string, go: string, send: (text: string, by: 'typing' | 'voice', again: () => unknown) => Promise<boolean>, placeholder = '', empty = 'Say what should change first.') {
  const tool = state.flip!, id = `${idOf(t)}|${tool}`
  const e = entryOf(t), kept = drafts.get(id)
  if (e && kept && arrived(e, kept)) setDraft(id, null)
  const field = el('textarea')
  field.setAttribute('aria-label', label)
  Object.assign(field, { rows: 4, maxLength: tool === 'describe' ? 500 : 1000, placeholder, value: drafts.get(id)?.text ?? text })
  field.addEventListener('input', (e) => {
    setDraft(id, { text: field.value })
    if (!field.value.trim()) spoken.delete(id)
    else if (!e.isTrusted) spoken.add(id) // written by voice.ts, not by a key
  })
  const make = el('button', 'primary', go)
  make.type = 'submit'
  const form = el('form', 'pane', el('label', '', label), field, el('div', 'row', make, ...[talkButton(field, showError)].filter((b) => b != null)))
  form.addEventListener('submit', (ev) => {
    ev.preventDefault()
    const v = field.value.trim()
    if (!v) { hint(empty); return field.focus() }
    if (make.disabled) return hint()
    setDraft(id, { text: field.value, sent: e?.versions.at(-1)?.createdAt ?? '' })
    const by = spoken.has(id) ? 'voice' : 'typing'
    const go = (): Promise<void> => {
      waiting = null
      return send(v, by, go).then((done) => {
        if (!done) return reopen(t, tool)
        if (drafts.get(id)?.text === field.value) { setDraft(id, null); spoken.delete(id) }
      })
    }
    go()
  })
  enterSubmits(field, form)
  return form
}

function editCard(t: Target): Node[] {
  const e = entryOf(t)!
  const form = fieldForm(t, 'What should change?', '', 'Make the change', (text, by, again) => {
    closeCard()
    return revise(e.key, text, undefined, false, again, by).then((d) => !!d)
  }, 'e.g. Make the main button bigger')
  // Delete at the bottom, asked in the card; Home has none (the project's is in the menu), nor an edit link's Home.
  const home = !!state.app && e.key === screenKey(state.app, null)
  if (home) return [form]
  const del = el('div', 'del')
  // The focus goes on to Cancel, so Enter twice deletes nothing; a screen reader hears the question.
  const ask = () => {
    const q = deleteQuestion(e.key), keep = button('Cancel', 'Keep it', offer)
    del.replaceChildren(el('p', '', q), el('div', 'row', button('Delete', 'Delete this mock', () => { closeCard(); removeScreen(e.key, true) }, 'danger'), keep))
    say(q)
    put(keep)
  }
  const offer = () => keepPlace(() => del, () => del.replaceChildren(button('Delete this mock…', `Asks first`, ask, 'link')))
  offer()
  return [form, del]
}

function describeCard(t: Target): Node[] {
  const e = entryOf(t)!
  const v = e.versions.at(-1)
  return [el('p', '', 'Neither design fits? Say what this mock should be.'), fieldForm(t, 'The mock\'s words', v?.prompt ?? e.action ?? sentenceOf(e.app), 'Draw again', (words, _by, again) => {
    closeCard()
    return revise(e.key, null, words, false, again).then((d) => !!d)
  }, '', 'Say what this mock should be first.')]
}

/** Undo or Redo with its arrow drawn, not a character, so every device shows the same one; Redo's is Undo's mirrored. */
function turn(word: 'Undo' | 'Redo', title: string, run: () => void) {
  const b = button(word, title, run)
  b.insertAdjacentHTML('afterbegin', `<svg class="undo-icon${word === 'Redo' ? ' redo' : ''}" viewBox="0 0 20 20" aria-hidden="true"><path d="M7 3 3 7l4 4M3 7h8.5a4.75 4.75 0 0 1 0 9.5H9"/></svg>`)
  return b
}

function historyCard(t: Target): Node[] {
  if (t.kind === 'box') {
    const box = t.box
    const undoB = turn('Undo', 'Put the box back as it was before its last change', () => boxOp({ op: 'undo-box', box }))
    undoB.disabled = !boxUndoLive(pastOf(box))
    const rows = boxRowsOf(box)
    return [el('div', 'row', undoB), rows.length ? el('ol', 'versions', ...rows.map((r) => el('li', '', el('b', '', r.label), el('small', '', r.when)))) : el('p', 'none', 'No changes yet')]
  }
  const e = entryOf(t)!
  const back = (at?: string) => { closeCard(); undo(e.key, at) }
  const undoB = turn('Undo', 'Show the version before', () => back())
  const redo = redoAt(e)
  const redoB = turn('Redo', 'Show the version after', () => back(redo!))
  undoB.disabled = !undoLive(e)
  redoB.disabled = !redo
  const items = rowsOf(t).map((r) => {
    const b = el('button', r.showing ? 'now' : '', el('b', '', r.label), el('small', '', r.showing ? `showing · ${r.when}` : r.when))
    b.type = 'button'
    b.title = r.showing ? 'The version showing' : 'Show this version'
    b.addEventListener('click', () => { if (!r.showing) back(r.at) })
    return el('li', '', b)
  })
  return [el('div', 'row', undoB, redoB), el('ol', 'versions', ...items)]
}

function infoCard(t: Target): Node[] {
  const dl = el('dl', 'info', ...fieldsOf(t).flatMap(([k, v]) => [el('dt', '', k), el('dd', '', v)]))
  const comments = t.kind === 'mock' && isShared() && !shareToken ? commentsList(t.key) : []
  return [dl, ...comments]
}

// ---- The buttons under the current box

function renderBoxButtons() {
  const acts = side.sections.rules.querySelector<HTMLElement>('.box-acts')!
  if (!state.box) { if (acts.childElementCount) acts.replaceChildren(); delete acts.dataset.sig; return }
  const name = state.box, pressed = pressedOf(state.flip)
  const list = boxButtons(name)
  const sig = JSON.stringify([name, state.tour])
  for (const b of acts.querySelectorAll<HTMLElement>('.act')) b.classList.toggle('on', pressed === b.dataset.act)
  if (acts.dataset.sig === sig) return
  acts.dataset.sig = sig
  acts.replaceChildren(...list.map(([tool, icon, label, title]) => {
    const b = el('button', 'act', el('i', '', icon), label)
    b.type = 'button'
    b.title = state.tour ? 'Off in the tour.' : title
    b.setAttribute('aria-label', label)
    b.dataset.act = tool
    const off = state.tour
    b.classList.toggle('off', off)
    b.setAttribute('aria-disabled', String(off))
    b.classList.toggle('on', pressed === tool)
    b.addEventListener('click', () => onBoxTool(name, tool))
    return b
  }))
}
