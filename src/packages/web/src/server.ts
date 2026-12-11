// The UXWoz web server: serves the app, streams screens from the models, keeps the screen cache.
// API keys stay here; the browser only ever sees generated HTML.

import { dirname, join, resolve } from 'node:path'
import {
  BOX_TITLES, DEFAULT_DEVICE, DEFAULT_MODEL, DEVICES, MODELS, OFFERED_DEVICES, ScreenCache, canonicalAction, isComponent, isDevice, isModelId, isRetired, normalizePrompt,
  screenKey, screenRef, STARTERS, startersCurrent, zip, type BoxName, type Io, type ModelId,
} from '@uxwoz/core'
import { accountRoutes, startAsks } from './account.ts'
import { adminRoutes } from './admin.ts'
import { desks } from './desks.ts'
import { drawing, ndjson } from './drawing.ts'
import { exportRoute } from './export.ts'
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
/** Comic Neue, Mockup's font (latin, regular and bold), which mockup.css loads from /themes/. */
const FONT_FILES = new Set(['comic-neue-400.woff2', 'comic-neue-700.woff2'])

/** One line of a /api/screen or /api/revise stream: one design. */
export type { ScreenEvent as DrawEvent, Revise } from './drawing.ts'

interface ServerOptions extends Io {
  port?: number
  cache?: ScreenCache
  /** How long a new screen or a change waits for a running filing before it goes on without it. */
  fileWaitMs?: number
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
const api = (run: (b: any, req: Request) => Response | Promise<Response>) => async (req: Request) => refuseForeign(req) ?? run(await req.json().catch(() => null), req)
const appOf = (b: any): string => (typeof b?.app === 'string' ? b.app.trim() : '')
const badApp = (app: string) => (!app || app.length > 2000 ? fail('app must be 1-2000 characters') : null)

export function createServer(opts: ServerOptions = {}) {
  const log = opts.log ?? ((m: string) => console.warn(m))
  const fileWaitMs = opts.fileWaitMs ?? 5000
  const io = { fetch: opts.fetch, env: opts.env, record: opts.record, spent: opts.spent, allow: opts.allow, sleep: opts.sleep, bench: opts.bench }
  // The benchmark's extra models (a script's option, never the app's): OpenRouter only, under ids no app model has.
  const extra = opts.bench?.models ?? {}
  for (const [id, m] of Object.entries(extra)) if (Object.hasOwn(MODELS, id) || m.provider !== 'openrouter' || m.id !== id) throw new Error(`bench model ${id}: an OpenRouter model under an id of its own`)
  const env = () => opts.env ?? process.env
  const owner = opts.owner ?? process.env.UXWOZ_OWNER
  // Public mode: a person's request passes the gate onto their own desk, and their calls are charged to them.
  const store = publicMode(opts.public ?? process.env.UXWOZ_PUBLIC === '1', owner) ? (opts.people ?? people(process.env.UXWOZ_DB ?? ':memory:')) : null
  let server: ReturnType<typeof Bun.serve> | null = null
  const pub = store ? gate({
    store, owner: owner!, desks: () => all, addressHeader: opts.addressHeader, refuse: refuseForeign, env,
    socket: (req) => server?.requestIP(req)?.address ?? null,
  }) : undefined
  /** A desk's Io and whether its background work may start: the owner's as given, a person's metered. */
  const ioOf = (id: string) => (pub && id !== 'owner' ? pub.io(id, io) : io)
  // Every route takes the cache and its work from the request's desk, never from here.
  const all = desks(opts.cache ?? new ScreenCache(), {
    dir: opts.usersDir ?? process.env.UXWOZ_USERS_DIR ?? null,
    who: pub ? pub.deskOf : (opts.who ?? (() => 'owner')),
    draw: (cache, id) => drawing(cache, ioOf(id), log, fileWaitMs, pub && id !== 'owner' ? pub.may(id) : () => true, pub && id !== 'owner' ? PUBLIC_MODEL : null),
    idleMs: opts.idleMs,
    ...(store && { shareOwner: (t: string) => store.shareOwner(t) }),
  })
  /** The request's desk: `guard` has refused a request without one. */
  const at = (req: Request) => { const d = all.of(req)!; return { cache: d.cache, ...d.draw } }
  /** A mockup's share tokens, for the index to drop when the mockup goes. */
  const tokensOf = (cache: ScreenCache, app: string) => cache.sharedOf(app).shares.map((s) => s.token)

  const pickers = (b: { model?: unknown; device?: unknown } | null, req: Request) => {
    const asked = b?.model ?? DEFAULT_MODEL, device = b?.device ?? DEFAULT_DEVICE
    // The public draws with the model it names when that is one of its three, else with its default (the gate refused
    // an unknown id). Through an edit link (`guard` let only a working one through) the owner pays and there is no
    // meter: the public's default, whatever it names. A tab open across a release may still send a retired model: it
    // draws with the default.
    const model = pub?.isPublic(req) ? (req.headers.get('x-uxwoz-share') ? PUBLIC_MODEL : publicModelOf(asked)) : isRetired(asked) ? DEFAULT_MODEL : asked
    if (!isModelId(model) && !(typeof model === 'string' && Object.hasOwn(extra, model))) return fail(`unknown model ${model}`)
    if (!isDevice(device)) return fail(`unknown device ${device}`)
    // A bench model's id stands where a ModelId does: the engine looks it up in the option (configOf).
    return { model: model as ModelId, device }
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
    who: personOf, token: tokenOf, address: (req) => pub!.address(req), cookie: withCookie, move, deleteFile, io: mailIo, appUrl,
    asked: () => asks?.tick(),
  })).map(([path, r]) => [path, { POST: (req: Request) => refuseForeign(req) ?? r.POST(req) }])) : {}
  const admin = store ? adminRoutes(store, {
    mockups: (id) => all.peek(id)?.apps().length ?? 0, address: (req) => pub!.address(req), startersCurrent: () => startersCurrent(),
    deleteFile, io: mailIo, appUrl,
  }) : null
  const adminApi = admin ? { '/api/admin': { GET: admin['/api/admin'].GET, POST: (req: Request) => refuseForeign(req) ?? admin['/api/admin'].POST(req) } } : {}
  /** The public's own pages and routes: `/admin` and `/api/admin` get the owner's gate in share.ts, `/privacy` is open. */
  const publicRoutes: Record<string, any> = admin ? { '/admin': admin['/admin'], '/privacy': admin['/privacy'], ...accounts, ...adminApi } : {}
  /** Visitors idle for 30 days lose their file, then their rows. */
  const sweepIdle = async () => {
    if (!store) return []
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
    // Bun closes connections idle for 10 s by default; a screen may take up to 20 s, or the bench's deadline (255 s at most).
    idleTimeout: opts.bench?.deadlineMs ? Math.min(255, Math.ceil(opts.bench.deadlineMs / 1000) + 10) : 30,
    // No request needs more; a bigger one is refused before it is read.
    maxRequestBodySize: 64 * 1024,
    development: process.env.NODE_ENV !== 'production',
    routes: guard({
      '/': index,
      // A mockup's address, and a screen's in it: the same page as `/`, through the same gate (share.ts).
      '/m/:mockup': index,
      '/m/:mockup/:screen': index,
      // The tour's addresses: the same page, which reads the tour from /api/tour.
      '/tour': index,
      '/tour/:name': index,
      '/api/tour': () => json(tourMap()),
      '/design': sheet,
      ...publicRoutes,
      // For the host's health check: open with the owner's gate on, touches nothing.
      '/healthz': () => new Response('ok', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }),
      '/og.png': () => new Response(Bun.file(join(import.meta.dir, 'design/brand/og.png')), { headers: { 'Content-Type': 'image/png' } }),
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
            : Object.values(MODELS).filter((m) => !m.background).map(listed),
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
          if (action && (action.length > 500 || (canonicalAction(action) && !screenRef(action)))) return fail('action must be @name or @name: its one line, at most 500 characters')
          const p = pickers(b, req)
          if (p instanceof Response) return p
          const click = typeof b?.from === 'string' && b.from ? { from: b.from.slice(0, 3000), label: String(b?.label ?? '').slice(0, 200) } : null
          // One drawing of a new screen at a time: a second request for it while it is drawn is refused.
          const { cache, drawingNow } = at(req), canon = canonicalAction(action)
          if (!cache.find(app, canon) && drawingNow(screenKey(app, canon))) return fail('This mock is being drawn: wait for it.', 409)
          return ndjson(at(req).screenEvents(app, action, p.model, p.device, click, req.signal))
        }),
      },
      // A click that leads to a screen already drawn settles the screen it came from: its filing starts in the
      // background, and every 5th screen settled the fixer visits after it; the page learns of both from /api/map?wait=1.
      '/api/settle': {
        POST: api(async (b, req) => {
          const settled = at(req).settle(String(b?.key ?? ''))
          return settled ? json(settled) : fail('no such screen', 404)
        }),
      },
      // One new version: an Edit (`change`), Draw again (`prompt`), or Another (neither).
      '/api/revise': {
        POST: api(async (b, req) => {
          const { cache, reviseEvents, drawingNow } = at(req)
          const text = (v: unknown, max: number) => (v == null ? null : typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : false)
          const change = text(b?.change, 1000), prompt = text(b?.prompt, 500)
          if (change === false) return fail('change must be 1-1000 characters')
          if (prompt === false) return fail('prompt must be 1-500 characters')
          if (change && prompt) return fail('send a change or a prompt, not both')
          const p = pickers(b, req)
          if (p instanceof Response) return p
          const entry = cache.get(String(b?.key ?? ''))
          if (!entry || !entry.versions.length) return fail('no such screen', 404)
          if (isComponent(entry) && !change) return fail('a component changes by Edit')
          if (drawingNow(entry.key)) return fail('This mock is being drawn: wait for it.', 409)
          // Home's new words are the mockup's new name: refused when another mockup has it.
          const home = !!prompt && entry.key === normalizePrompt(entry.app)
          const other = home ? cache.find(prompt, null) : null
          if (other && other.key !== entry.key) return fail('You have another project with these words.', 409)
          if (home && isTour(prompt)) return fail('That is the tour\'s name: choose other words.', 409)
          return ndjson(reviseEvents(entry, change ? { change } : prompt ? { prompt } : null, p.model, req.signal))
        }),
      },
      '/api/undo': {
        POST: api(async (b, req) => {
          const at_ = typeof b?.at === 'string' ? b.at : undefined
          const { cache, mapOf } = at(req)
          const entry = cache.undo(String(b?.key ?? ''), at_)
          // With the whole mockup: undoing an Edit may take back what its filing put in the boxes.
          return entry ? json({ entry, ...mapOf(entry.app) }) : fail('no such screen, or no such version', 404)
        }),
      },
      '/api/map': async (req) => {
        const { idle, mapOf } = at(req)
        const url = new URL(req.url), app = url.searchParams.get('app')?.trim() ?? ''
        if (badApp(app)) return badApp(app)!
        if (url.searchParams.get('wait') === '1') await Promise.race([idle(app), Bun.sleep(60_000)])
        return json(mapOf(app))
      },
      '/api/box': {
        POST: api(async (b, req) => {
          const { cache, visit, mapOf } = at(req)
          const app = appOf(b)
          if (!cache.get(screenKey(app, null))) return fail('no such mockup', 404)
          const box = b?.box as BoxName | 'notes', op = b?.op, any = Object.hasOwn(BOX_TITLES, String(box))
          let why: string | null = null
          if (op === 'seen' && any) cache.markSeen(app, box, Array.isArray(b?.ids) ? b.ids.map(String) : undefined)
          else if (op === 'undo') why = cache.undoChange(app, String(b?.at ?? ''), Number(b?.i))
          // Undo of the fixer's notes undoes their newest visit, and sends the map with what it skipped.
          else if (op === 'undo-box' && box === 'notes') return json({ ...mapOf(app), error: cache.undoVisit(app) ?? undefined })
          else if (op === 'undo-box' && any) why = cache.undoBox(app, box as BoxName)
          else if (op === 'visit' || (op === 'edit' && any)) {
            const text = typeof b?.text === 'string' ? b.text.trim() : ''
            if (op === 'edit' && (!text || text.length > 1000)) return fail('text must be 1-1000 characters')
            const busy = visit(app, op === 'edit' ? { box, text } : undefined)
            if (busy) return fail(busy, 409)
          } else if ((box === 'rules' || box === 'data') && ['add', 'set', 'delete'].includes(op)) {
            // A new entry's ID comes from its words: the rule's sentence, or the table's name.
            const id = op === 'add' ? cache.freeId(app, box, String(b?.text ?? b?.id ?? '')) : String(b?.id ?? '')
            why = cache.setBox(app, op, box, { id, text: b?.text, columns: b?.columns, rows: b?.rows }, 'user')
          } else return fail('unknown box or op')
          return why ? fail(why) : json(mapOf(app))
        }),
      },
      '/api/apps': (req) => json({ apps: at(req).cache.apps() }),
      '/api/export': exportRoute((req) => at(req).cache),
      // The whole cache file as it would be saved now, or the public's zip: the owner's only (see share.ts).
      '/api/backup': { GET: backup },
      // Returns the whole mockup: a delete can give other screens new parents.
      '/api/delete': {
        POST: api(async (b, req) => {
          const { cache, forget, mapOf } = at(req)
          const key = String(b?.key ?? ''), app = cache.get(key)?.app
          const gone = app && key === normalizePrompt(app) ? tokensOf(cache, app) : []
          const removed = cache.delete(key)
          if (app && key === normalizePrompt(app)) forget(app)
          if (removed) pub?.unshared(gone)
          return removed && app ? json({ removed, ...mapOf(app) }) : fail('no such screen', 404)
        }),
      },
      '/api/delete-app': {
        POST: api(async (b, req) => {
          const { cache, forget } = at(req)
          const app = appOf(b)
          if (badApp(app)) return badApp(app)!
          forget(app)
          const gone = tokensOf(cache, app)
          const removed = cache.deleteApp(app)
          pub?.unshared(gone)
          return json({ removed })
        }),
      },
    }),
    fetch: () => new Response('Not found', { status: 404 }),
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
  const cache = new ScreenCache(file)
  const open = process.env.UXWOZ_PUBLIC === '1'
  const server = createServer({ cache, usersDir: process.env.UXWOZ_USERS_DIR ?? join(dirname(file), 'users'), ...(open && { people: people(process.env.UXWOZ_DB ?? join(dirname(file), 'uxwoz.db')) }) })
  console.log(`UXWoz on ${server.url} (cache: ${file}, ${cache.size} screens${open ? ', open to the public' : ''})`)
}