// The UXWoz web server: serves the app, streams screens from the models, keeps the screen cache.
// API keys stay here; the browser only ever sees generated HTML.

import { dirname, join, resolve } from 'node:path'
import {
  CHARS, DEFAULT_DEVICE, DEFAULT_MODEL, DEVICES, LIMITS, MODELS, NAME_CHARS, OFFERED_DEVICES, ScreenCache, appFits, canonicalAction, cleanName, isDevice, nameLength, isModelId, isRetired, normalizePrompt,
  screenKey, screenRef, sentenceOf, STARTERS, startersCurrent, zip, type Io,
} from '@uxwoz/core'
import { accountRoutes, startAsks } from './account.ts'
import { aboutPicture, aboutRoute, adminRoutes, privacyRoute, privacyScript } from './admin.ts'
import { BODY_MAX, bodyOf, bounded } from './body.ts'
import { desks } from './desks.ts'
import { WORDS_TAKEN, drawing, ndjson } from './drawing.ts'
import { exportRoute } from './export.ts'
import { handouts } from './handout.ts'
import index from './index.html'
import player from './player.html'
import sheet from './design/sheet.html'
import { people, type People } from './people.ts'
import { PUBLIC_MODEL, PUBLIC_MODELS, clearCookie, gate, publicMode, publicModelOf, setCookie, tokenOf } from './public.ts'
import { hostOf, sharing } from './share.ts'
import { isTour, tourMap } from './tour.ts'

const THEMES_DIR = resolve(import.meta.dir, '../themes')
/** Theme ids and labels; the first is the default. `clean` is Pico alone, `mockup` is Pico plus mockup.css. */
const THEMES = { mockup: 'Mockup (sketch)', clean: 'Clean (Pico)' } as const
const THEME_FILES = new Set(['pico', 'mockup'])
/** Playpen Sans, Mockup's font (regular and bold; -ext: č š ž and the like), which mockup.css loads from /themes/. */
const FONT_FILES = new Set(['playpen-sans-400.woff2', 'playpen-sans-700.woff2', 'playpen-sans-400-ext.woff2', 'playpen-sans-700-ext.woff2'])

/** Umami's tracker, version 3.5.1, from https://stats.uxwoz.com/script.js on 2026-12-22. When our Umami moves to another
 *  major version: read the new script, save it under its version, and run the analytics test. */
const UMAMI_SCRIPT = resolve(import.meta.dir, '../umami/script-3.5.1.js')

/** One line of a /api/screen or /api/revise stream: one design. */
export type { ScreenEvent as DrawEvent, Revise } from './drawing.ts'

interface ServerOptions extends Io {
  port?: number
  cache?: ScreenCache
  /** Who sent a request: 'owner' (the default, always) or a person's id, whose own cache it reaches. */
  who?: (req: Request) => string
  /** Where people's cache files live, `<id>.json`; else UXWOZ_USERS_DIR, else in memory. */
  usersDir?: string
  /** How long a person's desk stays open after their last request; 10 minutes. */
  idleMs?: number
  /** Open to the public (spec/public.md); else UXWOZ_PUBLIC=1. Needs `owner`. */
  public?: boolean
  /** The owner's secret; else UXWOZ_OWNER. */
  owner?: string
  /** The people store in public mode; else one over UXWOZ_DB, else in memory. */
  people?: People
  /** The header with a visitor's address; else UXWOZ_ADDRESS_HEADER, else `x-real-ip`. */
  addressHeader?: string
}

/** The app's address in emails: UXWOZ_URL, else the public app's. */
export const APP_URL = 'https://app.uxwoz.com/'
/** The public site's pages with text of their own; a copy of UXWoz elsewhere names them too, as its pages' canonical links do. */
const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', 'about', 'privacy'].map((p) => `  <url><loc>${APP_URL}${p}</loc></url>`).join('\n')}
</urlset>
`
/** How often idle visitors are looked for (spec/public.md, What a role may do). */
export const IDLE_SWEEP_MS = 24 * 3600_000

const json = (data: unknown, status = 200) => Response.json(data, { status })
const fail = (error: string, status = 400) => json({ error }, status)

/** Every POST costs money or changes the cache, so only this app's page may send it: JSON only (no preflight is answered), no cross-site Origin.
 * The Origin's host is compared with the Host header, scheme left out: behind a proxy that ends HTTPS the page is https, the request http. */
function refuseForeign(req: Request): Response | null {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return fail('send application/json', 415)
  const origin = req.headers.get('origin')
  if (origin && URL.parse(origin)?.host !== hostOf(req)) return fail('cross-origin request refused', 403)
  if (req.headers.get('sec-fetch-site') === 'cross-site') return fail('cross-site request refused', 403)
  return null
}

/** A POST route: refuse a foreign request, then read its JSON body (null when it has none). */
const api = (run: (b: any, req: Request) => Response | Promise<Response>) => async (req: Request) => refuseForeign(req) ?? run(await bodyOf(req) ?? null, req)
const appOf = (b: any): string => (typeof b?.app === 'string' ? b.app.trim() : '')
const badApp = (app: string) => (!app || !appFits(app) ? fail(`app must be 1-${CHARS.app} characters`) : null)

export function createServer(opts: ServerOptions = {}) {
  const log = opts.log ?? ((m: string) => console.warn(m))
  const io = { fetch: opts.fetch, env: opts.env, record: opts.record, spent: opts.spent, allow: opts.allow, sleep: opts.sleep }
  const env = () => opts.env ?? process.env
  const owner = opts.owner ?? process.env.UXWOZ_OWNER
  // Public mode: a person's request passes the gate onto their own desk, and their calls are charged to them.
  const store = publicMode(opts.public ?? process.env.UXWOZ_PUBLIC === '1', owner) ? (opts.people ?? people(process.env.UXWOZ_DB ?? ':memory:')) : null
  let server: ReturnType<typeof Bun.serve> | null = null
  const pub = store ? gate({
    store, owner: owner!, desks: () => all, addressHeader: opts.addressHeader, refuse: refuseForeign,
    socket: (req) => server?.requestIP(req)?.address ?? null,
  }) : undefined
  /** A desk's Io: the owner's as given, a person's metered. */
  const ioOf = (id: string) => (pub && id !== 'owner' ? pub.io(id, io) : io)
  // Every route takes the cache and its work from the request's desk, never from here.
  const all = desks(opts.cache ?? new ScreenCache(), {
    dir: opts.usersDir ?? process.env.UXWOZ_USERS_DIR ?? null,
    who: pub ? pub.deskOf : (opts.who ?? (() => 'owner')),
    draw: (cache, id) => drawing(cache, ioOf(id), log),
    idleMs: opts.idleMs,
    ...(store && { shareOwner: (t: string) => store.shareOwner(t) }),
  })
  /** The request's desk: `guard` has refused a request without one. */
  const at = (req: Request) => { const d = all.of(req)!; return { cache: d.cache, ...d.draw } }
  /** A mockup's tokens, its share links' and its handout's, for the index to drop when the mockup goes. */
  const tokensOf = (cache: ScreenCache, app: string) => { const s = cache.sharedOf(app); return [...s.shares, ...s.handout ? [s.handout] : []].map((x) => x.token) }

  const pickers = (b: { model?: unknown; device?: unknown } | null, req: Request) => {
    const asked = b?.model ?? DEFAULT_MODEL, device = b?.device ?? DEFAULT_DEVICE
    // The public draws with the model it names when that is one of its three, else with its default (the gate refused
    // an unknown id). Through an edit link (`guard` let only a working one through) the owner pays and there is no
    // meter: the public's default, whatever it names. A tab open across a release may still send a retired model: it
    // draws with the default.
    const model = pub?.isPublic(req) ? (req.headers.get('x-uxwoz-share') ? PUBLIC_MODEL : publicModelOf(asked)) : isRetired(asked) ? DEFAULT_MODEL : asked
    if (!isModelId(model)) return fail(`unknown model ${model}`)
    if (!isDevice(device)) return fail(`unknown device ${device}`)
    return { model, device }
  }

  const { guard } = sharing(all, api, { app: index, player }, owner, pub)

  // Public mode: the account's and the admin's routes, the owner's mail of requests and the idle visitors each day.
  const appUrl = () => env().UXWOZ_URL?.trim() || APP_URL
  const mailIo: Io = { fetch: opts.fetch, env: opts.env, log }
  /** A person's cache file and desk go; the store's rows are the caller's. */
  const deleteFile = (id: string) => all.remove(id)
  /** A visitor's mockups into the account they signed in to; the share links they bring are the account's in the index. */
  const move = (from: string, to: string) => {
    const cache = all.desk(to)?.cache
    for (const app of all.move(from, to)) for (const t of cache ? tokensOf(cache, app) : []) pub!.shared(t, to)
  }
  const personOf = (req: Request) => { const w = pub!.who(req); return w.role === 'visitor' || w.role === 'user' ? store!.person(w.person.id) : null }
  const withCookie = (res: Response, token: string | null, req: Request) => {
    const headers = new Headers(res.headers)
    headers.append('Set-Cookie', token ? setCookie(token, req) : clearCookie(req))
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
  }
  /** The owner hears of open requests at once, then one email an hour at most. */
  const asks = store ? startAsks(store, { io: mailIo, appUrl }) : null
  /** Each POST of the account's routes refuses a foreign request first, as every other POST does. */
  const accounts = store ? Object.fromEntries(Object.entries(accountRoutes(store, {
    who: personOf, token: tokenOf, address: (req) => pub!.address(req), counts: (req) => pub!.counts(req), cookie: withCookie, move, deleteFile, io: mailIo, appUrl,
    asked: () => asks?.tick(),
  })).map(([path, r]) => [path, { POST: (req: Request) => refuseForeign(req) ?? r.POST(req) }])) : {}
  const admin = store ? adminRoutes(store, {
    mockups: (id) => all.peek(id)?.apps().length ?? 0, address: (req) => pub!.address(req), startersCurrent: () => startersCurrent(),
    deleteFile, io: mailIo, appUrl,
  }) : null
  const adminApi = admin ? { '/api/admin': { GET: admin['/api/admin'].GET, POST: (req: Request) => refuseForeign(req) ?? admin['/api/admin'].POST(req) } } : {}
  /** The public's own pages and routes: `/admin` and `/api/admin` get the owner's gate in share.ts. */
  const publicRoutes: Record<string, any> = admin ? { '/admin': admin['/admin'], ...accounts, ...adminApi } : {}
  /** Visitors idle for 30 days lose their file, then their rows; the rows of expired codes go too. */
  const sweepIdle = async () => {
    if (!store) return []
    store.sweepCodes()
    const gone = store.idleVisitors()
    for (const id of gone) { await deleteFile(id); store.deletePerson(id) }
    if (gone.length) log(`idle visitors deleted: ${gone.length}`)
    return gone
  }
  const idleTimer = store ? setInterval(() => void sweepIdle().catch((e) => log(`idle sweep: ${e.message}`)), IDLE_SWEEP_MS) : null
  idleTimer?.unref()

  /** The owner's backup: the cache file, or in public mode a zip of it, the database and every person's file. */
  const backup = (req: Request) => {
    const cache = at(req).cache
    const headers = (type: string, name: string) => ({ 'Content-Type': type, 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' })
    if (!store) return new Response(cache.serialize(), { headers: headers('application/json', 'screen-cache.json') })
    const files = [
      { name: 'screen-cache.json', data: cache.serialize() },
      { name: 'uxwoz.db', data: new Uint8Array(store.db.serialize()) },
      ...all.people().map((id) => ({ name: `users/${id}.json`, data: all.peek(id)!.serialize() })),
    ]
    return new Response(zip(files), { headers: headers('application/zip', 'uxwoz-backup.zip') })
  }
  server = Bun.serve({
    port: opts.port ?? Number(process.env.PORT ?? 3000),
    // Only this machine: the API spends the owner's model credits.
    hostname: process.env.UXWOZ_HOST ?? '127.0.0.1',
    // Bun closes connections idle for 10 s by default; a screen may take up to 20 s.
    idleTimeout: 30,
    // No request needs more; a bigger one is refused before it is read.
    maxRequestBodySize: BODY_MAX,
    development: process.env.NODE_ENV !== 'production',
    routes: bounded(guard({
      '/': index,
      // A mockup's address, and a screen's in it: the same page as `/`, through the same gate (share.ts).
      '/m/:mockup': index,
      '/m/:mockup/:screen': index,
      // The tour's addresses: the same page, which reads the tour from /api/tour.
      '/tour': index,
      '/tour/:name': index,
      '/api/tour': () => json(tourMap()),
      '/design': sheet,
      // Open to everyone, on a local copy too.
      '/privacy': privacyRoute,
      '/privacy.js': privacyScript,
      '/about': aboutRoute,
      '/about/:picture': aboutPicture,
      // For search engines. Share links are not blocked here: a crawler must open one to see its noindex (share.ts).
      '/robots.txt': () => new Response(`User-agent: *\nAllow: /\n\nSitemap: ${APP_URL}sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }),
      '/sitemap.xml': () => new Response(SITEMAP, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }),
      // Our copy of the script that counts visits (analytics.ts), byte for byte as our Umami serves it.
      '/umami.js': () => new Response(Bun.file(UMAMI_SCRIPT), { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } }),
      ...publicRoutes,
      // For the host's health check: open with the owner's gate on, touches nothing.
      '/healthz': () => new Response('ok', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }),
      '/og.png': () => new Response(Bun.file(join(import.meta.dir, 'design/brand/og.png')), { headers: { 'Content-Type': 'image/png' } }),
      '/og-app.png': () => new Response(Bun.file(join(import.meta.dir, 'design/brand/og-app.png')), { headers: { 'Content-Type': 'image/png' } }),
      '/themes/:name': (req) => {
        // Mockup's font: any origin may fetch it (a mock's frame has none), and it never changes.
        if (FONT_FILES.has(req.params.name)) return new Response(Bun.file(join(THEMES_DIR, req.params.name)), { headers: {
          'Content-Type': 'font/woff2', 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*',
        } })
        const name = req.params.name.replace(/\.css$/, '')
        if (!THEME_FILES.has(name)) return new Response('Not found', { status: 404 })
        return new Response(Bun.file(join(THEMES_DIR, `${name}.css`)), { headers: { 'Content-Type': 'text/css' } })
      },
      '/api/config': (req) => {
        // In public mode the public gets its three models, each with what a mock is taken to cost and its note; a
        // request with no person yet has no desk.
        const three = pub?.isPublic(req), warning = all.of(req)?.cache.warning
        const listed = (m: (typeof MODELS)[keyof typeof MODELS]) => ({ id: m.id, label: m.label, costEstimated: m.costEstimated })
        return json({
          defaultModel: three ? PUBLIC_MODEL : DEFAULT_MODEL,
          models: three ? PUBLIC_MODELS.map((p) => ({ ...listed(MODELS[p.id]), mockUsd: p.mockUsd, ...(p.note && { note: p.note }) }))
            : Object.values(MODELS).map(listed),
          themes: Object.entries(THEMES).map(([id, label]) => ({ id, label })),
          defaultTheme: 'mockup',
          devices: OFFERED_DEVICES.map((id) => ({ id, label: DEVICES[id].label, width: DEVICES[id].width })),
          defaultDevice: DEFAULT_DEVICE,
          ...(pub && { public: true, starters: STARTERS }),
          ...(warning && { warning }),
        })
      },
      '/api/me': (req) => json(pub ? pub.me(req) : { role: 'owner' }),
      '/api/step': {
        POST: api(async (b, req) => (pub ? pub.arrived(req, b) : new Response(null, { status: 204 }))),
      },
      '/api/screen': {
        POST: api(async (b, req) => {
          const app = appOf(b)
          const action = typeof b?.action === 'string' && b.action.trim() ? b.action.trim() : null
          if (badApp(app)) return badApp(app)!
          if (normalizePrompt(sentenceOf(app)).length > CHARS.normal) return fail('app is too long: use fewer characters')
          if (action && (action.length > CHARS.action || (canonicalAction(action) && !screenRef(action)))) return fail('action must be @name or @name: its one line, at most 500 characters')
          const p = pickers(b, req)
          if (p instanceof Response) return p
          const click = typeof b?.from === 'string' && b.from ? { from: b.from, label: String(b?.label ?? '').slice(0, 200) } : null
          // One drawing of a new screen at a time: a second request for it while it is drawn is refused.
          const { cache, drawingNow } = at(req), canon = canonicalAction(action)
          if (!cache.find(app, canon) && drawingNow(screenKey(app, canon))) return fail('This mock is being drawn: wait for it.', 409)
          return ndjson(at(req).screenEvents(app, action, p.model, p.device, click, req.signal))
        }),
      },
      // One new version: an Edit (`change`), Draw again (`prompt`), Redraw old mocks (`redraw`), or Another (none).
      '/api/revise': {
        POST: api(async (b, req) => {
          const { cache, reviseEvents, renamed, drawingNow } = at(req)
          const text = (v: unknown, max: number) => (v == null ? null : typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : false)
          const change = text(b?.change, 1000), prompt = text(b?.prompt, 500)
          if (change === false) return fail('change must be 1-1000 characters')
          if (prompt === false) return fail('prompt must be 1-500 characters')
          if (b?.redraw != null && b.redraw !== true) return fail('redraw must be true')
          const redraw = b?.redraw === true
          if ([change, prompt, redraw].filter(Boolean).length > 1) return fail('send one of a change, a prompt or redraw')
          const p = pickers(b, req)
          if (p instanceof Response) return p
          const entry = cache.get(String(b?.key ?? ''))
          if (!entry || !entry.versions.length) return fail('no such mock', 404)
          if (drawingNow(entry.key)) return fail('This mock is being drawn: wait for it.', 409)
          // Home's new words are the mockup's new sentence: refused when another mockup has it at this size.
          const home = !!prompt && entry.key === normalizePrompt(entry.app)
          if (home && !renamed(entry, prompt)) return fail(WORDS_TAKEN, 409)
          if (home && isTour(prompt)) return fail('That is the tour\'s name: choose other words.', 409)
          return ndjson(reviseEvents(entry, change ? { change } : prompt ? { prompt } : redraw ? { redraw } : null, p.model, req.signal))
        }),
      },
      '/api/undo': {
        POST: api(async (b, req) => {
          const at_ = typeof b?.at === 'string' ? b.at : undefined
          const { cache, mapOf } = at(req)
          const entry = cache.undo(String(b?.key ?? ''), at_)
          // With the whole mockup, as every change sends it.
          return entry ? json({ entry, ...mapOf(entry.app) }) : fail('no such mock, or no such version', 404)
        }),
      },
      '/api/map': async (req) => {
        const { mapOf, idFor } = at(req)
        const q = new URL(req.url).searchParams, app = q.get('app')?.trim() ?? '', device = q.get('device')
        if (badApp(app)) return badApp(app)!
        if (device != null && !isDevice(device)) return fail(`unknown device ${device}`)
        // With a size, the sentence's project at that size, or the id for a new one. An edit link opens its own only.
        const id = device != null && !req.headers.get('x-uxwoz-share') ? idFor(app, device).id : app
        return json({ ...mapOf(id), app: id })
      },
      // The project's name, by its owner: no design changes, nothing is metered.
      '/api/name': {
        POST: api(async (b, req) => {
          const { cache, mapOf } = at(req)
          const app = appOf(b), name = typeof b?.name === 'string' ? cleanName(b.name) : ''
          if (badApp(app)) return badApp(app)!
          if (!name || nameLength(name) > NAME_CHARS) return fail(`A name is 1 to ${NAME_CHARS} characters.`)
          return cache.setProject(app, name) ? json(mapOf(app)) : fail('no such project', 404)
        }),
      },
      '/api/box': {
        POST: api(async (b, req) => {
          const { cache, mapOf } = at(req)
          const app = appOf(b)
          if (!cache.get(screenKey(app, null))) return fail('no such project', 404)
          const op = b?.op
          let why: string | null = null
          if (b?.box !== 'rules') return fail('unknown box or op')
          if (op === 'seen') cache.markSeen(app, 'rules', Array.isArray(b?.ids) ? b.ids.map(String) : undefined)
          else if (op === 'undo-box') why = cache.undoBox(app, 'rules')
          else if (['add', 'set', 'delete'].includes(op)) {
            // A new rule's ID comes from its words, as many as a rule may have.
            const id = op === 'add' ? cache.freeId(app, 'rules', String(b?.text ?? b?.id ?? '').trim().slice(0, LIMITS.line)) : String(b?.id ?? '')
            why = cache.setBox(app, op, 'rules', { id, text: b?.text }, 'user')
          } else return fail('unknown box or op')
          return why ? fail(why) : json(mapOf(app))
        }),
      },
      '/api/apps': (req) => json({ apps: at(req).cache.apps() }),
      '/api/export': exportRoute((req) => at(req).cache),
      // The handout's prompt (`/api/handout`), and its pages under /h/, open to everyone as a share link is.
      ...handouts(all, { api, cacheOf: (req) => at(req).cache, made: (t, req) => pub?.shared(t, all.of(req)!.id), ended: (t) => pub?.unshared([t]) }),
      // The whole cache file as it would be saved now, or the public's zip: the owner's only (see share.ts).
      '/api/backup': { GET: backup },
      // Returns the whole mockup: a delete can give other screens new parents.
      '/api/delete': {
        POST: api(async (b, req) => {
          const { cache, mapOf, drawingNow } = at(req)
          const key = String(b?.key ?? ''), app = cache.get(key)?.app
          // The cache remembers a deleted key, so only one it holds or one being drawn reaches it.
          if (!app && !drawingNow(key)) return fail('no such mock', 404)
          const gone = app && key === normalizePrompt(app) ? tokensOf(cache, app) : []
          const removed = cache.delete(key)
          if (removed) pub?.unshared(gone)
          return removed && app ? json({ removed, ...mapOf(app) }) : fail('no such mock', 404)
        }),
      },
      '/api/delete-app': {
        POST: api(async (b, req) => {
          const { cache } = at(req)
          const app = appOf(b)
          if (badApp(app)) return badApp(app)!
          const gone = tokensOf(cache, app)
          const removed = cache.deleteApp(app)
          pub?.unshared(gone)
          return json({ removed })
        }),
      },
    })),
    // An address typed with a slash at its end goes to the one without. Plain names only, so never to another site.
    fetch: (req) => {
      const { pathname, search } = new URL(req.url)
      const to = /^(GET|HEAD)$/.test(req.method) && /^((?:\/[\w-]+)+)\/$/.exec(pathname)?.[1]
      return to ? new Response(null, { status: 301, headers: { Location: to + search } }) : new Response('Not found', { status: 404 })
    },
  })
  const stop = server.stop.bind(server)
  return Object.assign(server, {
    desks: all, people: store,
    /** One run of the once-a-minute top-ups and of the daily idle sweep, for tests. */
    tick: { asks: () => asks?.tick() ?? Promise.resolve(), idle: sweepIdle },
    stop: (closeActive?: boolean) => { asks?.(); if (idleTimer) clearInterval(idleTimer); return stop(closeActive) },
  })
}

if (import.meta.main) {
  const file = process.env.UXWOZ_CACHE_FILE ?? resolve(import.meta.dir, '../../../../temp/screen-cache.json')
  const usersDir = process.env.UXWOZ_USERS_DIR ?? join(dirname(file), 'users')
  const cache = new ScreenCache(file)
  const open = process.env.UXWOZ_PUBLIC === '1'
  const server = createServer({ cache, usersDir, ...(open && { people: people(process.env.UXWOZ_DB ?? join(dirname(file), 'uxwoz.db')) }) })
  console.log(`UXWoz on ${server.url} (cache: ${file}, ${cache.size} screens${open ? ', open to the public' : ''})`)
}