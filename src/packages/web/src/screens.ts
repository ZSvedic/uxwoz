// The mocks: how each shows on the canvas, a new one drawn into its place, clicks (@names, back, new), Another, Edit,
// Undo, delete.

import type { Device } from '@uxwoz/core/frame'
import { canonicalAction, isBack, nameWords, normalizePrompt, screenKey, screenRef, sentenceOf } from '@uxwoz/core/keys'
import { namesOf, screenTree } from '@uxwoz/core/tree'
import type { CacheEntry, Version } from '@uxwoz/core'
import { STARTERS } from '../../core/src/starters.ts'
import { EVENTS, count, oneOf } from './analytics.ts'
import { renderSide } from './boxes.ts'
import { oldMocks } from '@uxwoz/core/tree'
import type { ScreenView } from './canvas.ts'
import { canvas, closeMockup, side, start } from './app.ts'
import { boxOp, redrawOld, renderCards } from './cards.ts'
import { pressedOf } from './flip.ts'
import { commentCount } from './comments.ts'
import { endHint, failed, liveDesign, mapOf, showLasting, post, showError, hint, note, say, stream, streamInto, themeCss } from './net.ts'
import { addStep, applyMap, saveCurrent, setCurrent, syncAddress, undrawn, walkBack } from './nav.ts'
import { renderToolbar } from './bar.ts'
import { toMock } from './focus.ts'
import { renderInfo } from './sharing.ts'
import { askAgain, drawn, giveBack, loadRecent, nameAgain, settled } from './menu.ts'
import { $, deviceSelect, drawing, generate, modelSelect, state, store, type Making } from './state.ts'

// ---- Views

/** A mock's short name: the one the model gave it, else its first heading, else its prompt. */
function nameOf(e: CacheEntry, v: Version): string {
  if (v.name) return v.name
  const h = v.html.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i)?.[1]
  // Parsed, not just stripped of tags, so entities like &amp; read as text.
  const text = h && new DOMParser().parseFromString(h, 'text/html').body.textContent?.trim()
  return (text || e.action || sentenceOf(e.app)).slice(0, 60)
}

/** A link's name as words, for a mock not drawn yet: `care-log` is *Care log*; none is Home. */
const wordsOf = (name: string | null | undefined) => (name ? nameWords(name).replace(/^./, (c) => c.toUpperCase()) : 'Home')

/** e.g. "Camera"; a planned mock's from its name. */
export const labelOf = (e: CacheEntry) => e.versions.length ? nameOf(e, e.versions.at(-1)!) : wordsOf(e.name)

/** The tree parent: the mock fewest clicks from Home that leads here. */
export const treeParent = (key: string) => state.tree.get(key)?.parent ?? null

/** Every mock, as the server last sent them. */
export const all = () => [...state.entries.values()]

export function views(): ScreenView[] {
  const out: ScreenView[] = []
  const m = state.making
  // A new mock is current while it is drawn, until another is chosen; a box current leaves no mock current.
  const current = drawing()?.key ?? (state.box ? null : state.current)
  const pressed = state.box ? null : pressedOf(state.flip)
  for (const e of state.entries.values()) {
    const v = e.versions.at(-1)
    if (!v) continue
    const changing = state.revising?.key === e.key
    const view = { key: e.key, device: v.device, current: current === e.key, streaming: changing, changing, tour: state.tour }
    out.push({ ...view, parent: treeParent(e.key), name: labelOf(e), pressed: view.current ? pressed : null, comments: view.current ? commentCount(e.key) : 0 })
  }
  if (m && !state.entries.has(m.key)) out.push({ key: m.key, parent: makingParent(m), name: m.version?.name || m.name, device: m.device, current: current === m.key, streaming: !m.version, tour: state.tour, pressed: current === m.key ? pressed : null })
  return out
}

/** Where a new mock hangs while it is drawn: where it will hang once stored, so it does not jump when it is. A planned
 *  mock is in the tree already; once drawn it hangs under the mock clicked in when that is as near Home as its place
 *  in the tree, else where the tree has it (a link from Home to it puts it in Home's row of children). */
function makingParent(m: Making): string | null {
  const node = state.tree.get(m.key), from = m.parent ? state.tree.get(m.parent) : undefined
  if (!node?.parent || (from && from.level === node.level - 1)) return m.parent
  return node.parent
}

/** Draw every mock and put each stored design in its frame. Streaming frames are left to their streams. */
export async function draw() {
  syncAddress()
  state.tree = screenTree(all())
  side.el.hidden = !state.app || !state.entries.size || !state.boxes
  if (state.boxes) renderSide(side, { project: state.entries.get(screenKey(state.app ?? '', null))?.mid ?? '', boxes: state.boxes, current: state.box, tour: state.tour, old: oldMocks(all(), state.boxes.rev ?? 0).length, busy: !!state.busy, redraw: redrawOld }, boxOp)
  canvas.render(views(), !!state.busy)
  generate.hidden = !!state.app && !generate.classList.contains('open')
  renderCards()
  renderToolbar()
  renderInfo()
  showLasting()
  const theme = state.theme
  const css = await themeCss(theme)
  if (theme !== state.theme) return // a newer draw shows the newer theme
  // A stored mock shows as it is.
  for (const e of state.entries.values()) {
    const v = e.versions.at(-1)
    if (v && state.revising?.key !== e.key) canvas.show(e.key, v.html, true, css)
  }
  const m = state.making
  if (m?.version && !state.entries.has(m.key)) canvas.show(m.key, m.version.html, true, css)
}

// ---- Mocks

/** The example a project is, by its sentence. */
const exampleOf = (app: string) => STARTERS.find((s) => normalizePrompt(s.prompt) === normalizePrompt(sentenceOf(app)))

/** A new mock or a Home is finished: counted, by its kind alone. */
function countDrawn(e: CacheEntry) {
  const starter = exampleOf(e.app), kind = starter ? 'example' : 'own'
  if (e.action != null) return count('draw-mock', { kind })
  const v = e.versions.at(-1), words = EVENTS['draw-home']
  const example = oneOf(words.example, starter?.id), size = oneOf(words.size, v?.device), model = oneOf(words.model, v?.model)
  if (size && model) count('draw-home', { kind, ...(example && { example }), size, model })
}

/** The project's Rules as the server has them, put on the page; false when no answer came. */
async function bringRules(app: string): Promise<boolean> {
  const had = state.boxes
  const map = await mapOf(app).then((r) => (r.ok ? r.json() : null)).catch(() => null)
  // Only Rules: a mock may have been drawn since this was asked. Rules that came another way meanwhile are newer.
  if (map && app === state.app && state.boxes === had) applyMap({ ...map, entries: all() })
  return !!map
}

/** Until Rules are here: asked for again when the connection is back, or after 5 s, then ever longer, to a minute. */
async function keepAsking(app: string) {
  const had = state.boxes
  for (let ms = 5000; app === state.app && state.boxes === had; ms = Math.min(ms * 2, 60_000)) {
    await new Promise<void>((go) => {
      const next = () => { clearTimeout(timer); removeEventListener('online', next); go() }
      const timer = setTimeout(next, ms)
      addEventListener('online', next)
    })
    if (app !== state.app || state.boxes !== had || await bringRules(app)) return
  }
}

/**
 * A new mock (or a project's Home, with no action): one design streams into its place, where the canvas glides to,
 * while the note says *Drawing <name>…*. One already drawn (another tab) is a cache hit: the canvas glides to it.
 * A design that fails is not kept: the red pill says why, and the canvas glides back to where the click came from;
 * a first Home that failed opens New project with the sentence still in it. A mock or box chosen meanwhile stays: the
 * new one is then just there in the tree. `link`: a click in the mock `from` asks for it.
 */
export async function openScreen(action: string | null, from: string | null, label: string | null, size?: Device, link = false) {
  if (state.tour) return
  from = from && nowKey(from)
  // A project keeps the size its Home was drawn at; the size picked (or the one Start over keeps) counts for a first Home only.
  const sent = state.app, home = sent ? state.entries.get(screenKey(sent, null)) : undefined
  // The server may store a first Home under another id (its sentence at two sizes, in two tabs at once): the project is that one.
  let app = sent
  const follows = (id: string) => {
    if (action != null || !app || id === app) return
    if (state.app === app) { state.app = id; store.set('uxwoz:app', id) }
    app = id
  }
  const device = home ? home.versions[0]?.device : size ?? deviceSelect.value as Device
  let m: Making | null = null
  const was = { current: state.current, box: state.box }
  /** Another mock or box was chosen since. */
  const left = () => (m ? m.left : state.current !== was.current || state.box !== was.box)
  refused = null
  const name = wordsOf(action ? screenRef(action)?.name : null)
  note(`Drawing ${name}…`) // at once: a slow answer must not look like a dead link
  await stream('/api/screen', { app: state.app!, action, model: modelSelect.value, ...(!home && { device }), from, label }, 'draw this mock', async (ev, css) => {
    if (ev.type === 'meta' && !ev.cached) {
      if (app && ev.key !== screenKey(app, null)) follows(ev.key)
      m = { key: ev.key, left: left(), parent: from, label, device, name, version: null, stream: streamInto(ev.key, css) }
      state.making = m
      if (!m.left) { state.box = null; addStep(link) }
      const first = !state.entries.size
      await draw()
      if (first) canvas.fit(ev.key)
      else if (!m.left) canvas.reveal(ev.key)
      if (!m.left) toMock()
    } else if (ev.type === 'chunk') m?.stream?.push(ev.text)
    else if (ev.type === 'version' && m) {
      m.stream?.cancel()
      m.stream = null
      m.version = ev.version
      if (ev.version.costUsd !== 0) liveDesign() // a replayed design costs 0
      draw()
    } else if (ev.type === 'done') {
      follows(ev.entry.app)
      keep(ev.entry)
      const away = left()
      if (m) countDrawn(ev.entry) // not one that was there already
      if (state.making === m) state.making = null
      if (action == null && sent) drawn(sent, device)
      if (action == null && m) void nameAgain(ev.entry, device)
      else loadRecent()
      note(null)
      if (!away) {
        state.current = ev.entry.key
        state.box = null
        saveCurrent(link)
      }
      await draw()
      if (!m && !away) { canvas.reveal(ev.entry.key); toMock() }
      if (m) say(`${labelOf(ev.entry)} is ready`)
      // A first Home picked the project's rules: Rules shows them.
      if (ev.rules && app && app === state.app && !await bringRules(app)) void keepAsking(app)
    }
  }, (failed, answered, why) => {
    if (!failed) return
    if (sent) follows(sent) // nothing was stored under the other id
    count('draw-failed', { what: action == null ? 'home' : 'mock', why })
    const away = left()
    stopMaking()
    if (m && state.entries.size) undrawn(m.key) // a first Home's step gets the address of what shows instead
    // A first Home asks for its project again: the account signed in to may have the sentence, at this size or another.
    if (answered) refused = { app, run: () => (action == null && app && device ? askAgain(app, device) : openScreen(action, from, label, size, link)) }
    if (action == null && !state.entries.size) {
      // A first Home: New project opens (after the account card, if that opened), a typed sentence back in its box.
      if (answered && !$('account').hidden) refusedFirst = app
      else if (app && app === state.app) { closeMockup(); giveBack(app) }
    } else if (!away && from && state.entries.get(from)?.versions.length) {
      if (m || was.box) state.box = was.box
      else setCurrent(from)
      canvas.reveal(state.box ? side.sections[state.box] : state.current ?? from)
    }
  })
  if (action == null && sent) settled(sent, device)
}

/** The project whose first Home was refused for lack of free mocks, until a sign-up or the card is closed. */
export let refusedFirst: string | null = null
/** The last request the meter refused, in its project, until the next request: sent again after a sign-up. */
let refused: { app: string | null; run: () => unknown } | null = null

/** The open project has a new id since a sign-in: what was refused in it still names its mocks by the old one. */
let moved: { from: string; to: string } | null = null
export const movedTo = (from: string, to: string) => { moved = { from: screenKey(from, null), to: screenKey(to, null) } }
const nowKey = (k: string) => (moved && !state.entries.has(k) && (k === moved.from || k.startsWith(`${moved.from} » `)) ? moved.to + k.slice(moved.from.length) : k)

/** After a sign-up: the last refused request is sent again (a first Home, a click, an Edit, Another). */
export async function again() {
  const r = refused, first = refusedFirst
  refused = refusedFirst = null
  if (r?.app && state.app && nowKey(screenKey(r.app, null)) === screenKey(state.app, null)) await r.run()
  else if (first) settled(first)
}

/** The account card closed with no sign-up: a refused first Home's sentence goes back into New project. */
export function cardClosed() {
  const app = refusedFirst
  refusedFirst = null
  if (!app) return
  if (app !== state.app || state.entries.size) return settled(app)
  closeMockup()
  giveBack(app)
}

/** Stop the busy job and the stream of the new mock being drawn, which is dropped. */
export function stopMaking() {
  state.busy?.abort()
  state.busy = null
  note(null)
  state.making?.stream?.cancel()
  state.making = null
}

/** A mock as the server sent it, applied here. */
function keep(e: CacheEntry) {
  state.entries.set(e.key, e)
}

/** Where a click leads: back, with no click that led here, to the tree parent; `@name` to that mock (made if missing); words with no `@` nowhere. */
function target(app: string, from: string, prompt: string): { to: string; prompt: string } {
  if (isBack(prompt)) {
    // The mock it hangs under on the canvas; else the one whose click made it.
    const made = state.entries.get(from)?.parent?.key
    return { to: treeParent(from) ?? (made && state.entries.has(made) ? made : screenKey(app, null)), prompt }
  }
  const ref = screenRef(prompt)
  const known = ref && namesOf(all()).get(ref.name)
  return { to: known || (ref || !canonicalAction(prompt) ? screenKey(app, prompt) : from), prompt }
}

/**
 * A click in a drawn mock: `new` opens New project (the event `uxwoz:new-project`); `back` goes to the mock whose click
 * led here, else up the tree; a drawn mock becomes current and
 * the canvas glides to it; a new one is drawn. No action: a link with no address, which the tour does not mention.
 */
export function onAction(from: string, action: string, label: string) {
  const app = state.app
  if (!app || echo()) return
  endHint()
  if (action.trim().toLowerCase() === 'new') return void document.dispatchEvent(new CustomEvent('uxwoz:new-project'))
  // A new mock's controls work once it is stored.
  if (state.making?.key === from) return
  if (!action && state.tour) return
  const { to, prompt } = action ? target(app, from, action) : { to: from, prompt: '' }
  setCurrent(from)
  if (isBack(action) && walkBack(from)) return void (clicked = performance.now())
  if (to === from) return void (screenRef(action) || isBack(action) || hint('This control leads nowhere yet.'))
  clicked = performance.now()
  const there = state.entries.get(to)
  if (there?.versions.length) {
    setCurrent(to, !isBack(action))
    // Followed into, it starts as it was drawn; Back, ← and a tap leave it as the person left it.
    if (!isBack(action)) canvas.fresh(to)
    canvas.moved = performance.now()
    canvas.reveal(to)
    return
  }
  // The tour is read-only: a click walks only to its drawn mocks.
  if (state.tour) return
  // A second click on the link being drawn (a double click) is no news: the note says so already.
  if (state.busy || state.making) return void (to === asked || to === state.making?.key || hint())
  asked = to
  openScreen(prompt, from, label, undefined, true).finally(() => { if (asked === to) asked = null })
}
/** When a click in a mock last opened another. A press in any mock or box while the canvas glides there (0.6 s) is the
 *  second half of a double click (the glide brings others under the pointer): it chooses nothing, else it would leave the mock just opened. */
let clicked = -Infinity
export const echo = () => performance.now() - clicked < 600
/** The mock a click in a mock asked for, until its draw ends. */
let asked: string | null = null

/** What 🎲 does after two designs from the same words: the cards (cards.ts) set it to flip to *Describe it
 *  differently*. */
export const hooks: { describe?: (key: string) => void } = {}

/** 🎲 Another: one more design from the same words; after two, the hook `describe`. */
export function another(key: string) {
  const e = state.entries.get(key)
  if (!e?.versions.length) return
  if ((e.draws ?? 1) >= 2 && hooks.describe) return hooks.describe(key)
  revise(key, null)
}

/** One new version of a mock, streamed into its own frame: an Edit with `change`, Draw again with
 *  `prompt` (new words), a Redraw of an old mock with `redraw`, else Another. The stored entry once done. `again`:
 *  what a sign-up sends again when the meter refused it (Redraw old mocks starts its run again). Home's new words are the project's new name: every
 *  key changed, so the project opens again under it (also when the request is sent again after a sign-up). `by`: how
 *  an Edit's words came, for the counts. */
export async function revise(key: string, change: string | null, prompt?: string, redraw = false, again?: () => unknown, by: 'typing' | 'voice' = 'typing'): Promise<CacheEntry | null> {
  key = nowKey(key)
  const e = state.entries.get(key)
  if (!e?.versions.length || state.tour) return null
  if (state.busy) { hint(); return null }
  state.revising = { key, change }
  refused = null
  let done: CacheEntry | null = null
  note(redraw ? `Redrawing ${labelOf(e)}…` : change ? 'Making the change…' : `Drawing ${prompt ? 'a new design' : 'another design'} of ${labelOf(e)}…`)
  // Nothing streams into the mock: its old design stays, dimmed, until the new one comes (or the old one stays).
  await stream('/api/revise', { key, ...(change && { change }), ...(prompt && { prompt }), ...(redraw && { redraw }), model: modelSelect.value }, redraw ? 'redraw it' : change ? 'make the change' : 'draw another design', (ev) => {
    if (ev.type === 'done') {
      keep(ev.entry)
      done = ev.entry
      state.revising = null
      say(`${labelOf(ev.entry)} is ready`)
      if (ev.entry.versions.at(-1)?.costUsd !== 0) liveDesign()
    }
  }, (failed, answered, why) => {
    if (failed) count('draw-failed', { what: change || redraw ? 'change' : 'mock', why })
    if (failed && answered) refused = { app: state.app, run: again ?? (() => revise(key, change, prompt, redraw, undefined, by)) }
    if (state.revising?.key === key) state.revising = null
  })
  const d = done as CacheEntry | null
  if (d && change) count('edit-mock', { by })
  else if (d && !redraw) count('another')
  if (d && !d.action && state.app && d.app !== state.app) await start(d.app, false, { inPlace: true })
  return d
}

/** History: the version before the one showing, or the one shown at `at` (Redo, a tap on a version). */
export async function undo(key: string, at?: string) {
  if (state.tour) return
  if (state.busy) return hint()
  const newer = !!at && !!state.entries.get(key)?.redo?.some((v) => v.createdAt === at)
  const res = await post('/api/undo', { key, ...(at && { at }) }).catch(() => null)
  if (!res?.ok) return res?.status === 404 ? showError('Nothing to undo') : failed(newer ? 'redo' : 'undo')
  showError(null)
  count(newer ? 'redo' : 'undo', { on: 'mock' })
  // The whole project may come back with it, or the mock alone.
  const body = await res.json()
  if (Array.isArray(body.entries) && state.app && state.entries.has(key)) return applyMap(body)
  keep(body.entry)
  draw()
}

/** The question before a delete: what goes with the mock. */
export function deleteQuestion(key: string): string {
  const e = state.entries.get(key)
  if (!e || !state.app) return ''
  const root = screenKey(state.app, null) === key
  // The mocks Home would no longer reach.
  const rest = screenTree(all().filter((x) => x.key !== key))
  const n = [...state.tree.keys()].filter((k) => k !== key && state.entries.has(k) && !rest.has(k)).length
  const what = root ? `${labelOf(e)}? That deletes the whole project.`
    : `${labelOf(e)}${n ? ` and the ${n === 1 ? 'mock' : `${n} mocks`} only it leads to` : ''}?`
  return `Delete ${what}`
}

/** Delete a mock, after asking (`asked`: its card asked already). Mocks only it leads to go too; Home
 *  takes the project. */
export async function removeScreen(key: string, asked = false) {
  const e = state.entries.get(key)
  if (!e || state.busy || !state.app || state.tour) return
  const root = screenKey(state.app, null) === key
  if (!asked && !confirm(deleteQuestion(key))) return
  const res = await post('/api/delete', { key }).catch(() => null)
  if (!res?.ok) return showError('Could not delete the mock')
  showError(null)
  const map = await res.json() as { removed: string[]; entries: CacheEntry[] }
  loadRecent()
  if (root) return closeMockup()
  const parent = treeParent(key)
  applyMap(map)
  setCurrent(parent && state.entries.has(parent) ? parent : screenKey(state.app, null))
  if (state.current) canvas.reveal(state.current)
}
