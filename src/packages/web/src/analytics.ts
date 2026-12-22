// Counts of visits, sent to our own Umami (spec/behavior.md, Visit counts; spec/public.md, What the counts send).
// Our addresses and titles are private (a share link's token, a project's ID, a mock's name), so what is sent is built
// by `clean` from the lists in this file: nothing the page holds is passed on, and what is on no list is not sent. Umami's
// own automatic counting is off, and `clean` runs a second time inside its script. Counting never breaks the page:
// blocked, slow or failing, nothing is thrown and nothing changes. No imports, no DOM until it is called (tested).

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
export const PAGES: readonly string[] = ['/', ...TOUR_MOCKS.map((n) => `/tour/${n}`), '/tour/rules', '/project', '/project/rules', '/review', '/privacy']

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

/** Another site's name from the page before, as an address with nothing after the name; none for our own pages. */
function siteOf(referrer: unknown): string | undefined {
  const u = typeof referrer === 'string' && referrer ? URL.parse(referrer) : null
  if (!u || !/^https?:$/.test(u.protocol) || !u.hostname || /(^|\.)uxwoz\.com$/.test(u.hostname)) return undefined
  return `https://${u.hostname}/`
}

/** Everything that is ever sent: no other field, and each from a list or a fixed shape. */
export interface Sent {
  website: string
  hostname: string
  url: string
  title: string
  /** The screen's size (*1512x982*): Umami tells a phone from a laptop by it. */
  screen?: string
  /** `https://<another site>/`, on the first view only. */
  referrer?: string
}

/** What is sent for what the page (or Umami's script) holds; null, and nothing is sent, when it is not all known. */
export function clean(raw: unknown): Sent | null {
  try {
    const p = raw as Record<string, unknown>
    const u = new URL(String(p.url), `https://${HOST}`)
    const url = u.hostname === HOST ? pageOf(u.pathname) : null
    if (!url) return null
    const screen = typeof p.screen === 'string' && /^\d{1,5}x\d{1,5}$/.test(p.screen) ? p.screen : undefined
    const referrer = siteOf(p.referrer)
    return { website: WEBSITE_ID, hostname: HOST, url, title: 'UXWoz', ...(screen && { screen }), ...(referrer && { referrer }) }
  } catch { return null }
}

/** The parts of a window this uses; tests pass their own. */
export interface Page {
  location: { hostname: string; pathname: string }
  document: Pick<Document, 'createElement' | 'referrer'> & { head: { append(e: Node): void } }
  screen?: { width: number; height: number }
  fetch(url: string): Promise<Response>
  umami?: { track?: (p: Sent) => unknown }
  uxwozClean?: (type: string, raw: unknown) => Sent | null
}

/** How many counts wait for the script. */
const WAITING_MAX = 50

export function counting(w: Page) {
  /** Whether this person counts: known only from /api/me, and never for the owner. */
  let who: 'unknown' | 'counts' | 'never' = 'unknown'
  let ready = false, shown: string | null = null
  let waiting: Sent[] = []
  const quietly = (run: () => void) => { try { if (w.location?.hostname === HOST && who !== 'never') run() } catch { /* the page matters, the count does not */ } }
  const stop = () => { who = 'never'; waiting = [] }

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
    /** Asks /api/me, on a page that does not ask it anyway (the player, the privacy page). */
    askRole: () => quietly(() => { w.fetch('/api/me').then((r) => (r.ok ? r.json() : null)).then((me) => isRole(me?.role)).catch(stop) }),
    /** The page shows an address: one view when the address to send is another than before. */
    viewed: () => quietly(() => {
      const page = pageOf(w.location.pathname)
      if (!page || page === shown) return
      send(shown === null ? { referrer: w.document.referrer } : {})
      shown = page
    }),
  }
}

export const { isRole, askRole, viewed } = counting(globalThis as unknown as Page)
