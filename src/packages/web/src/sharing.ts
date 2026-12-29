// The menu panel's pages. Project info (its name in a field; what it says is in project-info.ts). Sharing, the owner's side: the Share page (a link per role, copy, revoke, the cap used) and its
// Feedback page (what came back, by mock; a comment shows it on its mock), with the trips. An edit link opens this app
// on one project: every API call then carries its token.

import { cleanName, screenKey, sentenceOf } from '@uxwoz/core/keys'
import { projectName } from '@uxwoz/core/tree'
import { modelLabel } from '@uxwoz/core/models'
import type { CacheEntry, Feedback, Share, Trip } from '@uxwoz/core'
import { EVENTS, count, oneOf } from './analytics.ts'
import { button, el } from './boxes.ts'
import { jump, relocate } from './comments.ts'
import { applyMap, setCurrent } from './nav.ts'
import { failed, hint, post, showError } from './net.ts'
import { Said, whyNot } from './plain.ts'
import { draw, labelOf } from './screens.ts'
import { closeMenus } from './bar.ts'
import { locked, mayShareEdit, needsAccount, whoKnown } from './account-ui.ts'
import { openMenu, renamed } from './menu.ts'
import { exportApp, exportPage, promptAgain } from './export-page.ts'
import { ROLES, nameWrong, projectFacts } from './project-info.ts'
import { keepPlace, put } from './focus.ts'
import { $, state } from './state.ts'
import { byLine, copyWay, dayOf, flash, SHARE_REFRESH_MS, whileOpen } from './pins.ts'

/** The edit link this page was opened by, if any: the app then shows its one project, without New project. */
export const shareToken = location.pathname.match(/^\/s\/([a-f0-9]+)/)?.[1] ?? null
if (shareToken) {
  const plain = window.fetch.bind(window)
  window.fetch = ((input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(input instanceof Request ? input.url : String(input), location.href)
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return plain(input, init)
    const headers = new Headers(init.headers)
    headers.set('x-uxwoz-share', shareToken)
    return plain(input, { ...init, headers })
  }) as typeof fetch
  // An edit link has no New project, and no links or feedback of its own.
  for (const id of ['menuNew', 'shareMenu', 'feedbackMenu']) $(id).hidden = true
}

/** The project an edit link opens, by its Home's key (the link's `app` is its sentence alone), and the theme its owner works in. */
export async function editLinkApp(): Promise<{ app: string; theme: string } | null> {
  const res = await fetch(`/api/s/${shareToken}/map`)
  if (!res.ok) { showError('This link does not work any more.'); return null }
  const { root, theme } = await res.json()
  return { app: root, theme }
}

type Link = Share & { url: string }
let shared: { app: string; shares: Link[]; feedback: Feedback[]; trips: Trip[]; theme: string } | null = null

/** The project's links show the theme the owner works in: tell the server when it differs (only a project with links). */
function followTheme(theme: string, s = mine()) {
  if (shareToken || !s?.shares.length || s.theme === theme) return
  s.theme = theme
  post('/api/share-theme', { app: s.app, theme }).catch(() => null)
}
$('themeSelect').addEventListener('change', (e) => followTheme((e.target as HTMLSelectElement).value))

/** The open project's links and feedback from the server; the open page and a flipped card show them once they come. */
export async function loadShared() {
  const app = state.app
  if (!app || shareToken) return
  // A visitor may have no links: the server would refuse, so it is not asked.
  await whoKnown()
  if (locked('share') || app !== state.app) return
  const res = await fetch(`/api/shares?app=${encodeURIComponent(app)}`).catch(() => null)
  if (!res?.ok || app !== state.app) return
  const got = { app, ...await res.json() }
  followTheme(state.theme, got)
  // A list read again with nothing new leaves the page as it is (a half-made choice of role, the scroll).
  if (JSON.stringify(got) === JSON.stringify(shared)) return
  shared = got
  renderPage()
  draw() // the counts on ℹ️ and a flipped card
  relocate()
}
const mine = () => (shared && shared.app === state.app ? shared : null)
/** The open project's feedback, as last loaded. */
export const feedbackOf = (): Feedback[] => mine()?.feedback ?? []
/** Whether the open project has share links or feedback. */
export const isShared = () => { const s = mine(); return !!s && (s.shares.length > 0 || s.feedback.length > 0) }

/** A comment in Feedback was chosen: its mock is current; it flips to Info at that comment (comments.ts's `jump`). */
export const commentHook = { showComment: (key: string, id: string) => jump(key, id) }

// ---- The pages of the menu panel

const panel = $('menuPanel')
type Page = 'info' | 'share' | 'feedback' | 'export'
const TITLES: Record<Page, string> = { info: 'Project info', share: 'Share', feedback: 'Feedback', export: 'Export project' }
/** The page the panel shows, or null for the menu. */
let page: Page | null = null

/** Turn the panel to a page; null turns it back to the menu. */
export function showPage(p: Page | null) {
  const was = page
  page = p
  panel.classList.toggle('paged', !!p)
  $('menuPage').hidden = !p
  if (!p) return put(was ? $(was === 'export' ? 'exportProject' : `${was}Menu`) : panel.querySelector('.item'))
  panel.scrollTop = 0 // the menu may be scrolled: a page starts at its heading
  $('menuPageTitle').textContent = TITLES[p]
  typed = null
  infoSaid = ''
  if (p === 'export') renderExport()
  else renderPage()
  if (pageOpen()) loadShared()
  put($('menuPageBack'))
}
$('menuPageBack').addEventListener('click', () => showPage(null))
/** Share or Feedback is open: the pages with a list of their own. */
const pageOpen = () => (page === 'share' || page === 'feedback') && !panel.hidden

// The open page reads its list again when the tab gets focus and every 10 seconds: a comment that came in shows.
const refresh = whileOpen(pageOpen, () => { loadShared() })
setInterval(refresh, SHARE_REFRESH_MS)
addEventListener('focus', refresh)
// Export's prompt too: its link may have ended while the tab was away.
addEventListener('focus', whileOpen(() => page === 'export' && !panel.hidden, promptAgain))

/** The role and budget being chosen, kept when the page draws again. */
const making = { role: 'comment', cap: '20' }
const when = (at: string) => new Date(at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })
const thumbsOf = (list: Feedback[]) => {
  const up = list.filter((f) => f.kind === 'thumb' && f.up).length, down = list.filter((f) => f.kind === 'thumb' && !f.up).length
  return up + down ? `👍 ${up} · 👎 ${down}` : ''
}
const mockTitle = (key: string, title: string) => { const e = state.entries.get(key); return e?.versions.length ? labelOf(e) : title || 'A deleted mock' }

/** The Info row for a mock: its thumbs (its comments are listed apart). */
export function screenFeedback(key: string): [string, string][] {
  const t = thumbsOf(feedbackOf().filter((f) => f.screen === key))
  return t ? [['Thumbs', t]] : []
}

/** A trip in one line: "Ana: Home → Nights → Settings, 1 dead click (Export)". */
export const tripLine = (t: Trip) => `${t.name}: ${t.screens.join(' → ') || 'nothing yet'}${t.dead.length ? `, ${t.dead.length} dead click${t.dead.length === 1 ? '' : 's'} (${t.dead.join(', ')})` : ''}`

/** Export's page for the open project. */
const renderExport = () => keepPlace(() => $('menuPageBody'), () => $('menuPageBody').replaceChildren(...exportPage(state.app!)))

/** The open page, drawn from what is known now; Export's stays as it opened, until another project opens (`renderInfo`). */
export function renderPage() {
  if (!page || page === 'export') return
  if (page === 'info') return renderInfo()
  keepPlace(() => $('menuPageBody'), () => $('menuPageBody').replaceChildren(...page === 'share' ? sharePage() : feedbackPage()))
}

/** The name being typed, until it is saved or the page is left; what the page said last. */
let typed: string | null = null, infoSaid = ''

/** Project info: the name in a field, the prompt with Copy, the facts. Called at every draw: it is drawn again only when it
 *  says something new (a mock just drawn), and the field stays as it is, so nobody loses the place while typing.
 *  Export's page is made again when another project is open. */
export function renderInfo() {
  if ((page !== 'info' && page !== 'export') || panel.hidden) return
  const app = state.app, key = screenKey(app ?? '', null), home = state.entries.get(key)
  if (!app || state.tour || !home?.versions.length) return closeMenus()
  if (page === 'export') { if (exportApp() !== app) renderExport(); return }
  const name = projectName(home, app), facts = projectFacts([...state.entries.values()], key, modelLabel)
  const now = JSON.stringify([app, name, facts])
  if (now === infoSaid) return
  if (infoSaid && JSON.parse(infoSaid)[0] !== app) typed = null
  infoSaid = now
  const words = el('div', 'words', sentenceOf(app))
  const give: HTMLButtonElement = button('Copy', 'Copy the prompt', () => copyPrompt(words, give))
  const list = el('dl', 'info', el('dt', '', 'Prompt'), el('dd', '', words, give), ...facts.flatMap(([k, v]) => [el('dt', '', k), el('dd', '', v)]))
  const body = $('menuPageBody'), field = body.querySelector<HTMLInputElement>('.info-name input')
  if (!field) return body.replaceChildren(nameForm(name), list)
  if (typed == null) field.value = name
  keepPlace(() => body, () => body.querySelector('dl')!.replaceWith(list))
}

function nameForm(name: string): HTMLElement {
  const field = el('input'), save = el('button', 'primary', 'Save')
  field.value = name
  field.addEventListener('input', () => { typed = field.value })
  save.title = 'Save the name'
  const form = el('form', 'info-name', el('label', '', 'Name', field), save)
  form.addEventListener('submit', (e) => { e.preventDefault(); saveName(field) })
  return form
}

/** The name as typed is the project's from now on, everywhere it shows; one refused stays in the field. */
async function saveName(field: HTMLInputElement) {
  const app = state.app, text = field.value, wrong = nameWrong(text)
  if (wrong) { put(field); return hint(wrong) }
  if (!app) return
  showError(null)
  const res = await post('/api/name', { app, name: cleanName(text) }).catch(() => null)
  const map = await res?.json().catch(() => null)
  if (!res?.ok || !map?.entries) return failed('rename the project', new Said(whyNot(res, map)))
  const home = (map.entries as CacheEntry[]).find((e) => e.key === screenKey(app, null))
  renamed(app, projectName(home, app))
  if (app === state.app) {
    if (field.value === text) { typed = null; infoSaid = '' } // else more was typed since
    applyMap(map)
  }
  hint('Name saved.')
}

/** Copy a prompt that shows on the page, `said` once it is; where the clipboard is refused, its words are selected. True when copied. */
export async function copyPrompt(words: HTMLElement, by: HTMLButtonElement, said = 'Prompt copied.'): Promise<boolean> {
  const done = () => { hint(said, { ms: said.length > 30 ? 8000 : undefined }); flash(by, 'Copied ✓'); return true }
  if (await toClipboard(words.textContent!)) return done()
  getSelection()?.selectAllChildren(words)
  if (document.execCommand?.('copy')) return done()
  hint('Select the prompt and copy it.')
  return false
}

/** Share: make a link, then the links. */
function sharePage(): HTMLElement[] {
  const s = mine()
  const role = el('select', 'pick')
  role.id = 'shareRole'
  const can = el('label', '', 'People with the link can')
  can.htmlFor = role.id
  for (const [id, [name]] of Object.entries(ROLES)) if (id !== 'edit' || mayShareEdit()) role.add(new Option(name, id))
  role.value = making.role
  const what = el('small', '')
  const say = () => { what.textContent = ROLES[role.value as Share['role']]?.[1] ?? '' }
  say()
  role.addEventListener('change', say)
  const cap = el('input')
  Object.assign(cap, { type: 'number', min: '1', max: '1000', value: making.cap, title: 'How many new mocks and changes this link may ask for: they cost your credits' })
  const capRow = el('label', 'share-cap', 'Budget: ', cap, ' new mocks and changes')
  capRow.hidden = role.value !== 'edit'
  role.addEventListener('change', () => { making.role = role.value; capRow.hidden = role.value !== 'edit' })
  cap.addEventListener('input', () => { making.cap = cap.value })
  const make = button('Make a link', 'Make a new link and copy it', () => makeLink(role.value, Number(cap.value)), 'primary')
  const sheet = way() === 'share'
  const links = (s?.shares ?? []).map((x) => {
    const field = el('input', 'share-url')
    field.setAttribute('aria-label', `The link to ${ROLES[x.role][0].toLowerCase()}`)
    const give: HTMLButtonElement = button(sheet ? 'Share' : 'Copy', sheet ? 'Send the link' : 'Copy the link', () => copy(x.url, give, field))
    return el('li', 'share-link', el('b', '', ROLES[x.role][0]), `, made ${dayOf(x.createdAt)}, opened ${x.opens}×${x.cap ? `, ${x.used} of ${x.cap} used` : ''}`,
      field, give, button('Revoke', 'This link stops working', () => revoke(x.token)))
  })
  links.forEach((li, i) => Object.assign(li.querySelector('input')!, { value: s!.shares[i]!.url, readOnly: true }))
  return [el('div', '', 'Send a link to this project. Nobody needs an account to open it.'), el('h4', '', can), role, what, capRow, make,
    el('h4', '', 'Links you made'), links.length ? el('ul', 'share-links', ...links) : el('div', 'none', 'No links yet.')]
}

/** Feedback: by mock, the mock with the newest first; the closing answers and the trips after. */
function feedbackPage(): HTMLElement[] {
  const s = mine()
  const all = (s?.feedback ?? []).filter((f) => f.kind !== 'gone')
  const groups = new Map<string, Feedback[]>()
  for (const f of [...all].reverse()) if (f.kind !== 'done') groups.set(f.screen, [...groups.get(f.screen) ?? [], f])
  const done = all.filter((f) => f.kind === 'done').reverse()
  const parts = (f: Feedback) => [el('span', '', f.text ?? ''), el('small', '', `${byLine(f)}${f.resolved ? ' · Resolved' : ''}`)]
  const said = (f: Feedback) => el('li', f.resolved ? 'resolved' : '', ...parts(f))
  // A comment on a drawn mock is a button to it; one on a deleted mock stays a plain line.
  const comment = (f: Feedback) => {
    if (!state.entries.get(f.screen)?.versions.length) return said(f)
    const b = button('', 'Show this comment on its mock', () => showOnMock(f.screen, f.id), 'jump')
    b.append(...parts(f))
    return el('li', f.resolved ? 'resolved' : '', b)
  }
  const feedback = [...groups].flatMap(([key, list]) => [
    el('h4', '', mockTitle(key, list[0]!.title), thumbsOf(list) ? el('small', '', `  ${thumbsOf(list)}`) : ''),
    el('ul', 'feedback', ...list.filter((f) => f.kind !== 'thumb').map(comment)),
  ])
  const trips = (s?.trips ?? []).slice().reverse()
  return [
    ...feedback.length ? feedback : [el('p', 'none', 'Nothing yet. Send a comment link to a reviewer.')],
    ...done.length ? [el('h4', '', 'Would you use this?'), el('ul', 'feedback', ...done.map(said))] : [],
    ...trips.length ? [el('h4', '', 'Trips'), el('ul', 'feedback', ...trips.map((t) => el('li', '', tripLine(t), el('small', '', ` ${when(t.at)}`))))] : [],
  ]
}

/** A comment chosen in Feedback: the panel closes, its mock is current, and the cards show the comment. */
function showOnMock(key: string, id: string) {
  closeMenus()
  setCurrent(key)
  commentHook.showComment(key, id)
}

async function makeLink(role: string, cap: number) {
  showError(null)
  const res = await post('/api/share', { app: state.app, role, cap, theme: state.theme }).catch(() => null)
  if (!res?.ok) return showError(`Could not make the link: ${whyNot(res, await res?.json().catch(() => null))}`)
  const made = oneOf(EVENTS['make-link'].role, role)
  if (made) count('make-link', { role: made })
  // No share sheet here: after the wait for the server a phone refuses it. The clipboard if allowed; else the new
  // link's field, once its row is drawn, is selected to copy by hand.
  const url = (await res.json()).url
  const copied = await toClipboard(url)
  await loadShared()
  if (copied) return hint('Link made and copied.')
  const field = [...$('menuPageBody').querySelectorAll<HTMLInputElement>('input.share-url')].find((x) => x.value === url)
  field?.focus()
  field?.select()
  hint(field ? 'Link made: it is selected below, copy it.' : 'Link made: it is in the list below.')
}

async function revoke(token: string) {
  if (!confirm('Revoke this link? It stops working for everyone who has it.')) return
  const res = await post('/api/unshare', { token }).catch(() => null)
  // No such link any more (revoked in another tab, or pressed twice): that is what was asked for.
  showError(res?.ok || res?.status === 404 ? null : `Could not revoke the link: ${(await res?.json().catch(() => null))?.error ?? 'no answer'}`)
  loadShared()
}

/** How Copy hands a link over here: a phone with a share sheet gets the sheet. */
const way = () => copyWay(navigator, matchMedia('(pointer: coarse)').matches)

/** Copy a link, and show it worked: the button says *Copied* for a moment, and the hint *Link copied.* On a phone with
 * a share sheet the sheet opens instead. Where the clipboard is refused, the link is selected in its field to copy. */
const toClipboard = async (url: string) => !!navigator.clipboard && await navigator.clipboard.writeText(url).then(() => true, () => false)

async function copy(url: string, by: HTMLButtonElement, field: HTMLInputElement) {
  const done = () => {
    hint('Link copied.')
    flash(by, 'Copied ✓')
  }
  if (way() === 'share') {
    try { return void await navigator.share({ url }) } catch (e) { if ((e as Error)?.name === 'AbortError') return }
  }
  if (await toClipboard(url)) return done()
  field.focus()
  field.select()
  if (document.execCommand?.('copy')) return done()
  hint('Select the link and copy it.')
}

/** While the first Home is drawn there is nothing to tell of the project yet, nor to export: false, and a hint says to wait. */
function homeDrawn(): boolean {
  if (state.app && state.entries.get(screenKey(state.app, null))?.versions.length) return true
  closeMenus()
  hint()
  return false
}
/** Project info is everyone's, visitors too. */
$('infoMenu').addEventListener('click', () => { if (homeDrawn()) showPage('info') })
$('exportProject').addEventListener('click', () => {
  if (!homeDrawn()) return
  if (needsAccount('export', () => { openMenu(); showPage('export') })) return closeMenus()
  showPage('export')
})
/** Share… and Feedback in the menu turn the panel to their page; one who registers first lands on it after. */
for (const [id, p] of [['shareMenu', 'share'], ['feedbackMenu', 'feedback']] as const) $(id).addEventListener('click', () => {
  if (needsAccount('share', () => { openMenu(); showPage(p) })) return closeMenus()
  showPage(p)
})
