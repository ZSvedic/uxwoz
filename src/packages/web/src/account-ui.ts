// The public's account (spec/behavior.md, The public): a line in the menu, and the account card over the dimmed
// canvas. What the line and the card show follows from `me` (GET /api/me)
// and why the card opened, in functions with no DOM (bun test runs them). The page hands in what it needs from the
// other modules at `initAccount`, so nothing here imports them; the DOM is touched only inside functions.

/** GET /api/me (spec/public.md, Routes). */
export interface Me {
  role: 'owner' | 'user' | 'visitor' | 'new'
  email?: string
  left?: number
  allowance?: number
  screensLeft?: number
  /** A visitor's: about how many free mocks a new account adds. */
  more?: number
  request?: { at: number; answer?: string }
  paused?: boolean
  may?: { share: boolean; exportZip: boolean }
}
/** Why the card opened: a live design refused (`allowance`, `address`, `guests`), Register, Share or Export, Ask for more. */
export type Why = 'allowance' | 'address' | 'guests' | 'register' | 'share' | 'export' | 'ask'
/**
 * Where the sign-in is: the email, the code sent, verified into a new account; or a request for more sent; or
 * Delete my account, asking for the email once more.
 */
export type CardStep = 'email' | 'code' | 'thanks' | 'asked' | 'delete'

/** What a new account adds when /api/me does not say. */
export const MORE = 21
const LEADS: Record<Why, (more: number) => string> = {
  allowance: (n) => `You have used your free mocks. Register to get about ${n} more.`,
  address: () => 'This network has used today\'s free mocks. Register to carry on.',
  guests: () => 'Today\'s free mocks for guests are used up. Register to carry on.',
  register: (n) => `Register to get about ${n} more free mocks.`,
  share: () => 'Register to share a project.',
  export: () => 'Register to export it.',
  ask: (n) => `Register to get about ${n} more free mocks.`,
}
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

export interface CardView {
  lead: string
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

const view = (lead: string, rest: Partial<CardView> = {}): CardView => ({ lead, field: null, send: null, note: null, privacy: false, again: false, cancel: false, ...rest })

/** What the card shows for `me`, given why it opened and where the sign-in is; `promised`, the screens it promised. */
export function cardOf(me: Me, why: Why, step: CardStep, email: string, promised = me.more ?? MORE): CardView {
  if (step === 'delete') return view('Delete your account? Its projects and its links go at once, for good. Type your email once more.', { field: { kind: 'confirm', placeholder: 'Your email' }, send: 'Delete', cancel: true })
  if (step === 'thanks') return view(`Thanks. You have about ${plural(promised, 'more free mock')}.`)
  if (me.role === 'user') {
    if (step === 'asked' || (me.request && !me.request.answer)) return view('Asked. The answer comes by email.')
    return view('You have used your free mocks.', { field: { kind: 'note', label: 'What are you building?', placeholder: 'e.g. a booking app for my dog walking business' }, send: 'Ask for more' })
  }
  // The email's hyphens are shown as non-breaking ones, so the line never breaks inside the address.
  if (step === 'code') return view(`We sent a code to ${email.replaceAll('-', '\u2011')}.`, { field: { kind: 'code', placeholder: 'Six digits' }, send: 'Verify', again: true })
  return view(LEADS[why](me.more ?? MORE), { field: { kind: 'email', placeholder: 'you@example.com' }, send: 'Send the code', note: 'No password: we email you a six-digit code.', privacy: true })
}

/** A model as /api/config lists it; the public's carry `mockUsd` (what one mock is taken to cost) and maybe a note. */
export interface ModelOption { id: string; label: string; mockUsd?: number; note?: string }
/** The heading over the public's models in New project's Model select. */
export const MODELS_HEAD = 'Stronger models use more free mocks'

/** How many mocks `left` dollars still pay for at `mockUsd` each, rounded down (in micro-dollars, so 0.2 / 0.008 is 25). */
export const mocksOf = (left: number, mockUsd: number) => Math.max(0, Math.floor(Math.round(left * 1e6) / Math.round(mockUsd * 1e6)))

/** A line of the Model select: the name, then for the public its note and the mocks the balance still pays for. */
export function modelLineOf(m: ModelOption, left: number | undefined): string {
  if (m.mockUsd == null || left == null) return m.label
  return `${m.label} · ${m.note ? `${m.note}, ` : ''}${plural(mocksOf(left, m.mockUsd), 'mock')} left`
}

/** The account's line shows at all: the public app, for anyone but the owner. */
export const shows = (me: Me | null, isPublic: boolean) => isPublic && !!me && me.role !== 'owner'

export type Row = { kind: 'text' | 'email' | 'register' | 'ask' | 'signout' | 'delete'; text: string }

/**
 * The account in the menu, top to bottom: a visitor's one line (the free mocks and Register); a registered user's
 * email, the mocks left (counted with the chosen model's `mockUsd`, so it agrees with the Model select), Ask for more (at none, while no request waits for its answer), Sign out and Delete.
 */
export function lineOf(me: Me, mockUsd?: number): Row[] {
  const n = mockUsd && me.left != null ? mocksOf(me.left, mockUsd) : me.screensLeft ?? 0
  const left = n > 0 ? plural(n, 'free mock') : 'No free mocks left'
  if (me.role !== 'user') return [{ kind: 'register', text: `👤 ${left} · Register` }]
  return [
    { kind: 'email', text: `👤 ${me.email ?? ''}` },
    { kind: 'text', text: n > 0 ? `${left} left` : left },
    ...n === 0 && !(me.request && !me.request.answer) ? [{ kind: 'ask', text: 'Ask for more' } as Row] : [],
    { kind: 'signout', text: 'Sign out' },
    { kind: 'delete', text: 'Delete my account…' },
  ]
}

/** What a refused request leads to: the card (and why), the red pill with the server's words, or nothing of ours. */
export function refusalOf(status: number, body: { error?: string; reason?: string } | null): { card: Why } | { pill: string } | null {
  const r = body?.reason
  if (status === 402 && (r === 'allowance' || r === 'address' || r === 'guests')) return { card: r }
  if (status === 402 && (r === 'paused' || r === 'blocked')) return { pill: body!.error ?? 'Live designs are paused for now. The examples still work.' }
  if (status === 403 && r === 'register') return { card: 'register' }
  return null
}

/**
 * A side of an A OR B the meter refused (its message speaks of free screens or mocks): the button under the words, Register
 * for a visitor or Ask for more for a registered user, and why the card opens.
 */
export function sideOf(message: string, me: Me | null): { text: string; why: Why } | null {
  if (!me || me.role === 'owner' || !/free (screens|mocks)/i.test(message)) return null
  if (me.role === 'user') return { text: 'Ask for more', why: 'ask' }
  return { text: 'Register', why: /guests/i.test(message) ? 'guests' : /network/i.test(message) ? 'address' : 'allowance' }
}

/** Every key of ours (`uxwoz:`) in a storage, removed, but `uxwoz:arrived`: this browser's arrival is counted once. */
export function forget(s: Pick<Storage, 'length' | 'key' | 'removeItem'>) {
  const ours = Array.from({ length: s.length }, (_, i) => s.key(i)).filter((k): k is string => !!k?.startsWith('uxwoz:') && k !== 'uxwoz:arrived')
  for (const k of ours) s.removeItem(k)
}

/** The one hint (spec/behavior.md, The public): a model drew this design, so it cost a free mock. */
export const LIVE_HINT = 'This design was drawn fresh for you, so it used one of your free mocks.'
/**
 * The hint's record in this browser (`uxwoz:hint`) after `event`: a live design brings it ('due', on show) until the
 * visitor's next click or key (`act`) ends it for good ('done'); a browser first seen with mockups in Recent
 * (`veteran`) never shows it.
 */
export function liveHint(was: string | null, event: 'live' | 'act' | 'veteran'): string | null {
  if (event === 'act') return was === 'due' ? 'done' : was
  return was ?? (event === 'live' ? 'due' : 'done')
}

// ---- The page

export interface AccountDeps {
  post: (url: string, body: object) => Promise<Response>
  showError: (msg: string | null) => void
  loadRecent: () => unknown
  closeMenus: () => void
  /** A code verified: what the meter refused may be drawn now. */
  signedUp: () => void
  /** The card closed by Esc, a press outside or Cancel, with no sign-up. */
  dismissed: () => void
  /** A brief hint (net.ts). */
  say: (text: string) => void
}

let deps: AccountDeps | null = null
let isPublic = false
let me: Me | null = null
/** The models /api/config listed, for the Model select's words. */
let models: ModelOption[] = []
/** The card's own state, kept while it is closed: why it opened, the step, what was typed, the last error. */
const card = { why: 'register' as Why, step: 'email' as CardStep, email: '', code: '', note: '', confirm: '', error: '', promised: MORE }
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
export function initAccount(d: AccountDeps, cfg: { public?: boolean; models: ModelOption[] }) {
  deps = d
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
  form.addEventListener('submit', (e) => { e.preventDefault(); send() })
  $('accountField').addEventListener('input', (e) => { const v = (e.target as HTMLInputElement).value; if (fieldKind()) card[fieldKind()!] = v })
  $('accountClose').addEventListener('click', () => dismiss())
  $('accountAgain').addEventListener('click', () => { if (card.step === 'delete') dismiss(); else signIn() })
  // The free mocks left, read again when the tab comes back (the owner may have given more).
  addEventListener('focus', () => loadMe())
  addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Escape' && !form.hidden) dismiss() })
  document.addEventListener('pointerdown', (e) => {
    const t = e.target as Node
    if (!form.hidden && !form.contains(t) && !$('accountLine').contains(t)) dismiss()
  })
  loadMe()
}

/** GET /api/me again, then the line. */
export async function loadMe() {
  if (!isPublic) return
  const res = await fetch('/api/me').catch(() => null)
  if (res?.ok) setMe(await res.json())
}

/** The person on this page is the public's (a visitor or a user), as /api/me last said. */
export const isPublicMe = () => shows(me, isPublic)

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
  me = m
  renderModels()
  renderAccountLine()
  renderLocks()
  if (shows(me, isPublic) && !$('account').hidden) renderCard()
}

/** The chosen model's, as the config listed it. */
const chosen = () => models.find((m) => m.id === $<HTMLSelectElement>('model').value)

/** The Model select's lines (menu.ts fills it), written again whenever `me` changes: the mocks left with each model. */
function renderModels() {
  for (const o of $<HTMLSelectElement>('model').options) {
    const m = models.find((x) => x.id === o.value)
    if (m) o.text = modelLineOf(m, shows(me, isPublic) ? me!.left : undefined)
  }
}

/** The account's line in the menu (menu.ts), built again whenever `me` changes. */
export function renderAccountLine() {
  const box = $('accountLine')
  box.hidden = !shows(me, isPublic)
  if (box.hidden) return box.replaceChildren()
  const run: Partial<Record<Row['kind'], () => void>> = {
    register: () => openCard('register'),
    ask: () => openCard('ask'),
    signout: () => leave('/api/signout', {}),
    delete: () => { card.confirm = ''; openCard('ask', 'delete') },
  }
  box.replaceChildren(...lineOf(me!, chosen()?.mockUsd).map((r) => {
    if (!run[r.kind]) return Object.assign(document.createElement('p'), { textContent: r.text, title: r.text, className: `line ${r.kind}` })
    const b = Object.assign(document.createElement('button'), { className: 'item', type: 'button', textContent: r.text })
    b.addEventListener('click', () => { deps!.closeMenus(); run[r.kind]!() })
    return b
  }))
}

/** Sign out: then the page starts again with no mockup open. */
async function leave(url: string, body: object) {
  const res = await deps!.post(url, body).catch(() => null)
  if (!res?.ok) return deps!.showError((await res?.json().catch(() => null))?.error ?? 'No answer: try again.')
  try { localStorage.setItem('uxwoz:app', ''); sessionStorage.removeItem(KEPT) } catch { /* private mode */ }
  location.replace('/') // the start page, not a mockup's address the next person does not have
}

/** The account card's Delete: the account goes, and with it everything this browser kept of ours. */
function deleteAccount() {
  if (!card.confirm.trim()) return $('accountField').focus()
  return call('/api/delete-account', { email: card.confirm.trim() }, () => {
    $('account').hidden = true // so nothing is kept again before the reload
    try { forget(localStorage); forget(sessionStorage) } catch { /* private mode */ }
    // A new start page that says it happened (`DELETED`); a change of hash alone would load no page.
    history.replaceState(null, '', `/${DELETED}`)
    location.reload()
  })
}

/** The button under a side the meter refused (`sideOf`), if any. */
export function sideAct(message: string): { text: string; run: () => void } | undefined {
  const s = isPublic ? sideOf(message, me) : null
  return s ? { text: s.text, run: () => openCard(s.why) } : undefined
}

/** A thing that needs an account: true (and the card opens) when this person may not do it yet. */
export function needsAccount(what: 'share' | 'export'): boolean {
  if (!locked(what)) return false
  openCard(what)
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
  else openCard(r.card)
  return true
}

export function openCard(why: Why, step?: CardStep) {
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

function renderCard() {
  if (!me) return
  const v = cardOf(me, card.why, card.step, card.email, card.promised)
  $('accountLead').textContent = v.lead
  const f = $<HTMLInputElement>('accountField'), label = $('accountLabel')
  f.hidden = !v.field
  label.hidden = !v.field?.label
  label.textContent = v.field?.label ?? ''
  if (v.field) {
    const k = v.field.kind
    Object.assign(f, { type: k === 'email' || k === 'confirm' ? 'email' : 'text', placeholder: v.field.placeholder, value: card[k], maxLength: k === 'code' ? 6 : k === 'note' ? 500 : 200 })
    f.inputMode = k === 'code' ? 'numeric' : k === 'email' || k === 'confirm' ? 'email' : 'text'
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

/** The server's words for a refusal, else its status. */
const words = async (res: Response | null) => (await res?.json().catch(() => null))?.error ?? (res ? `HTTP ${res.status}` : 'No answer: try again.')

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
  const email = card.email.trim()
  if (!email) return $('accountField').focus()
  return call('/api/signin', { email }, () => { card.step = 'code'; card.code = '' })
}

function verify() {
  if (!card.code.trim()) return $('accountField').focus()
  return call('/api/verify', { email: card.email.trim(), code: card.code.trim() }, async (res) => {
    const { me: m, created } = await res.json() as { me: Me; created?: true }
    card.code = ''
    // A new account has the screens the card promised at once and says so; one that existed takes the visitor's mockups.
    card.promised = me?.more ?? MORE
    card.step = created ? 'thanks' : 'email'
    keep()
    setMe(m)
    if (card.step === 'email') closeCard()
    else setTimeout(() => { if (card.step === 'thanks' && !$('account').hidden) closeCard() }, THANKS_MS)
    deps!.loadRecent()
    deps!.signedUp()
  })
}

function ask() {
  if (!card.note.trim()) return $('accountField').focus()
  return call('/api/ask', { note: card.note.trim() }, () => { card.step = 'asked'; card.note = ''; return loadMe() })
}
