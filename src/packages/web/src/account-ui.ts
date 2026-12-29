// The public's account (spec/behavior.md, The public): first in the menu, the live hint's words, and the account card over the dimmed
// canvas. What the line and the card show follows from `me` (GET /api/me)
// and why the card opened, in functions with no DOM (bun test runs them). The page hands in what it needs from the
// other modules at `initAccount`, so nothing here imports them (only analytics.ts, focus.ts and plain.ts, which import nothing); the DOM is touched only inside functions.

import { normalizePrompt, sentenceOf } from '@uxwoz/core/keys'
import { count, isRole } from './analytics.ts'
import { keepPlace, put } from './focus.ts'
import { whyNot } from './plain.ts'

/** GET /api/me (spec/public.md, Routes). */
export interface Me {
  role: 'owner' | 'user' | 'visitor' | 'new'
  email?: string
  /** The free credit left, in USD. */
  left?: number
  allowance?: number
  /** A visitor's: the free credit a new account adds, in USD. */
  more?: number
  request?: { at: number; answer?: string }
  paused?: boolean
  may?: { share: boolean; exportZip: boolean }
}
/** Why the card opened: a live design refused (`allowance`, `address`, `guests`), Register, Share or Export, Ask for more. */
export type Why = 'allowance' | 'address' | 'guests' | 'register' | 'share' | 'export' | 'ask'
/**
 * Where the sign-in is: the email, the code sent, verified into a new account; or a request for more seen waiting; or
 * Delete my account, asking for the email once more.
 */
export type CardStep = 'email' | 'code' | 'thanks' | 'asked' | 'delete'

/** What a new account adds, in USD, when /api/me does not say. */
export const MORE = 0.5
/** Dollars as the page shows them: two decimals, rounded down to the cent, so it never shows more than there is. */
export const usd = (n: number) => `$${(Math.floor(Math.round(Math.max(0, n) * 1e6) / 1e4) / 100).toFixed(2)}`
const FREE = 'Register, it is free'
const LEADS: Record<Why, (more: number) => string> = {
  allowance: (n) => `You have used your free credit. Register ${usd(n) === usd(0) ? 'to share or export' : `for ${usd(n)} more`}.`,
  address: () => 'This network has used today\'s free credit. Register to carry on.',
  guests: () => 'Today\'s free credit for guests is used up. Register to carry on.',
  register: () => FREE,
  share: () => 'Register to share a project.',
  export: () => 'Register to export it.',
  ask: () => FREE,
}
/** What an account gives, but what the first line for `why` has said already. */
function getsOf(why: Why, more: number): Get[] {
  if (why === 'allowance' && usd(more) === usd(0)) return []
  const share: Get = { icon: '🔗', text: 'Share your mocks with a link and get comments' }
  const zip: Get = { icon: '⇩', text: `Export ${why === 'share' ? 'your mocks' : 'them'} for your coding agent` }
  const credit: Get = { icon: '👤', text: `${usd(more)} more free credit` }
  return [...why === 'share' ? [] : [share], ...why === 'export' ? [] : [zip], ...why === 'allowance' || usd(more) === usd(0) ? [] : [credit]]
}

/** A line of what an account gives. */
export interface Get { icon: string; text: string }

export interface CardView {
  lead: string
  /** What an account gives, a line each, under the lead. */
  gets: Get[]
  /** The one field, if any, with its label (shown above it) and what it holds. */
  field: { kind: 'email' | 'code' | 'note' | 'confirm'; label?: string; placeholder: string } | null
  /** The primary button. */
  send: string | null
  /** The line under it; `privacy` links to /privacy. */
  note: string | null
  privacy: boolean
  /** *Send a new one*, under the code. */
  again: boolean
  /** **Cancel**, under Delete. */
  cancel: boolean
}

const view = (lead: string, rest: Partial<CardView> = {}): CardView => ({ lead, gets: [], field: null, send: null, note: null, privacy: false, again: false, cancel: false, ...rest })

/** The thanks after a sign-up: the balance the new account has. */
export const thanksOf = (left: number) => `Thanks. You now have ${usd(left)}.`

/** The hint after signing in to an account that existed, as on a second device. */
export const SIGNED_IN = 'You are signed in. Your projects are in the menu.'

/** A request for more that waits for its answer. */
const waits = (me: Me | null) => !!me?.request && !me.request.answer

/** What the card shows for `me`, given why it opened and where the sign-in is. */
export function cardOf(me: Me, why: Why, step: CardStep, email: string): CardView {
  if (step === 'delete') return view('Delete your account? Its projects and its links go at once, for good. Type your email once more.', { field: { kind: 'confirm', placeholder: 'Your email' }, send: 'Delete', cancel: true })
  if (step === 'thanks') return view(thanksOf(me.left ?? 0))
  if (me.role === 'user') {
    // Opened for a visitor (or by the hint's old Register), who signed in meanwhile in another tab: no credit was refused.
    if (why !== 'allowance' && why !== 'ask') return view('You are signed in.')
    if (waits(me)) return view('Asked. The answer comes by email.')
    // The answer came while the card was open: the credit there is now, or the form again.
    if (step === 'asked' && me.request?.answer === 'approved') return view(`You now have ${usd(me.left ?? 0)}.`)
    return view('You have used your free credit.', { field: { kind: 'note', label: 'What are you building?', placeholder: 'e.g. a booking app for my dog walking business' }, send: 'Ask for more' })
  }
  // The email's hyphens are shown as non-breaking ones, so the line never breaks inside the address.
  if (step === 'code') return view(`We sent a code to ${email.replaceAll('-', '\u2011')}.`, { field: { kind: 'code', placeholder: 'Six digits' }, send: 'Verify', again: true })
  const more = me.more ?? MORE
  // Registering and signing in are one thing: a friend on a second device looks for the other word.
  return view(LEADS[why](more), { gets: getsOf(why, more), field: { kind: 'email', placeholder: 'you@example.com' }, send: 'Send the code',
    note: 'No password: we email you a six-digit code. Have an account? The same email signs you in.', privacy: true })
}

/** A model as /api/config lists it; the public's carry `mockUsd` (what one mock is taken to cost) and maybe a note. */
export interface ModelOption { id: string; label: string; mockUsd?: number; note?: string }
/** The heading over the public's models in New project's Model select. */
export const MODELS_HEAD = 'Stronger models cost more a mock'

/** How many mocks `dollars` pay for at `mockUsd` each, rounded down (in micro-dollars, so 1 / 0.008 is 125). */
export const mocksOf = (dollars: number, mockUsd: number) => Math.max(0, Math.floor(Math.round(dollars * 1e6) / Math.round(mockUsd * 1e6)))

/** A line of the Model select: the name, then for the public its note and the mocks $1 pays for; it never changes. */
export function modelLineOf(m: ModelOption): string {
  if (m.mockUsd == null) return m.label
  return `${m.label} · ${m.note ? `${m.note} · ` : ''}${mocksOf(1, m.mockUsd)} mocks per $1`
}

/** The account's line shows at all: the public app, for anyone but the owner. */
export const shows = (me: Me | null, isPublic: boolean) => isPublic && !!me && me.role !== 'owner'

export type Row = { kind: 'text' | 'email' | 'register' | 'ask' | 'signout' | 'delete'; text: string }

/**
 * The account in the menu, top to bottom: a visitor's one line (the free credit, and Register or sign in, short enough for one line); a registered user's
 * email, the free credit, Ask for more (when it no longer pays for a mock with the chosen model's `mockUsd`, while no
 * request waits for its answer), Sign out and Delete. Those last two are for the menu's end (`atEnd`), the rest is first in it.
 */
export function lineOf(me: Me, mockUsd = 0.008): Row[] {
  const left = me.left ?? 0, credit = `${usd(left)} free credit`
  if (me.role !== 'user') return [{ kind: 'register', text: `👤 ${usd(left)} free · Register or sign in` }]
  return [
    { kind: 'email', text: `👤 ${me.email ?? ''}` },
    { kind: 'text', text: credit },
    ...mocksOf(left, mockUsd) === 0 && !waits(me) ? [{ kind: 'ask', text: 'Ask for more' } as Row] : [],
    { kind: 'signout', text: 'Sign out' },
    { kind: 'delete', text: 'Delete my account…' },
  ]
}

export const atEnd = (r: Row) => r.kind === 'signout' || r.kind === 'delete'

/** What a refused request leads to: the card (and why), the red pill with the server's words, or nothing of ours. */
export function refusalOf(status: number, body: { error?: string; reason?: string } | null): { card: Why } | { pill: string } | null {
  const r = body?.reason
  if (status === 402 && (r === 'allowance' || r === 'address' || r === 'guests')) return { card: r }
  if (status === 402 && (r === 'paused' || r === 'blocked')) return { pill: body!.error ?? 'Live designs are paused for now. The examples still work.' }
  if (status === 403 && r === 'register') return { card: 'register' }
  return null
}

/**
 * A side of an A OR B the meter refused (its message speaks of free credit): the button under the words, Register
 * for a visitor or Ask for more for a registered user, and why the card opens.
 */
export function sideOf(message: string, me: Me | null): { text: string; why: Why } | null {
  if (!me || me.role === 'owner' || !/free credit/i.test(message)) return null
  if (me.role === 'user') return { text: 'Ask for more', why: 'ask' }
  return { text: 'Register', why: /guests/i.test(message) ? 'guests' : /network/i.test(message) ? 'address' : 'allowance' }
}

/** Every key of ours (`uxwoz:`) in a storage, removed, but `uxwoz:arrived`: this browser's arrival is counted once. */
export function forget(s: Pick<Storage, 'length' | 'key' | 'removeItem'>) {
  const ours = Array.from({ length: s.length }, (_, i) => s.key(i)).filter((k): k is string => !!k?.startsWith('uxwoz:') && k !== 'uxwoz:arrived')
  for (const k of ours) s.removeItem(k)
}

/** The one hint (spec/behavior.md, The public): a model drew this design, so it cost some free credit. */
export const LIVE_HINT = 'This design was drawn fresh for you, so it used some of your free credit.'
export interface HintView {
  text: string
  /** A visitor's: **Register**, a button that opens the account card, and the words after it. */
  register?: { button: string; rest: string }
}
/** The hint for `me`; `own`: in a project of the person's own, not deep in an example. */
export function hintOf(me: Me | null, own: boolean): HintView {
  if (me?.role === 'user') return { text: LIVE_HINT }
  return { text: own ? 'Your first own mock used some of your free credit.' : LIVE_HINT, register: { button: 'Register', rest: 'to share or export it.' } }
}
/** The hint in one piece, for a screen reader. */
export const hintWords = (h: HintView) => (h.register ? `${h.text} ${h.register.button} ${h.register.rest}` : h.text)
/** A key that only moves the keyboard's place, or waits for another key: the hint stays, so Tab reaches its Register. */
export const movesOnly = (key: string) => ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(key)

/** What each of the card's sends checks, whatever field shows: Send the code and *Send a new one* (on the code step)
 *  the email typed before, Verify the code, Ask for more the note, Delete the email typed again. */
export type Send = 'signin' | 'verify' | 'ask' | 'delete'
export const CHECKS: Record<Send, 'email' | 'code' | 'note' | 'confirm'> = { signin: 'email', verify: 'code', ask: 'note', delete: 'confirm' }
/** A send's words when what it sends is empty or not right; '' when it may go. */
export const sendWords = (send: Send, typed: Record<'email' | 'code' | 'note' | 'confirm', string>) => fieldWords(CHECKS[send], typed[CHECKS[send]])

/** The longest sentence the server takes. The box takes more, so a long paste is whole and Draw it says so. */
export const PROMPT_CHARS = 2000
/** The words for a field left empty or not right (New project's box, the account card's field); '' when it may go. */
export function fieldWords(kind: 'prompt' | 'email' | 'code' | 'note' | 'confirm', value: string): string {
  const v = value.trim()
  if (kind === 'prompt') return !v ? 'Type what your product does first, or pick an example.' : v.length > PROMPT_CHARS ? 'That is over 2,000 characters: make it shorter.' : ''
  if (kind === 'email' || kind === 'confirm') return !v ? 'Type your email first.' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'That email does not look right.'
  if (kind === 'code') return /^\d{6}$/.test(v) ? '' : v ? 'The code is six digits.' : 'Type the six-digit code from the email.'
  return v ? '' : 'Say in a line what you are building.'
}
/** The code field after a key or a paste that left the caret at `caret`: its spaces and dashes dropped, then what was
 *  just put in cut so that six characters stay, and where the caret goes. (A maxLength on the field would cut a paste
 *  before they are dropped.) */
export function codeOf(typed: string, caret = typed.length): { code: string; caret: number } {
  const clean = (s: string) => s.replace(/[\s\p{Pd}]/gu, '')
  const after = clean(typed.slice(caret)).slice(0, 6), before = clean(typed.slice(0, caret)).slice(0, 6 - after.length)
  return { code: before + after, caret: before.length }
}
/**
 * The hint's record in this browser (`uxwoz:hint`) after `event`: a live design brings it ('due', on show) until the
 * visitor's next click or key (`act`) ends it for good ('done'); a browser first seen with a project of the person's
 * own in Recent (`veteran`, see `ownBefore`) never shows it. A page that starts (`start`) ends one left on show: the next
 * live design is no longer the first.
 */
export function liveHint(was: string | null, event: 'start' | 'live' | 'act' | 'veteran'): string | null {
  if (event === 'act' || event === 'start') return was === 'due' ? 'done' : was
  return was ?? (event === 'live' ? 'due' : 'done')
}

/** Recent (`apps`) holds more than examples: those are free, so they teach nothing about credit. */
export const ownBefore = (apps: string[], examples: string[]) => apps.some((a) => !examples.some((e) => normalizePrompt(e) === normalizePrompt(sentenceOf(a))))

// ---- The page

export interface AccountDeps {
  post: (url: string, body: object) => Promise<Response>
  showError: (msg: string | null) => void
  closeMenus: () => void
  /** A code verified: what the meter refused may be drawn now. */
  /** Recent and the open project follow the account, then the refused request is sent again (not waited for). */
  signedUp: () => Promise<void>
  /** The card closed by Esc, a press outside or Cancel, or the thanks that left by itself. */
  dismissed: () => void
  /** /api/me says another role than before (or its first): the open Share page offers what this person may make. */
  roleChanged: () => void
  /** A brief hint (net.ts). */
  say: (text: string) => void
}
/** What to do once signed in, when the card opened for it (Share, Export): it runs at once, the card closed, with the
 *  thanks a new account was told (a hint of its own may say it again, so it is not lost). */
let after: ((thanks: string) => void) | null = null

let deps: AccountDeps | null = null
let isPublic = false
/** The page was opened by an edit link: the owner pays, so nothing here is about this person's credit. */
let editLink = false
let me: Me | null = null
/** The models /api/config listed, for the Model select's words. */
let models: ModelOption[] = []
/** The card's own state, kept while it is closed: why it opened, the step, what was typed, the last error. */
const card = { why: 'register' as Why, step: 'email' as CardStep, email: '', code: '', note: '', confirm: '', error: '' }
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
/** The email and a code on its way also outlive a reload of this tab. */
const KEPT = 'uxwoz:signin'
/** The address's hash after Delete my account. */
export const DELETED = '#deleted'
/** How long the thanks stays before it leaves by itself. */
export const THANKS_MS = 3000
function keep() {
  try { sessionStorage.setItem(KEPT, JSON.stringify({ email: card.email, code: card.step === 'code' })) } catch { /* private mode */ }
}

/** Start once the config is known: `me` loads; private mode shows none of it. */
export function initAccount(d: AccountDeps, cfg: { public?: boolean; models: ModelOption[]; editLink?: boolean }) {
  deps = d
  editLink = !!cfg.editLink
  isPublic = !!cfg.public
  models = cfg.models
  if (!isPublic) return
  // The first step of the count, once per browser.
  try {
    if (!localStorage.getItem('uxwoz:arrived')) {
      localStorage.setItem('uxwoz:arrived', '1')
      fetch('/api/step', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'arrived' }) }).catch(() => {})
    }
  } catch { /* no storage: not counted */ }
  // The account was deleted on the page before this one: say so once, and clean the address.
  if (location.hash === DELETED) {
    history.replaceState(null, '', location.pathname + location.search)
    d.say('Your account is deleted.')
  }
  try {
    const k = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null')
    if (typeof k?.email === 'string') Object.assign(card, { email: k.email, step: k.code ? 'code' : 'email' })
  } catch { /* none kept */ }
  const form = $<HTMLFormElement>('account')
  // Our words for an empty or wrong field (`fieldWords`), not the browser's bubble that stops the form without one.
  form.noValidate = true
  form.addEventListener('submit', (e) => { e.preventDefault(); send() })
  $('accountField').addEventListener('input', (e) => {
    const f = e.target as HTMLInputElement, k = fieldKind()
    if (k === 'code') {
      const { code, caret } = codeOf(f.value, f.selectionStart ?? undefined)
      // Written back only when it changed: that moves the caret to the end.
      if (f.value !== code) { f.value = code; f.setSelectionRange(caret, caret) }
    }
    if (k) card[k] = f.value
  })
  $('accountClose').addEventListener('click', () => dismiss())
  $('accountAgain').addEventListener('click', () => { if (card.step === 'delete') dismiss(); else signIn() })
  // The free credit, read again when the tab comes back (the owner may have given more).
  addEventListener('focus', () => loadMe())
  addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Escape' && !form.hidden) dismiss() })
  document.addEventListener('pointerdown', (e) => {
    const t = e.target as Element
    if (!form.hidden && !form.contains(t) && !t.closest?.('.account-line, .dim')) dismiss()
  })
  first = loadMe()
}
/** The first answer of /api/me, or none: until then nobody knows what this person may do. */
let first: Promise<void> | undefined
export const whoKnown = async () => { await first }

/** GET /api/me again, then the line. */
export async function loadMe() {
  if (!isPublic) return
  const res = await fetch('/api/me').catch(() => null)
  if (res?.ok) setMe(await res.json())
}

/** A live design here is paid from this person's free credit: the public's (a visitor or a user), not by an edit link. */
export const paysHere = () => shows(me, isPublic) && !editLink
/** The hint after a live design, for the person /api/me last said. */
export const liveWords = (own: boolean) => hintOf(me, own)

/** Whether Share offers an Edit link: on the public app the server makes one for the site's owner only. */
export const offersEdit = (who: Me | null, publicApp: boolean) => !publicApp || who?.role === 'owner'
export const mayShareEdit = () => offersEdit(me, isPublic)

/** Whether this person must sign in before `what`: the menu's items for it carry a 🔒. */
export const locked = (what: 'share' | 'export') => shows(me, isPublic) && !(what === 'share' ? me!.may?.share : me!.may?.exportZip)
const LOCKS: [string, 'share' | 'export'][] = [['shareMenu', 'share'], ['feedbackMenu', 'share'], ['exportProject', 'export']]

/** A 🔒 after each menu item that needs signing in first. */
function renderLocks() {
  for (const [id, what] of LOCKS) {
    const b = document.getElementById(id), on = locked(what)
    if (!b) continue
    b.querySelector('.lock')?.remove()
    if (on) b.append(Object.assign(document.createElement('span'), { className: 'lock', textContent: ' 🔒', title: 'Sign in first' }))
    b.setAttribute('aria-label', `${b.getAttribute('aria-label')!.replace(' (sign in first)', '')}${on ? ' (sign in first)' : ''}`)
  }
}

function setMe(m: Me) {
  // Asked, and the card may be open: it says what came of it (`cardOf`).
  if (waits(me) && card.step === 'email') card.step = 'asked'
  const before = me?.role
  me = m
  isRole(m.role)
  // The card said a visitor's credit was used up; the account signed in to in another tab has its own.
  if (before && before !== 'user' && m.role === 'user' && card.why === 'allowance' && mocksOf(m.left ?? 0, chosen()?.mockUsd ?? 0.008)) card.why = 'register'
  renderModels()
  renderAccountLine()
  renderLocks()
  if (shows(me, isPublic) && !$('account').hidden) renderCard()
  if (m.role !== before) deps!.roleChanged()
}

/** The chosen model's, as the config listed it. */
const chosen = () => models.find((m) => m.id === $<HTMLSelectElement>('model').value)

/** The Model select's lines (menu.ts fills it): for the public, the mocks $1 pays for with each model. */
function renderModels() {
  for (const o of $<HTMLSelectElement>('model').options) {
    const m = models.find((x) => x.id === o.value)
    if (m) o.text = shows(me, isPublic) ? modelLineOf(m) : m.label
  }
}

/** The account in the menu (menu.ts), first in it and at its end (`atEnd`), built again whenever `me` changes. */
export function renderAccountLine() {
  const rows = paysHere() ? lineOf(me!, chosen()?.mockUsd) : []
  const run: Partial<Record<Row['kind'], () => void>> = {
    register: () => openCard('register'),
    ask: () => openCard('ask'),
    signout: () => leave('/api/signout', {}),
    delete: () => { card.confirm = ''; openCard('ask', 'delete') },
  }
  const row = (r: Row) => {
    if (!run[r.kind]) return Object.assign(document.createElement('p'), { textContent: r.text, title: r.text, className: `line ${r.kind}` })
    const b = Object.assign(document.createElement('button'), { className: 'item', type: 'button', textContent: r.text })
    b.addEventListener('click', () => { deps!.closeMenus(); run[r.kind]!() })
    return b
  }
  for (const [id, end] of [['accountLine', false], ['accountEnd', true]] as const) {
    const box = $(id), mine = rows.filter((r) => atEnd(r) === end)
    box.hidden = !mine.length
    keepPlace(() => box, () => box.replaceChildren(...mine.map(row)))
  }
}

/** Sign out: then the page starts again with no mockup open. */
async function leave(url: string, body: object) {
  const res = await deps!.post(url, body).catch(() => null)
  if (!res?.ok) return deps!.showError(await words(res))
  try { for (const k of ['uxwoz:app', 'uxwoz:first']) localStorage.setItem(k, ''); forget(sessionStorage) } catch { /* private mode */ }
  location.replace('/') // the start page, not a mockup's address the next person does not have
}

/** The account card's Delete: the account goes, and with it everything this browser kept of ours. */
function deleteAccount() {
  if (wrong('delete')) return
  return call('/api/delete-account', { email: card.confirm.trim() }, () => {
    $('account').hidden = true // so nothing is kept again before the reload
    try { forget(localStorage); forget(sessionStorage) } catch { /* private mode */ }
    // A new start page that says it happened (`DELETED`); a change of hash alone would load no page.
    history.replaceState(null, '', `/${DELETED}`)
    location.reload()
  })
}

/** This person's own free credit is used up (not the network's, nor the guests' day). */
const limitHit = () => count('limit-hit', { who: me?.role === 'user' ? 'user' : 'visitor' })

/** The button under a side the meter refused (`sideOf`), if any. */
export function sideAct(message: string): { text: string; run: () => void } | undefined {
  const s = isPublic ? sideOf(message, me) : null
  return s ? { text: s.text, run: () => { if (/^Your free credit/.test(message)) limitHit(); openCard(s.why) } } : undefined
}

/** A thing that needs an account: true (and the card opens) when this person may not do it yet; `then` runs once they
 *  have signed in from that card, so Share opens Share. */
export function needsAccount(what: 'share' | 'export', then?: (thanks: string) => void): boolean {
  if (!locked(what)) return false
  openCard(what)
  after = then ?? null
  return true
}

/**
 * A refused request (net.ts, cards.ts): the card opens, or the red pill says the server's words alone, and `me`
 * loads again. True when it was handled here.
 */
export function refused(status: number, body: { error?: string; reason?: string } | null): boolean {
  if (!isPublic) return false
  if (status === 401) loadMe()
  const r = refusalOf(status, body)
  if (!r) return false
  loadMe()
  if ('pill' in r) deps!.showError(r.pill)
  else {
    if (r.card === 'allowance') limitHit()
    openCard(r.card)
  }
  return true
}

export function openCard(why: Why, step?: CardStep) {
  after = null
  if (step) card.step = step
  else if (card.step === 'thanks' || card.step === 'asked' || card.step === 'delete') card.step = 'email'
  card.why = why
  card.error = ''
  $('account').hidden = false
  renderCard()
}

export const closeCard = () => {
  $('account').hidden = true
  if (card.step === 'delete') card.step = 'email'
}

/** Closed by ✕, Esc or a press outside: closed for good, so a code asked for is forgotten and the card starts again
 *  at the email (still filled in) next time. */
function dismiss() {
  if (card.step === 'code') { card.step = 'email'; card.code = ''; keep() }
  closeCard()
  deps!.dismissed()
}

const fieldKind = () => (me ? cardOf(me, card.why, card.step, card.email).field?.kind ?? null : null)

/** What `send` sends, when empty or wrong (`sendWords`): the words shown in the card, the field focused. True when so. */
function wrong(send: Send): boolean {
  card.error = sendWords(send, card)
  if (!card.error) return false
  renderCard()
  $('accountField').focus()
  return true
}

function renderCard() {
  if (!me) return
  const v = cardOf(me, card.why, card.step, card.email)
  $('accountLead').replaceChildren(v.field?.kind === 'email' ? Object.assign(document.createElement('b'), { textContent: v.lead }) : v.lead)
  $('accountGets').hidden = !v.gets.length
  $('accountGets').replaceChildren(...v.gets.map((g) => {
    const li = document.createElement('li'), icon = Object.assign(document.createElement('span'), { textContent: g.icon, ariaHidden: 'true' })
    li.append(icon, ` ${g.text}`)
    return li
  }))
  const f = $<HTMLInputElement>('accountField'), label = $('accountLabel')
  f.hidden = !v.field
  label.hidden = !v.field?.label
  label.textContent = v.field?.label ?? ''
  if (v.field) {
    const k = v.field.kind
    Object.assign(f, { type: k === 'email' || k === 'confirm' ? 'email' : 'text', placeholder: v.field.placeholder, value: card[k], maxLength: k === 'note' ? 500 : 200 })
    f.inputMode = k === 'code' ? 'numeric' : k === 'email' || k === 'confirm' ? 'email' : 'text'
    f.setAttribute('aria-label', v.field.label ?? (k === 'code' ? 'The six-digit code' : 'Your email'))
    f.autocomplete = k === 'email' ? 'email' : k === 'code' ? 'one-time-code' : 'off'
  }
  const s = $<HTMLButtonElement>('accountSend')
  s.hidden = !v.send
  s.textContent = v.send ?? ''
  $('accountNote').hidden = !v.note
  $('accountNoteText').textContent = v.note ?? ''
  $('accountAgain').hidden = !v.again && !v.cancel
  $('accountAgain').textContent = v.cancel ? 'Cancel' : 'Send a new one'
  $('accountError').textContent = card.error
  $('accountError').hidden = !card.error
  if (v.field) f.focus()
  else put($('accountClose'))
  keep()
}

/** The card's button, or Enter in its field. */
function send() {
  const k = fieldKind()
  if (k === 'email') return signIn()
  if (k === 'code') return verify()
  if (k === 'note') return ask()
  if (k === 'confirm') return deleteAccount()
}

/** The server's words for a refusal, else ours. */
async function words(res: Response | null): Promise<string> {
  const b = await res?.json().catch(() => null)
  return b?.error ?? `Could not do this: ${whyNot(res, b)}.`
}

async function call(url: string, body: object, ok: (res: Response) => unknown | Promise<unknown>) {
  const s = $<HTMLButtonElement>('accountSend')
  s.disabled = true
  const res = await deps!.post(url, body).catch(() => null)
  s.disabled = false
  card.error = res?.ok ? '' : await words(res)
  if (res?.ok) await ok(res)
  if (!$('account').hidden) renderCard()
}

function signIn() {
  if (wrong('signin')) return
  const email = card.email.trim()
  return call('/api/signin', { email }, () => { card.step = 'code'; card.code = ''; count('ask-code') })
}

function verify() {
  if (wrong('verify')) return
  return call('/api/verify', { email: card.email.trim(), code: card.code.trim() }, async (res) => {
    const { me: m, created } = await res.json() as { me: Me; created?: true }
    card.code = ''
    count('signed-in', { new: created ? 'yes' : 'no' })
    // A new account has its credit at once and says so; one that existed takes the visitor's mockups.
    card.step = created ? 'thanks' : 'email'
    keep()
    setMe(m)
    // The card opened for Share or Export: that goes on at once, the thanks a brief hint.
    const next = after
    after = null
    if (next) {
      const thanks = created ? thanksOf(m.left ?? 0) : ''
      if (thanks) deps!.say(thanks)
      card.step = 'email'
      closeCard()
      await deps!.signedUp() // the open project may have a new id
      return next(thanks)
    }
    if (card.step === 'email') { closeCard(); deps!.say(SIGNED_IN) }
    else setTimeout(() => { if (card.step === 'thanks' && !$('account').hidden) dismiss() }, THANKS_MS)
    void deps!.signedUp()
  })
}

function ask() {
  if (wrong('ask')) return
  return call('/api/ask', { note: card.note.trim() }, () => { me!.request = { at: Date.now() }; card.note = ''; count('ask-more'); return loadMe() })
}
