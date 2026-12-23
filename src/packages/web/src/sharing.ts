// Sharing, the owner's side: the menu panel's Share page (a link per role, copy, revoke, the cap used) and its
// Feedback page (what came back, by mock; a comment shows it on its mock), with the trips. An edit link opens this app
// on one project: every API call then carries its token.

import type { Feedback, Share, Trip } from '@uxwoz/core'
import { EVENTS, count, oneOf } from './analytics.ts'
import { button, el } from './boxes.ts'
import { jump, relocate } from './comments.ts'
import { setCurrent } from './nav.ts'
import { hint, post, showError } from './net.ts'
import { whyNot } from './plain.ts'
import { draw, labelOf } from './screens.ts'
import { closeMenus } from './bar.ts'
import { locked, mayShareEdit, needsAccount, whoKnown } from './account-ui.ts'
import { openMenu } from './menu.ts'
import { keepPlace, put } from './focus.ts'
import { $, state } from './state.ts'
import { copyWay, dayOf, flash, SHARE_REFRESH_MS, whileOpen } from './pins.ts'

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

/** The project an edit link opens, and the theme its owner works in. */
export async function editLinkApp(): Promise<{ app: string; theme: string } | null> {
  const res = await fetch(`/api/s/${shareToken}/map`)
  if (!res.ok) { showError('This link does not work any more.'); return null }
  const { app, theme } = await res.json()
  return { app, theme }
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

// ---- The two pages of the menu panel

const panel = $('menuPanel')
type Page = 'share' | 'feedback'
/** The page the panel shows, or null for the menu. */
let page: Page | null = null

/** Turn the panel to a page; null turns it back to the menu. */
export function showPage(p: Page | null) {
  const was = page
  page = p
  panel.classList.toggle('paged', !!p)
  $('menuPage').hidden = !p
  if (!p) return put(was ? $(`${was}Menu`) : panel.querySelector('.item'))
  $('menuPageTitle').textContent = p === 'share' ? 'Share' : 'Feedback'
  renderPage()
  loadShared()
  put($('menuPageBack'))
}
$('menuPageBack').addEventListener('click', () => showPage(null))
const pageOpen = () => !!page && !panel.hidden

// The open page reads its list again when the tab gets focus and every 10 seconds: a comment that came in shows.
const refresh = whileOpen(pageOpen, () => { loadShared() })
setInterval(refresh, SHARE_REFRESH_MS)
addEventListener('focus', refresh)

/** The role and budget being chosen, kept when the page draws again. */
const making = { role: 'comment', cap: '20' }
const ROLE_NAMES = { view: 'View: click through', comment: 'Comment: click through and leave feedback', edit: 'Edit: change this project' }
const when = (at: string) => new Date(at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })
const thumbsOf = (list: Feedback[]) => {
  const up = list.filter((f) => f.kind === 'thumb' && f.up).length, down = list.filter((f) => f.kind === 'thumb' && !f.up).length
  return up + down ? `👍 ${up} · 👎 ${down}` : ''
}
/** One line of feedback: what was said, about which part or at which dead control (an old answer, or a comment with its label). */
const lineOf = (f: Feedback) => f.kind === 'dead' || f.label ? `At "${f.label || 'a control'}" expected: ${f.text}` : `${f.text}${f.about ? ` (about: ${f.about})` : ''}`
const mockTitle = (key: string, title: string) => { const e = state.entries.get(key); return e?.versions.length ? labelOf(e) : title || 'A deleted mock' }

/** The Info row for a mock: its thumbs (its comments are listed apart). */
export function screenFeedback(key: string): [string, string][] {
  const t = thumbsOf(feedbackOf().filter((f) => f.screen === key))
  return t ? [['Thumbs', t]] : []
}

/** A trip in one line: "Ana: Home → Nights → Settings, 1 dead click (Export)". */
export const tripLine = (t: Trip) => `${t.name}: ${t.screens.join(' → ') || 'nothing yet'}${t.dead.length ? `, ${t.dead.length} dead click${t.dead.length === 1 ? '' : 's'} (${t.dead.join(', ')})` : ''}`

/** The open page, drawn from what is known now. */
export function renderPage() {
  if (!page) return
  keepPlace(() => $('menuPageBody'), () => $('menuPageBody').replaceChildren(...page === 'share' ? sharePage() : feedbackPage()))
}

/** Share: make a link, then the links. */
function sharePage(): HTMLElement[] {
  const s = mine()
  const role = el('select', 'pick')
  role.setAttribute('aria-label', 'What the link allows')
  // The role's word in the picker, what it lets the reviewer do under it: the whole of it fits a phone.
  for (const [id, label] of Object.entries(ROLE_NAMES)) if (id !== 'edit' || mayShareEdit()) role.add(new Option(label.split(':')[0]!, id))
  role.value = making.role
  const what = el('small', '')
  const say = () => { what.textContent = ROLE_NAMES[role.value as keyof typeof ROLE_NAMES]?.split(': ')[1] ?? '' }
  say()
  role.addEventListener('change', say)
  const cap = el('input')
  Object.assign(cap, { type: 'number', min: '1', max: '1000', value: making.cap, title: 'How many new mocks and changes this link may ask for: they cost your credits' })
  const capRow = el('label', 'share-cap', 'Budget: ', cap, ' new mocks and changes')
  capRow.hidden = role.value !== 'edit'
  role.addEventListener('change', () => { making.role = role.value; capRow.hidden = role.value !== 'edit' })
  cap.addEventListener('input', () => { making.cap = cap.value })
  const make = button('Make a link', 'Make a new link with this role (it is copied)', () => makeLink(role.value, Number(cap.value)), 'primary')
  const sheet = way() === 'share'
  const links = (s?.shares ?? []).map((x) => {
    const field = el('input', 'share-url')
    field.setAttribute('aria-label', `The ${x.role} link`)
    const give: HTMLButtonElement = button(sheet ? 'Share' : 'Copy', sheet ? 'Send the link' : 'Copy the link', () => copy(x.url, give, field))
    return el('li', 'share-link', el('b', '', x.role), ` · made ${dayOf(x.createdAt)} · opened ${x.opens}×${x.cap ? ` · ${x.used} of ${x.cap} used` : ''}`,
      field, give, button('Revoke', 'This link stops working', () => revoke(x.token)))
  })
  links.forEach((li, i) => Object.assign(li.querySelector('input')!, { value: s!.shares[i]!.url, readOnly: true }))
  return [role, what, capRow, make, el('ul', 'share-links', ...links.length ? links : [el('li', 'none', 'No links yet')])]
}

/** Feedback: by mock, the mock with the newest first; the closing answers and the trips after. */
function feedbackPage(): HTMLElement[] {
  const s = mine()
  const all = s?.feedback ?? []
  const groups = new Map<string, Feedback[]>()
  for (const f of [...all].reverse()) if (f.kind !== 'done') groups.set(f.screen, [...groups.get(f.screen) ?? [], f])
  const done = all.filter((f) => f.kind === 'done').reverse()
  const parts = (f: Feedback) => [el('b', '', f.name), `: ${lineOf(f)}`, el('small', '', ` ${when(f.at)}${f.resolved ? ' · Resolved' : ''}`)]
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
  if (copied) return hint('Link made and copied')
  const field = [...$('menuPageBody').querySelectorAll<HTMLInputElement>('input.share-url')].find((x) => x.value === url)
  field?.focus()
  field?.select()
  hint(field ? 'Link made: it is selected below, copy it' : 'Link made: it is in the list below')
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

/** Copy a link, and show it worked: the button says *Copied* for a moment, and the hint *Link copied*. On a phone with
 * a share sheet the sheet opens instead. Where the clipboard is refused, the link is selected in its field to copy. */
const toClipboard = async (url: string) => !!navigator.clipboard && await navigator.clipboard.writeText(url).then(() => true, () => false)

async function copy(url: string, by: HTMLButtonElement, field: HTMLInputElement) {
  const done = () => {
    hint('Link copied')
    flash(by, 'Copied ✓')
  }
  if (way() === 'share') {
    try { return void await navigator.share({ url }) } catch (e) { if ((e as Error)?.name === 'AbortError') return }
  }
  if (await toClipboard(url)) return done()
  field.focus()
  field.select()
  if (document.execCommand?.('copy')) return done()
  hint('Select the link and copy it')
}

/** Share… and Feedback in the menu turn the panel to their page; one who registers first lands on it after. */
for (const [id, p] of [['shareMenu', 'share'], ['feedbackMenu', 'feedback']] as const) $(id).addEventListener('click', () => {
  if (needsAccount('share', () => { openMenu(); showPage(p) })) return closeMenus()
  showPage(p)
})
