// Counts of visits and of what people do, sent to our own Umami (spec/behavior.md, Visit counts; spec/public.md, What the counts send).
// Our addresses and titles are private (a share link's token, a project's ID, a mock's name), so what is sent is built
// by `clean` from the lists in this file: nothing the page holds is passed on, and what is on no list is not sent. Umami's
// own automatic counting is off, and `clean` runs a second time inside its script. Counting never breaks the page:
// blocked, slow or failing, nothing is thrown and nothing changes. Only types are imported, no DOM until it is called
// (tested).

import type { ModelId } from '@uxwoz/core'
import type { Device } from '@uxwoz/core/frame'

/** Our website in Umami, and where the counts go. Neither is a secret: every visitor's browser sees both. */
export const WEBSITE_ID = '701b6c2e-fb66-4461-9cb7-9bb883e849ed'
export const COUNTS_URL = 'https://stats.uxwoz.com'
/** The one host whose visits count: not a local copy, nor somebody else's. */
export const HOST = 'app.uxwoz.com'
/** Our copy of Umami's script, served by server.ts from umami/. */
export const SCRIPT_URL = '/umami.js'

/** The tour's mocks, the files in tour/: their names are ours, so they may be sent. */
export const TOUR_MOCKS = ['home', 'this-is-bill', 'meet-woz', 'how-woz-works', 'be-like-bill'] as const
/** Every address that may be sent. */
export const PAGES: readonly string[] = ['/', ...TOUR_MOCKS.map((n) => `/tour/${n}`), '/tour/rules', '/project', '/project/rules', '/review', '/privacy', '/about']

/** The address to send for a path (one of PAGES stays itself); null for one we do not know. */
export function pageOf(path: string): string | null {
  if (PAGES.includes(path)) return path
  if (/^\/tour\/?$/.test(path)) return '/tour/home'
  if (path === '/tour/box-rules') return '/tour/rules'
  if (/^\/m\/[^/]+\/box-rules\/?$/.test(path)) return '/project/rules'
  if (/^\/m\/[^/]+(\/[^/]+)?\/?$/.test(path)) return '/project'
  if (/^\/s\/[^/]+\/?$/.test(path)) return '/review'
  return null
}

const KIND = ['example', 'own'] as const, YES_NO = ['yes', 'no'] as const, ON = ['mock', 'rules'] as const
const SIZES = ['small-phone', 'large-phone', 'laptop', 'monitor', 'phone', 'desktop'] as const satisfies readonly Device[]
const MODEL_IDS = ['gpt-6.1-terra-screens', 'gpt-6.2-sol', 'gemini-4-hydrogen', 'claude-sonnet-5.5', 'claude-haiku-5.5', 'deepseek-v4.1-flash'] as const satisfies readonly ModelId[]
/**
 * Every event, and for each of its words every value it may have: never a person's own words. A name or a value stays
 * as it is once live, or the history breaks. `example` alone may be missing (an own sentence has none).
 */
export const EVENTS = {
  'tour-end': {},
  'new-project': { from: ['tour', 'menu'] },
  'draw-home': { kind: KIND, example: ['plants', 'bill', 'recipes', 'clinic', 'invoices', 'podcast', 'words'], size: SIZES, model: MODEL_IDS },
  'draw-mock': { kind: KIND },
  'draw-failed': { what: ['home', 'mock', 'change'], why: ['too slow', 'cut off', 'refused', 'other'] },
  another: {},
  'edit-mock': { by: ['typing', 'voice'] },
  'redraw-old': {},
  undo: { on: ON },
  redo: { on: ON },
  'change-rule': { how: ['add', 'change', 'delete'] },
  'make-link': { role: ['view', 'comment', 'edit'] },
  export: { 'all drawn': YES_NO },
  'copy-prompt': { 'all drawn': YES_NO },
  'review-comment': {},
  'limit-hit': { who: ['visitor', 'user'] },
  'ask-code': {},
  'signed-in': { new: YES_NO },
  'ask-more': {},
} as const satisfies Record<string, Record<string, readonly string[]>>
export type EventName = keyof typeof EVENTS
type Lists<E extends EventName> = (typeof EVENTS)[E]
type Value<L, K extends keyof L> = L[K] extends readonly (infer V)[] ? V : never
/** An event's words: each needed but `example`. */
export type Words<E extends EventName> = { [K in Exclude<keyof Lists<E>, 'example'>]: Value<Lists<E>, K> } & { [K in Extract<keyof Lists<E>, 'example'>]?: Value<Lists<E>, K> }
export type FailedWhy = Words<'draw-failed'>['why']

/** `v` when it is on the list, typed as one of its words. */
export const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined => list.find((x) => x === v)

/** Why a design failed, from the words the page shows (drawing.ts's `plainOf`), which are not sent. */
export const whyOf = (message: string, refused: boolean): FailedWhy =>
  refused || /^Live designs are paused/.test(message) ? 'refused' : /took too long/.test(message) ? 'too slow' : /came back unfinished/.test(message) ? 'cut off' : 'other'

/** An event's name and words when all of it is on the lists, else null. */
function eventOf(name: unknown, data: unknown): { name: EventName; data?: Record<string, string> } | null {
  if (typeof name !== 'string' || !Object.hasOwn(EVENTS, name)) return null
  const lists: Record<string, readonly string[]> = EVENTS[name as EventName], given = Object.entries(data ?? {})
  if (given.some(([k, v]) => !Object.hasOwn(lists, k) || !oneOf(lists[k]!, v))) return null
  if (Object.keys(lists).some((k) => k !== 'example' && !given.some(([g]) => g === k))) return null
  return { name: name as EventName, ...(given.length && { data: Object.fromEntries(given) as Record<string, string> }) }
}

/** Another site's name from the page before, as an address with nothing after the name; none for our own pages. */
function siteOf(referrer: unknown): string | undefined {
  const u = typeof referrer === 'string' && referrer ? URL.parse(referrer) : null
  // A public site only: no IP address, no name inside somebody's own network.
  if (!u || !/^https?:$/.test(u.protocol) || !/\.[a-z][a-z0-9-]*$/.test(u.hostname) || /\.(local|localhost|internal|intranet|lan|home|corp|private|test|arpa)$/.test(u.hostname) || /(^|\.)uxwoz\.com$/.test(u.hostname)) return undefined
  return `https://${u.hostname}/`
}

/** A phone's, a tablet's, a laptop's and a desktop's screen: Umami tells the kind of device by it, the exact size stays here. */
const SCREENS = [[480, '390x844'], [1024, '820x1180'], [1920, '1440x900'], [Infinity, '1920x1080']] as const
const screenOf = (size: unknown) => {
  const width = typeof size === 'string' && /^\d{1,5}x\d{1,5}$/.test(size) ? parseInt(size) : null
  return width === null ? undefined : SCREENS.find(([under]) => width < under)![1]
}

/** Everything that is ever sent: no other field, and each from a list or a fixed shape. */
export interface Sent {
  website: string
  hostname: string
  url: string
  title: string
  /** One of SCREENS, for the kind of device. */
  screen?: string
  /** `https://<another site>/`, on the first view only. */
  referrer?: string
  /** An event's name and words, from EVENTS; none for a view. */
  name?: EventName
  data?: Record<string, string>
}

/** What is sent for what the page (or Umami's script) holds; null, and nothing is sent, when it is not all known. */
export function clean(raw: unknown): Sent | null {
  try {
    const p = raw as Record<string, unknown>
    const u = new URL(String(p.url), `https://${HOST}`)
    const url = u.hostname === HOST ? pageOf(u.pathname) : null
    if (!url) return null
    const screen = screenOf(p.screen)
    const referrer = siteOf(p.referrer)
    const event = p.name === undefined && p.data === undefined ? {} : eventOf(p.name, p.data)
    if (!event) return null
    return { website: WEBSITE_ID, hostname: HOST, url, title: 'UXWoz', ...(screen && { screen }), ...(referrer && { referrer }), ...event }
  } catch { return null }
}

/** The parts of a window this uses; tests pass their own. */
export interface Page {
  location: { hostname: string; pathname: string }
  document: Pick<Document, 'createElement' | 'referrer'> & { cookie?: string } & { head: { append(e: Node): void } }
  screen?: { width: number; height: number }
  fetch(url: string): Promise<Response>
  umami?: { track?: (p: Sent) => unknown }
  uxwozClean?: (type: string, raw: unknown) => Sent | null
}

/** How many counts wait for the script. */
const WAITING_MAX = 50

export function counting(w: Page) {
  /** Whether this person counts: known only from /api/me, and never for the owner or a test browser. */
  let who: 'unknown' | 'counts' | 'never' = 'unknown'
  let ready = false, shown: string | null = null
  let waiting: Sent[] = []
  const quietly = (run: () => void) => { try { if (w.location?.hostname === HOST && who !== 'never') run() } catch { /* the page matters, the count does not */ } }
  const stop = () => { who = 'never'; waiting = [] }
  // A browser that opened `?test` (public.ts sets the cookie) is ours: never counted.
  quietly(() => { if (/(^|;\s*)uxwoz_test=/.test(w.document.cookie ?? '')) stop() })

  /** Cleaned before it waits, so nothing private is even kept. */
  function send(more: Record<string, unknown> = {}) {
    const p = clean({ url: w.location.pathname, screen: w.screen && `${w.screen.width}x${w.screen.height}`, ...more })
    if (!p) return
    if (ready) pass(p)
    else if (waiting.length < WAITING_MAX) waiting.push(p)
  }
  /** Given whole: Umami's script adds nothing to an object. */
  const pass = (p: Sent) => { Promise.resolve(w.umami?.track?.(p)).catch(() => {}) }

  function load() {
    w.uxwozClean = (type, raw) => (type === 'event' ? clean(raw) : null)
    const s = w.document.createElement('script')
    s.async = true
    s.src = SCRIPT_URL
    for (const [k, v] of Object.entries({ 'website-id': WEBSITE_ID, 'host-url': COUNTS_URL, domains: HOST, 'auto-track': 'false', 'before-send': 'uxwozClean' })) s.setAttribute(`data-${k}`, v)
    s.onload = () => quietly(() => { ready = true; for (const p of waiting.splice(0)) pass(p) })
    s.onerror = stop
    w.document.head.append(s)
  }

  /** Who /api/me says this is: the script loads for anyone but the owner; the owner stops it for good. */
  const isRole = (role: unknown) => quietly(() => {
    if (role !== 'visitor' && role !== 'user' && role !== 'new') return stop()
    if (who === 'unknown') { who = 'counts'; load() }
  })
  return {
    isRole,
    /** Asks /api/me, on a page that does not ask it anyway (the player, the privacy page, /about). */
    askRole: () => quietly(() => { w.fetch('/api/me').then((r) => (r.ok ? r.json() : null)).then((me) => isRole(me?.role)).catch(stop) }),
    /** The page shows an address: one view when the address to send is another than before. */
    viewed: () => quietly(() => {
      const page = pageOf(w.location.pathname)
      if (!page || page === shown) return
      send(shown === null ? { referrer: w.document.referrer } : {})
      shown = page
    }),
    /** Something a person did, once it worked. */
    count: <E extends EventName>(name: E, ...words: keyof Lists<E> extends never ? [] : [Words<E>]) => quietly(() => send({ name, data: words[0] })),
  }
}

export const { isRole, askRole, viewed, count } = counting(globalThis as unknown as Page)
