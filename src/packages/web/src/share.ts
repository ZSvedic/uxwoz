// Sharing: a link per role (view, comment, edit), the player's map, feedback and trips, the edit link's
// cap, and the owner's gate (UXWOZ_OWNER). server.ts registers it with `sharing(...)` and `guard(...)`.

import { CHARS, HOME_NAME, appFits, canonicalAction, normalizePrompt, projectName, screenTree, sentenceOf, type CacheEntry, type Feedback, type ScreenCache, type Share, type Trip } from '@uxwoz/core'
import { bodyOf } from './body.ts'
import type { Desks } from './desks.ts'
import { testLink, type Gate } from './public.ts'
import { isTour } from './tour.ts'

/** How many comments and trips a mockup keeps (the oldest go; the thumbs and answers sent before XWZ096 stay), the most screens and dead clicks
 * a trip keeps, the longest text, an edit link's default cap. */
export const SHARE_KEEP = 500
export const TRIP_KEEP = 50
export const FEEDBACK_CHARS = 1000
export const EDIT_CAP = 20
/** The themes a project's links can show in: the ids of server.ts's THEMES. Mockup, the first, is the default. */
export const SHARE_THEMES = ['mockup', 'clean']
/** A theme a body names, if it is one of them. */
const themeOf = (v: unknown) => (SHARE_THEMES.includes(String(v)) ? String(v) : undefined)
const ROLES = ['view', 'comment', 'edit'] as const
/** The routes an edit link may not use: the share links themselves, the handout, resolving feedback, the project's name, deleting the whole mockup, the backup, the admin's. */
const OWNER_ONLY = new Set(['/api/share', '/api/handout', '/api/shares', '/api/share-theme', '/api/unshare', '/api/feedback', '/api/name', '/api/delete-app', '/api/backup', '/api/admin'])
/** The routes that call a model when an edit link uses them (a new screen only when it is not in the cache). */
const PAID = new Set(['/api/screen', '/api/revise'])
/** What each route works on: an edit link's request must name it (`?app`, or the body's `app` or `key`). */
const NAMES: Record<string, '?app' | 'app' | 'key'> = {
  '/api/map': '?app', '/api/export': '?app', '/api/screen': 'app', '/api/box': 'app', '/api/name': 'app', '/api/revise': 'key', '/api/undo': 'key', '/api/delete': 'key',
}

type Api = (run: (b: any, req: Request) => Response | Promise<Response>) => (req: Request) => Promise<Response>
type Route = any
const json = (data: unknown, status = 200) => Response.json(data, { status })
const fail = (error: string, status = 400) => json({ error }, status)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
/** A body's `app` (`scopeOf` checked its length). */
const appOf = (b: any) => (typeof b?.app === 'string' ? b.app.trim() : '')
const hex = (bytes: number) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
/** Where the owner's pages hide in this process: made new at each start, never sent to a browser. */
const PAGE_SECRET = hex(16)
const token = () => hex(16)
const VISITOR = /^[a-f0-9]{8,40}$/
/** Keep the newest `SHARE_KEEP` of a list's items in the `same` group. */
function capped<T>(list: T[], same: (x: T) => boolean = () => true) {
  const mine = list.filter(same)
  if (mine.length <= SHARE_KEEP) return
  const drop = new Set(mine.slice(0, mine.length - SHARE_KEEP))
  list.splice(0, list.length, ...list.filter((x) => !drop.has(x)))
}
const titleOf = (e: CacheEntry) => e.versions.at(-1)?.name || e.name || HOME_NAME
/** A request's host as the browser sent it: `X-Forwarded-Host` when a proxy sets it (its first value), else the Host header, else the URL's. */
export const hostOf = (req: Request) => req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || (req.headers.get('host') ?? new URL(req.url).host)
/** A request's public origin behind a proxy that ends HTTPS: the forwarded scheme (its first value), else the URL's; the Host header. */
export function publicOrigin(req: Request) {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || new URL(req.url).protocol.slice(0, -1)
  return `${proto}://${hostOf(req)}`
}

/** The player's mockup: the drawn screens' versions showing and their tree parents; nothing else. */
export function playerMap(cache: ScreenCache, root: string) {
  const all = cache.map(root).entries.filter((e) => e.versions.length)
  const tree = screenTree(all)
  return {
    root,
    screens: all.map((e) => {
      const v = e.versions.at(-1)!
      return { key: e.key, name: e.name ?? HOME_NAME, title: titleOf(e), html: v.html, device: v.device, parent: tree.get(e.key)?.parent ?? null }
    }),
  }
}

/** The player's page as a dead link shows it: no stage, the strip says UXWoz, the note and its way to the site. */
export const deadHtml = (html: string) => html
  .replace('id="stage"', 'id="stage" hidden')
  .replace('<b id="name">Loading…</b>', '<b id="name">UXWoz</b>')
  .replace(/<div id="note" class="note" hidden><\/div>/, '<div id="note" class="note"><p>This link does not work any more.</p><a href="/">Go to UXWoz</a></div>')

/** Every answer at a share link's address stays out of search engines. */
const SHARED = { 'X-Robots-Tag': 'noindex' }
/** The app's page as an edit link shows it: it names no other page as the main one, which would speak against its noindex. */
const noCanonical = (html: string) => html.replace(/<link rel="canonical"[^>]*>\n?/, '')

/** `pub`: the public's gate (public mode): a request without the owner's cookie goes through it onto its person's desk. */
export function sharing(desks: Desks, api: Api, pages: { app: Route; player: Route }, owner = process.env.UXWOZ_OWNER, pub?: Gate) {
  const linkOf = (req: Request, s: Share) => ({ ...s, url: `${publicOrigin(req)}/s/${s.token}` })
  /** A share link's desk, mockup and link, from the token in the path. */
  const found = (req: Request & { params?: Record<string, string> }) => desks.whose(req.params?.token ?? '')
  /** The cache of the desk the request works on (`wrap` has checked there is one). */
  const cacheOf = (req: Request) => desks.of(req)!.cache
  const isOwner = (req: Request) => !owner || req.headers.get('cookie')?.split(/;\s*/).includes(`uxwoz_owner=${owner}`)
  /** Proxy one of our own pages (the app or the player), so a link keeps its own address; from this server itself, never from the request's Host. */
  const page = (server: { port?: number }, path: string) => fetch(`http://127.0.0.1:${server.port}${path}`)
  /** A dead link's page: the player's, read once, already saying *This link does not work any more.* with a way to the
   * site, its stage never shown. */
  let dead: Promise<string> | null = null
  const deadPage = (server: { port?: number }) => (dead ??= page(server, '/_player').then((r) => r.text()).then((html) => deadHtml(html))
    .catch((e) => { dead = null; throw e }))
  /** Visitors write often: save each person's file at most once a second. */
  const saving = new WeakMap<ScreenCache, ReturnType<typeof setTimeout>>()
  const saveSoon = (cache: ScreenCache) => { if (!saving.has(cache)) saving.set(cache, setTimeout(() => { saving.delete(cache); cache.save() }, 1000)) }

  /** The link of a visitor's request: it must work, and a view link only views. */
  const linkFor = (req: Request) => {
    const f = found(req as Request & { params?: Record<string, string> })
    return !f ? fail('This link does not work any more.', 404) : f.share.role === 'view' ? fail('This link can only view.', 403) : f
  }
  /** A visitor's feedback or trip: a working comment link, and a name (nothing is stored about a nameless visitor). */
  const visitor = (run: (b: any, root: string, who: { visitor: string; name: string }, cache: ScreenCache) => Response) => api((b, req) => {
    const f = linkFor(req)
    if (f instanceof Response) return f
    const name = str(b?.name, 60)
    if (!name) return fail('Type your name first.')
    return run(b, f.root, { visitor: VISITOR.test(String(b?.visitor)) ? String(b.visitor) : 'unknown', name }, f.desk.cache)
  })

  const routes: Record<string, Route> = {
    '/_app': pages.app,
    '/_player': pages.player,
    '/s/:token': (req: Request & { params: Record<string, string> }, server: { port?: number }) => {
      const f = found(req)
      if (!f) return deadPage(server).then((html) => new Response(html, { status: 404, headers: { ...SHARED, 'Content-Type': 'text/html;charset=utf-8' } }))
      const html = async (path: string, change: (html: string) => string) => {
        const r = await page(server, path)
        return new Response(change(await r.text()), { status: r.status, headers: { ...SHARED, 'Content-Type': r.headers.get('content-type') ?? 'text/html;charset=utf-8' } })
      }
      if (f.share.role === 'edit') return html('/_app', noCanonical)
      // Crawlers ignore a relative og:image: give it this link's own origin, as linkOf does.
      const origin = publicOrigin(req)
      return html('/_player', (h) => h.replace('content="/og.png"', `content="${origin}/og.png"`))
    },
    '/api/s/:token/map': (req: Request & { params: Record<string, string> }) => {
      const f = found(req)
      if (!f) return fail('This link does not work any more.', 404)
      // Counted in memory; the next save keeps it (a GET never writes the file).
      f.share.opens++
      const c = f.desk.cache
      return json({ role: f.share.role, app: sentenceOf(c.get(f.root)?.app ?? f.root), name: projectName(c.get(f.root), f.root), theme: c.sharedOf(f.root).theme ?? SHARE_THEMES[0], ...playerMap(c, f.root) })
    },
    '/api/s/:token/feedback': { POST: visitor((b, root, who, cache) => {
      const list = cache.ownShared(root).feedback
      // One of their own comments, by its id: new words, or gone. What the owner resolved stays as it was.
      // Deleted already, and the answer was lost: deleted.
      if (b?.remove === true && list.some((x) => x.id === b.id && x.visitor === who.visitor && x.kind === 'gone')) return json({ ok: true })
      const mine = b?.id == null ? null : list.find((x) => x.id === b.id && x.visitor === who.visitor && VISITOR.test(x.visitor) && (x.kind === 'comment' || x.kind === 'dead'))
      if (b?.id != null && !mine) return fail('This comment is not there any more.', 404)
      if (mine?.resolved) return fail('The owner resolved this comment, so it stays as it is', 409)
      if (mine && b.remove === true) {
        // Its place stays, without its words or name: the comments after it keep their numbers.
        list[list.indexOf(mine)] = { id: mine.id, at: mine.at, visitor: mine.visitor, name: '', screen: mine.screen, title: '', kind: 'gone' }
        saveSoon(cache)
        return json({ ok: true })
      }
      // A page from before XWZ096, still open, sends thumbs and answers.
      if (!mine && b?.kind !== 'comment') return fail('Please reload the page.')
      const text = typeof b?.text === 'string' ? b.text.trim() : ''
      if (text.length > FEEDBACK_CHARS) return fail(`a text must be at most ${FEEDBACK_CHARS} characters`)
      if (!text) return fail('write something first')
      if (mine) {
        mine.text = text
        saveSoon(cache)
        return json({ ok: true })
      }
      const screen = cache.get(String(b?.screen ?? ''))
      if (!screen || normalizePrompt(screen.app) !== root) return fail('no such mock', 404)
      const about = str(b?.about, 120), tag = str(b?.tag, 20), label = str(b?.label, 80)
      const nth = Number.isInteger(b?.nth) && b.nth >= 0 && b.nth <= 999 ? b.nth as number : undefined
      const f: Feedback = { id: hex(8), at: new Date().toISOString(), ...who, screen: screen.key, title: titleOf(screen), kind: 'comment', text,
        ...(about && { about }), ...(about && /^[a-z][a-z0-9]*$/.test(tag) && { tag }), ...(about && nth != null && { nth }),
        ...(label && { label }) }
      list.push(f)
      capped(list, (x) => x.kind === 'comment' || x.kind === 'gone')
      saveSoon(cache)
      return json({ ok: true, id: f.id, at: f.at })
    }),
    // A visitor's own feedback, to show again on reload; never another visitor's.
    GET: (req: Request) => {
      const f = linkFor(req)
      if (f instanceof Response) return f
      const v = new URL(req.url).searchParams.get('visitor') ?? ''
      return json({ feedback: VISITOR.test(v) ? f.desk.cache.sharedOf(f.root).feedback.filter((x) => x.visitor === v) : [] })
    } },
    '/api/s/:token/trip': { POST: visitor((b, root, who, cache) => {
      const id = VISITOR.test(String(b?.id)) ? String(b.id) : null
      if (!id) return fail('a trip needs its id')
      const names = (v: unknown) => (Array.isArray(v) ? v.slice(0, TRIP_KEEP).map((x) => str(x, 80)).filter(Boolean) : [])
      const trips = cache.ownShared(root).trips
      const old = trips.findIndex((t) => t.id === id)
      const t: Trip = { id, ...who, at: old >= 0 ? trips[old]!.at : new Date().toISOString(), screens: names(b?.screens), dead: names(b?.dead) }
      if (old >= 0) trips[old] = t
      else trips.push(t)
      capped(trips)
      saveSoon(cache)
      return json({ ok: true })
    }) },
    '/api/share': { POST: api((b, req) => {
      const cache = cacheOf(req), app = appOf(b), role = b?.role
      if (!cache.get(normalizePrompt(app))?.versions.length) return fail('no such project, or its Home is not drawn yet', 404)
      if (!ROLES.includes(role)) return fail('role must be view, comment or edit')
      const cap = role === 'edit' ? Math.max(1, Math.min(1000, Math.round(Number(b?.cap) || EDIT_CAP))) : undefined
      const s: Share = { token: token(), role, createdAt: new Date().toISOString(), ...(cap && { cap }), used: 0, opens: 0 }
      const own = cache.ownShared(app)
      own.shares.push(s)
      const theme = themeOf(b?.theme)
      if (theme) own.theme = theme
      cache.save()
      pub?.shared(s.token, desks.of(req)!.id)
      return json(linkOf(req, s))
    }) },
    '/api/shares': (req: Request) => {
      const app = new URL(req.url).searchParams.get('app')?.trim() ?? ''
      const s = cacheOf(req).sharedOf(app)
      return json({ shares: s.shares.map((x) => linkOf(req, x)), feedback: s.feedback, trips: s.trips, theme: s.theme ?? SHARE_THEMES[0] })
    },
    // The theme the owner works in now, for every link of the project; nothing is stored for a project with no links.
    '/api/share-theme': { POST: api((b, req) => {
      const cache = cacheOf(req), app = appOf(b), theme = themeOf(b?.theme)
      if (!theme) return fail(`theme must be ${SHARE_THEMES.join(' or ')}`)
      if (!cache.sharedOf(app).shares.length) return json({ ok: true })
      const own = cache.ownShared(app)
      if (own.theme !== theme) { own.theme = theme; cache.save() }
      return json({ ok: true })
    }) },
    '/api/feedback': { POST: api((b, req) => {
      const cache = cacheOf(req), f = cache.sharedOf(appOf(b)).feedback.find((x) => x.id === b?.id && x.kind !== 'gone')
      if (!f) return fail('no such feedback', 404)
      if (b?.resolved) f.resolved = new Date().toISOString()
      else delete f.resolved
      cache.save()
      return json({ ok: true })
    }) },
    '/api/unshare': { POST: api((b, req) => {
      const cache = cacheOf(req), f = cache.share(String(b?.token ?? ''))
      if (!f) return fail('no such link', 404)
      const list = cache.ownShared(f.root).shares
      list.splice(list.indexOf(f.share), 1)
      cache.save()
      pub?.unshared([f.share.token])
      return json({ ok: true })
    }) },
  }

  /**
   * What a request names, and its body: the project of its `?app=` and of its body's `app`, `key` and `from` (a click's
   * mock, or null), each on its own (`roots`), the mocks (`keys`), which are there (`has`), and whether one of the three is no string (`odd`).
   * A Response when one is too long.
   */
  async function scopeOf(req: Request): Promise<{ b: any; roots: string[]; keys: string[]; has: Set<string>; odd: boolean } | Response> {
    const q = new URL(req.url).searchParams.get('app')
    const b = req.method === 'POST' ? await bodyOf(req) ?? null : null
    const sent = (k: string): unknown => (b != null && typeof b === 'object' && Object.hasOwn(b, k) ? b[k] : undefined)
    const text = (v: unknown) => (typeof v === 'string' ? v : '')
    const app = sent('app'), key = sent('key'), from = sent('from') ?? undefined
    if ([text(q), text(app)].some((v) => !appFits(v))) return fail(`app must be 1-${CHARS.app} characters`)
    if ([text(key), text(from)].some((v) => v.length > CHARS.key)) return fail(`a mock's key must be at most ${CHARS.key} characters`)
    if (text(sent('action')).trim().length > CHARS.action) return fail(`action must be at most ${CHARS.action} characters`)
    const isText = (v: unknown): v is string => typeof v === 'string'
    const keys = [key, from].filter(isText)
    const has = new Set([isText(q) && '?app', isText(app) && 'app', isText(key) && 'key'].filter(isText))
    return { b, keys, has, roots: [...[q, app].filter(isText).map(normalizePrompt), ...keys.map((k) => k.split(' » ')[0]!)], odd: [app, key, from].some((v) => v !== undefined && !isText(v)) }
  }

  /** Whether a request makes a model work: a new screen (not a cache hit) or a revise. */
  function costs(path: string, b: any, cache: ScreenCache): boolean {
    if (path === '/api/screen') return !cache.find(typeof b?.app === 'string' ? b.app : '', canonicalAction(typeof b?.action === 'string' ? b.action : null))
    return PAID.has(path)
  }

  /**
   * An /api route as the owner (cookie, or no UXWOZ_OWNER) on the sender's desk, or through an edit link
   * on its desk, for its mockup, within its cap.
   */
  const wrap = (path: string, run: (req: Request) => Response | Promise<Response>) => async (req: Request) => {
    // The tour is read through /api/tour only: no route reads or changes it as a mockup.
    const scope = await scopeOf(req)
    if (scope instanceof Response) return scope
    if (scope.roots.some(isTour)) return fail('The tour cannot be changed.', 404)
    const t = req.headers.get('x-uxwoz-share')
    if (!t && scope.odd) return fail('app, key and from must be text')
    if (!t && pub && !pub.isOwner(req)) return pub.route(path, req, run, (b, cache) => costs(path, b, cache))
    if (!t) {
      if (!isOwner(req)) return fail('This UXWoz is private.', 401)
      const desk = desks.of(req)
      if (!desk) return fail('Who sent this is not known.', 400)
      desk.draw.settle(path, req, scope.b)
      return run(req)
    }
    const f = desks.whose(t)
    if (!f || f.share.role !== 'edit') return fail('This link does not work any more.', 403)
    const cache = f.desk.cache
    desks.bind(req, f.desk)
    if (OWNER_ONLY.has(path)) return fail('Only the owner can do this.', 403)
    if (path === '/api/apps') return json({ apps: cache.apps().filter((a) => normalizePrompt(a.app) === f.root) })
    // It names what its route works on, and every project and mock it names is the link's own; a mock's entry says so too.
    const own = f.root !== '' && (!NAMES[path] || scope.has.has(NAMES[path]!)) && scope.roots.every((r) => r === f.root) && scope.keys.every((k) => normalizePrompt(cache.get(k)?.app ?? f.root) === f.root)
    if (scope.odd || !own) return fail('This link opens one project only.', 403)
    // Deleting the first screen deletes the mockup, its links and its feedback: only the owner may.
    if (path === '/api/delete' && scope.b?.key === f.root) return fail('Only the owner can delete the whole project.', 403)
    // A request a recording answers calls no model: it takes no unit.
    const paid = costs(path, scope.b, cache) && !f.desk.draw.replayed(path, scope.b)
    if (paid && f.share.used >= (f.share.cap ?? EDIT_CAP)) return fail('This link\'s budget is used up.', 429)
    // Counted before the call, so two at once cannot both pass the cap; given back when refused.
    if (paid) f.share.used++
    const res = await run(req)
    if (paid && !res.ok) f.share.used--
    if (paid) cache.save()
    return res
  }

  const closed = () => new Response(pub ? 'Only the owner can open this.' : 'This UXWoz is private.', { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  /** Every /api route but the visitors' goes through `wrap`; with UXWOZ_OWNER set, `/`, `/m/…` and `/design` ask for the owner's cookie. */
  function guard<R extends string>(all: Bun.Serve.Routes<unknown, R>): Bun.Serve.Routes<unknown, R> {
    const out: Record<string, Route> = { ...all, ...routes }
    for (const [path, r] of Object.entries(out)) {
      if (!path.startsWith('/api/') || path.startsWith('/api/s/')) continue
      out[path] = typeof r === 'function' ? wrap(path, r) : Object.fromEntries(Object.entries(r).map(([m, f]) => [m, wrap(path, f as any)]))
    }
    // The app's page at `/` and at a mockup's address (`/m/…`): the secret's redirect keeps the path.
    if (owner) for (const p of Object.keys(out).filter((p) => p === '/' || p.startsWith('/m/') || p === '/tour' || p.startsWith('/tour/'))) out[p] = (req: Request, server: { port?: number }) => {
      const u = new URL(req.url), secret = u.searchParams.get('owner')
      const https = publicOrigin(req).startsWith('https:')
      if (secret === owner) return new Response(null, { status: 302, headers: { Location: u.pathname, 'Set-Cookie': `uxwoz_owner=${owner}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${https ? '; Secure' : ''}` } })
      return isOwner(req) || pub ? page(server, '/_app') : closed()
    }
    // The design sheet and the admin's page are the owner's too. Each page moves to a path with a secret made for this
    // process (a route cannot serve a page only to some requests), so only this server's own fetch finds it.
    for (const p of ['/design', '/admin']) {
      if (!owner || !out[p]) continue
      const hidden = `/_${p.slice(1)}-${PAGE_SECRET}`
      out[hidden] = out[p]
      out[p] = (req: Request, server: { port?: number }) => isOwner(req) ? page(server, hidden) : closed()
    }
    // Any page opened with `?test`: that browser is counted no more (public.ts).
    if (pub) for (const [path, r] of Object.entries(out)) if (!path.startsWith('/api/') && typeof r === 'function')
      out[path] = (req: Request, server: { port?: number }) => testLink(req) ?? r(req, server)
    return out as Bun.Serve.Routes<unknown, R>
  }

  return { guard }
}

