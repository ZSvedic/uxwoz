// The menu (spec/behavior.md, The menu): the panel at the window's left edge that the logo opens, with New project,
// Recent, Tour, This project and UXWoz (Theme, Sound, the account, Privacy); and New project: two panels, one
// open (Try an example; Describe your own), new-project.ts says which. It also opens on `uxwoz:new-project`.

import type { CacheEntry } from '@uxwoz/core'
import type { Device } from '@uxwoz/core/frame'
import { normalizePrompt, screenKey, sentenceOf } from '@uxwoz/core/keys'
import { STARTERS } from '../../core/src/starters.ts'
import { count } from './analytics.ts'
import { el, watchEdges } from './boxes.ts'
import { openLast, openTour, start } from './app.ts'
import { closeMenus, recentLabels, sizeFor } from './bar.ts'
import { closeCard } from './cards.ts'
import { TAKEN, talkButton } from './voice.ts'
import { shareToken, showPage } from './sharing.ts'
import { beginHint, endHintNow, failed, hint, lift, post, showError, showLasting, themeCss } from './net.ts'
import { draw, refusedFirst } from './screens.ts'
import { NewProject, cutHeight, examplesLine, isThere, type Panel } from './new-project.ts'
import { firstIn, keepPlace, put } from './focus.ts'
import { exportHint } from './export-hint.ts'
import { Said, whyNot } from './plain.ts'
import { MODELS_HEAD, fieldWords, needsAccount, ownBefore, renderAccountLine, type ModelOption } from './account-ui.ts'
import { $, deviceSelect, enterSubmits, generate, modelSelect, promptInput, state, store } from './state.ts'

// ---- The panel

const panel = $('menuPanel')

export function openMenu() {
  renderRecent()
  renderMenu()
  renderAccountLine()
  // An edit link's menu: Theme, Sound and Privacy.
  if (shareToken) for (const id of EDIT_HIDES) $(id).hidden = true
  showPage(null)
  panel.hidden = false
  put(firstIn(panel))
}
export const closeMenu = () => { panel.hidden = true; showLasting() }
/** What an edit link's menu leaves out, with the whole of This project (`renderMenu`). */
const EDIT_HIDES = ['menuNew', 'menuRecentHead', 'menuRecent', 'menuTour', 'accountLine']

$('menuClose').addEventListener('click', closeMenus)
$('menuNew').addEventListener('click', () => { closeMenus(); openGenerate('menu') })
$('menuTour').addEventListener('click', () => { closeMenus(); openTour().catch((e) => failed('open the tour', e)) })

/** This project only with a project open (not the tour, not by an edit link); the sound's word. */
function renderMenu() {
  $('menuProject').hidden = !!shareToken || !state.app || state.tour
  $('soundState').textContent = $('sound').getAttribute('aria-pressed') === 'true' ? 'on' : 'off'
  $<HTMLSelectElement>('themeSelect').value = state.theme
}

/** The sound's word follows fx.ts's switch, which toggles on the same click. */
$('sound').addEventListener('click', () => setTimeout(renderMenu))

/** Every project, newest first. */
let recentApps: { app: string; screens: number; id?: string; name?: string; device?: Device }[] = []
export const recent = () => recentApps

/** Fill Recent: false when the server did not say. */
export async function loadRecent() {
  const res = await fetch('/api/apps').catch(() => null)
  if (!res?.ok) return false
  recentApps = (await res.json() as { apps: typeof recentApps }).apps
  beginHint(ownBefore(recentApps.map((a) => a.app), STARTERS.map((s) => s.prompt)))
  renderRecent()
  return true
}

/** A project was renamed here: its row says so at once. */
export function renamed(app: string, name: string) {
  recentApps = recentApps.map((a) => (a.app === app ? { ...a, name } : a))
  renderRecent()
}

/** The last ten projects, the open one ticked. */
function renderRecent() {
  const now = state.app && !state.tour && normalizePrompt(state.app)
  const rows = recentApps.slice(0, 10), labels = recentLabels(rows)
  keepPlace(() => $('menuRecent'), () => $('menuRecent').replaceChildren(...rows.map((a, i) => {
    const here = normalizePrompt(a.app) === now
    const { text, size } = labels[i]!
    const b = item(`${here ? '✓ ' : ''}${text}`, () => { if (!here) open(a.app) })
    if (size) b.append(el('small', '', `· ${size}`))
    b.title = sentenceOf(a.app)
    b.classList.toggle('current', here)
    return b
  })))
  $('menuRecentHead').hidden = !recentApps.length
}

/** A row of the menu: a button with its words, cut short; a click closes the menu first. */
export function item(label: string, run: () => void): HTMLButtonElement {
  const b = el('button', 'item')
  b.type = 'button'
  b.title = label
  b.append(el('span', '', label))
  b.addEventListener('click', () => { closeMenus(); run() })
  return b
}

/** Open a project by its id. */
function open(app: string) {
  start(app, false).then(() => { if (!state.app) return openLast(true) }).catch((err) => failed('open the project', err))
}

// A press outside the panel closes it; Esc closes it, the New project panel and a flipped card.
document.addEventListener('pointerdown', (e) => {
  const t = e.target as Node
  if (!panel.hidden && !panel.contains(t) && !$('logo').contains(t)) closeMenu()
  if (generate.classList.contains('open') && state.app && !generate.contains(t) && !panel.contains(t) && !$('account').contains(t)) closeGenerate()
})
addEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key !== 'Escape') return
  closeMenus()
  if (generate.classList.contains('open')) closeGenerate()
  if (state.flip) closeCard()
})

// ---- UXWoz: Theme; New project's Model

/** Theme: every mock redraws in it at once; kept in this browser. */
$('themeSelect').addEventListener('change', (e) => {
  const id = (e.target as HTMLSelectElement).value
  state.theme = id
  store.set('uxwoz:theme', id)
  themeCss(id).then(draw).then(() => showError(null)).catch((err) => failed('load the theme', err))
})

modelSelect.addEventListener('change', () => store.set('uxwoz:model', modelSelect.value))

/**
 * Once the config is known: the themes, the models, the sizes, the model last chosen here. The public's models (they
 * carry `mockUsd`) sit under one heading; account-ui.ts writes their mocks left.
 */
export function initMenu(cfg: { public?: boolean; models: ModelOption[]; defaultModel: string; themes: { id: string; label: string }[]; devices: { id: string; label: string }[]; defaultDevice: string }) {
  const theme = $<HTMLSelectElement>('themeSelect')
  for (const t of cfg.themes) theme.add(new Option(t.label, t.id))
  const options = cfg.models.map((m) => new Option(m.label, m.id))
  if (cfg.models.some((m) => m.mockUsd != null)) modelSelect.append(Object.assign(el('optgroup'), { label: MODELS_HEAD }))
  ;(modelSelect.querySelector('optgroup') ?? modelSelect).append(...options)
  const saved = store.get('uxwoz:model')
  modelSelect.value = cfg.models.some((m) => m.id === saved) ? saved! : cfg.defaultModel
  for (const s of cfg.devices) deviceSelect.add(new Option(s.label, s.id))
  sizeHere(cfg.defaultDevice)
  sizeBack(project.mine?.size) // of a sentence that came back before there were sizes to choose from
}

/** A size picked by hand in Design for: it stays until the page reloads (so a failed draw finds it again). */
let picked = false, cameBack = false
deviceSelect.addEventListener('change', () => { picked = true; cameBack = false; project.edited() })
/** The size a sentence that came back was sent at: Draw it asks for the same project again. */
function sizeBack(size?: string) {
  if (![...deviceSelect.options].some((o) => o.value === size)) return
  deviceSelect.value = size!
  picked = cameBack = true
}

/** Design for starts at this window's size, so a laptop can design a phone app; a size picked by hand stays. */
function sizeHere(fallback = deviceSelect.value) {
  if (picked) return
  const want = sizeFor(innerWidth)
  deviceSelect.value = [...deviceSelect.options].some((o) => o.value === want) ? want : fallback
}

// ---- This project: Export project (Project info, Share… and Feedback are wired in sharing.ts)

/** Export project: the whole project as a zip for a coding or design agent, from the server; a hint names the file,
 *  what it holds and the mocks it lacks (`exportHint`). One who registers first gets the zip after. */
$('exportProject').addEventListener('click', () => {
  closeMenus()
  if (!state.app || state.tour || needsAccount('export', exportProject)) return
  exportProject()
})
/** `thanks`: a sign-up's thanks, said again before the file's line so the hint does not hide it. */
function exportProject(thanks = '') {
  if (!state.app || state.tour) return
  fetch(`/api/export?app=${encodeURIComponent(state.app)}`).then(async (res) => {
    if (!res.ok) throw new Said(whyNot(res, await res.json().catch(() => null)))
    const a = el('a')
    a.download = res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'project.zip'
    a.href = URL.createObjectURL(await res.blob())
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    // The zip's own counts: another project may be open by now, or this one changed in another tab.
    const drawn = Number(res.headers.get('X-UXWoz-Drawn')), missing = Number(res.headers.get('X-UXWoz-Missing'))
    count('export', { 'all drawn': missing ? 'no' : 'yes' })
    hint(`${thanks ? `${thanks} ` : ''}${exportHint(a.download, drawn, missing)}`, { ms: missing ? 14000 : 8000 })
  }).catch((e) => failed('export the project', e))
}

// ---- New project

/** What the box holds and which panel is open (new-project.ts). */
const project = new NewProject(promptInput, store, () => promptInput.dispatchEvent(new Event(TAKEN)), undefined, () => deviceSelect.value, sizeBack)
promptInput.addEventListener('input', (e) => {
  project.edited()
  if (e.isTrusted) project.emptied() // a person's, not a voice's
})

// The browser's own check would stop an empty box without a word we choose: ours says it.
generate.noValidate = true
generate.addEventListener('submit', (e) => {
  e.preventDefault()
  const typed = promptInput.value.trim(), device = deviceSelect.value as Device
  if (!typed && project.opening(state.app && sentenceOf(state.app), openSize())) return // Enter pressed twice
  const wrong = fieldWords('prompt', typed)
  if (wrong) { promptInput.focus(); return hint(wrong) }
  endHintNow() // an old hint about the box
  const app = project.send()
  drawsHere()
  openFrom(app, { device, bySize: true }, () => { if (project.sent(app, device)) giveBack(app) })
})
/** The open project's size, once its Home is there or drawn. */
const openSize = () => (state.app ? state.entries.get(screenKey(state.app, null))?.versions[0]?.device : undefined) ?? state.making?.device
enterSubmits(promptInput, generate)
// 🎙️ Hold to talk under the prompt box, first in its row, where the browser can turn speech into text.
$('promptTalk').prepend(...[talkButton(promptInput, (m) => showError(m))].filter((b) => b != null))
$('genClose').addEventListener('click', closeGenerate)
document.addEventListener('uxwoz:new-project', () => openGenerate(state.tour ? 'tour' : undefined))

/** Open a project from here: one that exists already is as good as drawn. */
function openFrom(app: string, at: { device?: Device; bySize?: boolean; inPlace?: boolean }, undone = () => {}) {
  const text = sentenceOf(app) // as it was sent: the id the server has may be written otherwise
  return start(app, true, at).then((id) => {
    if (id && state.app === id && state.entries.size) drawn(text, at.device)
    else if (!id || refusedFirst !== id) project.left(text, at.device)
  }, (err) => { undone(); failed('open the project', err) })
}

/** A first Home the meter refused, after a sign-in: its sentence at its size, as New project asks. */
export function askAgain(app: string, device: Device) {
  const text = sentenceOf(app)
  return openFrom(text, { device, bySize: true }, () => { if (project.sent(text, device)) giveBack(text) })
}

const isExample = (text: string) => STARTERS.some((s) => s.prompt === text)

/** Start over, its project deleted: Home is drawn again, in place of the dead address, and until it is, its sentence is
 *  as one sent from the box. An example's is not: it stays in the list. `name`: the project's own, which it keeps. */
export function drawAgain(app: string, device?: Device, name?: string) {
  const text = sentenceOf(app), example = isExample(text)
  project.startOver(text, device, example, name)
  if (!example) drawsHere()
  openFrom(app, { inPlace: true, device }, () => { if (project.sent(text, device)) giveBack(app) })
}

/** From its first draw on, this tab holds a lock of its own for as long as it is open: the kept sentence is this tab's. */
const lockOf = (tab: string) => `uxwoz:tab:${tab}`
const drawsHere = () => { navigator.locks?.request(lockOf(project.tab), { ifAvailable: true }, (l) => l && new Promise(() => {})) }

/** The page starts: a sentence kept by a tab that is gone goes back into the box, before anyone can type there. */
export async function bringBack() {
  const k = project.kept
  if (!k || shareToken || (await navigator.locks?.query())?.held?.some((l) => l.name === lockOf(k.tab))) return
  project.back(k)
  drawsHere()
}
/** Then, with a project open: the sentence's own is there by now, or New project opens on it with a word why; but not
 *  over what the person has begun since, nor once they closed New project on it. */
export async function tellBack() {
  const k = project.mine
  if (!k || !await loadRecent()) return
  if (isThere(k, recentApps)) {
    if (cameBack) picked = cameBack = false // its size goes with it: Design for starts at the window's again
    return drawn(k.text, k.size)
  }
  if (k.seen || state.busy || promptInput.value.trim() !== k.text) return
  giveBack(k.text)
  hint('Your project was not drawn, so your sentence is back here.', { ms: 8000 })
}

/** A project's Home is there: its sentence leaves New project for good. */
export function drawn(app: string, size?: string) {
  project.drawn(sentenceOf(app), size)
  if (!generate.classList.contains('open')) openPanel(project.panel)
}

/** A Home drawn by Start over is stored: its project has the name it had, then Recent is read again. When that fails, it keeps the new one. */
export async function nameAgain(home: CacheEntry, size?: string) {
  const name = project.takeName(sentenceOf(home.app), size)
  if (name && name !== home.project && (await post('/api/name', { app: home.app, name }).catch(() => null))?.ok) {
    const now = state.entries.get(home.key)
    if (now) { now.project = name; draw() }
  }
  loadRecent()
}

/** A first draw ended: a sentence neither drawn nor failed (another project was opened) comes back to the box. One
 *  refused waits for the account card. */
export function settled(app: string, size?: string) { if (refusedFirst !== app) project.left(sentenceOf(app), size) }

// The examples: a row opens its project at the size in Design for, and the server replays its recording.
$('starters').replaceChildren(...STARTERS.map((s) => {
  const b = el('button', 'starter', el('span', '', el('b', '', s.label), ' ', el('span', '', s.prompt)))
  b.type = 'button'
  // Its sentence shows while it draws, so the example says what was asked for.
  b.addEventListener('click', () => {
    hint(`“${s.prompt}”`, { ms: 15_000, untilDrawn: s.prompt })
    project.closed()
    openFrom(s.prompt, { device: deviceSelect.value as Device, bySize: true })
  })
  return b
}))
$('examplesLine').textContent = examplesLine(STARTERS.map((s) => s.label))

// The two panels: one is always open, so a press on the open one does nothing.
const heads: Record<Panel, HTMLElement> = { examples: $('examplesHead'), own: $('ownHead') }
let openNow: Panel = 'examples'

/** Open one panel and close the other. Design for is in both: its one chooser moves to the open one. */
function openPanel(p: Panel) {
  openNow = p
  for (const id of ['examples', 'own'] as const) {
    heads[id].setAttribute('aria-expanded', String(id === p))
    heads[id].setAttribute('aria-disabled', String(id === p))
    $(`${id}Body`).hidden = id !== p
  }
  if (p === 'own') $('modelFor').before($('deviceFor'))
  else $('examplesRow').append($('deviceFor'))
}
for (const p of ['examples', 'own'] as const) heads[p].addEventListener('click', (e) => {
  if (p === openNow) return
  project.press(p)
  openPanel(p)
  cutList()
  // A mouse goes on to the box; from the keyboard (no click count) the focus stays on the heading.
  if (e.detail) focusPanel()
})
openPanel(project.panel)

/** The list of examples ends in the middle of a row while there is more, whatever the window's height. */
function cutList() {
  const list = $('starters')
  list.style.maxHeight = ''
  if (!list.clientHeight) return
  const rows = [...list.children] as HTMLElement[], top = rows[0]!.offsetTop
  list.style.maxHeight = `${cutHeight(list.clientHeight, rows.map((r) => r.offsetTop - top + r.offsetHeight)) + list.offsetHeight - list.clientHeight}px`
}
// A frame later: a cut made inside the observer would call it again at once, which the browser reports as an error.
const sizes = new ResizeObserver(() => requestAnimationFrame(cutList))
sizes.observe($('starters'))
sizes.observe(generate.parentElement!)
watchEdges($('starters'))

/** New project over what is open; Esc or ✕ closes it and shows what was open before. What was typed
 *  is still there. `from`: where a person opened it, for the counts. */
export function openGenerate(from?: 'tour' | 'menu') {
  closeMenus()
  if (shareToken) return // an edit link has no New project
  if (generate.classList.contains('open')) return focusPanel()
  sizeHere()
  openPanel(project.panel)
  generate.classList.add('open')
  if (from) count('new-project', { from })
  draw()
  cutList()
  focusPanel()
}

/** A first draw failed or was refused: New project opens where its sentence is, the box or the examples. */
export function giveBack(app: string) {
  const text = sentenceOf(app)
  project.failed(text, isExample(text))
  openGenerate()
  lift() // the red pill that says why
  openPanel(project.panel)
  cutList()
  focusPanel()
}

/** The prompt box takes the focus only where the device can hover: on a touch screen the keyboard would cover the
 *  panel. Else the open panel's heading has it. */
const focusPanel = () => put(openNow === 'own' && matchMedia('(hover: hover)').matches ? promptInput : heads[openNow])

/** Closed with nothing open under it: what `/` opens. */
export function closeGenerate() {
  project.closed()
  generate.classList.remove('open')
  if (!state.app) return void openLast(true).catch((e) => failed('open your last project', e))
  draw()
}
