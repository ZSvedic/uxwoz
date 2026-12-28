// The admin's page, the privacy page and /about (spec/public.md, Routes; spec/behavior.md, The public): GET and POST
// /api/admin, GET /admin, GET /privacy and its script, GET /about and its pictures. The server registers the first
// three in public mode only, behind the owner's gate, and the others always.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Io } from '@uxwoz/core'
import { CAPS, SCREEN_USD, type Caps, type People, type Person } from './people.ts'
import { bodyOf } from './body.ts'
import { answerMail, send, type Mail } from './mail.ts'
import adminPage from './admin.html'

/** What the store does not know, given by the server. */
export interface AdminExtras {
  /** How many mockups a person's cache file holds. */
  mockups: (id: string) => number
  /** The caller's address as the server sees it (the header or the socket's), raw. */
  address: (req: Request) => string
  /** False when a starter's recording was made with another system prompt than today's. */
  startersCurrent: () => boolean
  /** Deletes a person's cache file; the store's rows go after it. */
  deleteFile: (id: string) => void | Promise<void>
  /** For mail (fetch, env, log). */
  io: Io
  /** The app's address for the links in emails; by default the request's origin. */
  appUrl?: (req: Request) => string
}

/** The largest amount one op may give, and each cap's largest value. */
export const MAX_USD = 100
const CAP_MAX: Record<keyof Caps, number> = {
  visitor: MAX_USD, topup: MAX_USD,
  addressUsd: 1000, addressVisitors: 100_000, addressAccounts: 100_000,
  dayUsd: 10_000, monthUsd: 100_000, mailPerDay: 100_000,
}

const json = (body: unknown, status = 200) => Response.json(body, { status })
const fail = (status: number, error: string) => json({ error }, status)
const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{1,64}$/.test(v)
/** To the cent, or to its tenth when there is one: $0.50, $0.005. */
const dollars = (usd: number) => `$${usd.toFixed(Math.round(usd * 1000) % 10 ? 3 : 2)}`
const isUsd = (v: unknown, min: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= MAX_USD

/** What the page calls a person: their email, or *visitor* and the start of their id, the same on every load. */
const nameOf = (p: Pick<Person, 'id' | 'email'>) => p.email ?? `visitor ${p.id.slice(0, 6)}`

const GONE = 'This person is gone: reload the page.'

export function adminRoutes(store: People, extras: AdminExtras) {
  const appUrl = (req: Request) => extras.appUrl?.(req) ?? new URL('/', req.url).href

  function view(req: Request) {
    const s = store.summary()
    return {
      ...s,
      people: s.people.map(({ steps: _, ...p }) => ({ ...p, name: nameOf(p), mockups: extras.mockups(p.id) })),
      address: extras.address(req),
      startersCurrent: extras.startersCurrent(),
      screenUsd: SCREEN_USD,
    }
  }

  /** Sends one email and counts it; false when it did not go. */
  async function mail(m: Mail) {
    const sent = await send(m, extras.io)
    if (sent) store.mailed()
    return sent
  }

  /** What an op did: `said`, the words the page shows beside the button, and whether its email went. */
  interface Did { said: string; mailed?: boolean }
  type Op = (b: any, req: Request) => Promise<Response | Did> | Response | Did
  const ops: Record<string, Op> = {
    mode: (b) => {
      if (b.mode !== 'open' && b.mode !== 'starters') return fail(400, 'mode must be open or starters')
      store.setMode(b.mode)
      return { said: b.mode === 'open' ? 'Everybody can draw now.' : 'Only the examples work now.' }
    },
    caps: (b) => {
      const c = b.caps
      if (!c || typeof c !== 'object' || Array.isArray(c) || !Object.keys(c).length) return fail(400, 'caps must be an object of numbers')
      for (const [k, v] of Object.entries(c)) {
        if (!Object.hasOwn(CAPS, k)) return fail(400, `unknown cap ${k}`)
        const max = CAP_MAX[k as keyof Caps]
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > max) return json({ error: `Type a number from 0 to ${max.toLocaleString('en-US')}.`, cap: k }, 400)
      }
      store.setCaps(c)
      return { said: 'Saved.' }
    },
    give: (b) => {
      if (!isId(b.id)) return fail(400, 'id must be a person\'s id')
      if (!isUsd(b.usd, -MAX_USD) || b.usd === 0) return fail(400, `Give an amount from -${MAX_USD} to ${MAX_USD} dollars, not 0.`)
      if (!store.person(b.id)) return fail(404, GONE)
      store.give(b.id, b.usd)
      return { said: b.usd > 0 ? `Gave ${dollars(b.usd)}.` : `Took ${dollars(-b.usd)} away.` }
    },
    block: (b) => {
      if (!isId(b.id)) return fail(400, 'id must be a person\'s id')
      if (typeof b.blocked !== 'boolean') return fail(400, 'blocked must be true or false')
      if (!store.person(b.id)) return fail(404, GONE)
      store.block(b.id, b.blocked)
      return { said: b.blocked ? 'Blocked.' : 'Unblocked.' }
    },
    delete: async (b) => {
      if (!isId(b.id)) return fail(400, 'id must be a person\'s id')
      const p = store.person(b.id)
      if (!p) return fail(404, GONE)
      await extras.deleteFile(b.id)
      store.deletePerson(b.id)
      return { said: `Deleted ${nameOf(p)}.` }
    },
    answer: async (b, req) => {
      if (typeof b.request !== 'number' || !Number.isSafeInteger(b.request) || b.request < 1) return fail(400, 'request must be a request\'s id')
      if (typeof b.approved !== 'boolean') return fail(400, 'approved must be true or false')
      if (b.usd !== undefined && (!isUsd(b.usd, 0) || b.usd === 0)) return fail(400, `Give an amount above 0, at most ${MAX_USD} dollars.`)
      const r = store.request(b.request)
      if (!r) return fail(404, 'This request is gone: reload the page.')
      if (r.answer) return fail(409, 'This request is answered already.')
      const done = b.usd === undefined ? store.answer(r.id, b.approved) : store.answer(r.id, b.approved, b.usd)
      if (!done) return fail(409, 'This request is answered already.')
      const email = done.person.email
      const mailed = email ? await mail(answerMail(email, b.approved, done.request.usd ?? 0, appUrl(req))) : false
      const what = b.approved ? `Gave ${dollars(done.request.usd ?? 0)} to ${email ?? 'them'}` : `Refused ${email ?? 'them'}`
      return { mailed, said: mailed ? `${what}, and the email is sent.` : `${what}, but the email did not go out.` }
    },
  }

  return {
    '/api/admin': {
      GET: (req: Request) => json(view(req)),
      POST: async (req: Request) => {
        const b = await bodyOf(req)
        if (b === undefined) return fail(400, 'the body must be JSON')
        if (!b || typeof b !== 'object' || typeof b.op !== 'string') return fail(400, 'op is missing')
        const op = Object.hasOwn(ops, b.op) ? ops[b.op] : undefined
        if (!op) return fail(400, `unknown op ${b.op}`)
        const out = await op(b, req)
        if (out instanceof Response) return out
        return json({ ...view(req), ...out })
      },
    },
    '/admin': adminPage,
  }
}

const design = (file: string) => readFileSync(join(import.meta.dir, 'design', file), 'utf8')
/** A page of text, with public mode on or off: the same for everyone, read once, its styles inlined. */
const textPage = (file: string) => {
  let html: string | null = null
  return (): Response => {
    html ??= readFileSync(join(import.meta.dir, file), 'utf8').replace('<!--style-->', () => `<style>${
      design('admin.css').replace(/@import "\.\/([\w-]+\.css)";/g, (_, f) => design(f)).replace(/@font-face\s*{[^}]*}/g, '')}</style>`)
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  }
}
/** GET /privacy. */
export const privacyRoute = textPage('privacy.html')
/** GET /about. */
export const aboutRoute = textPage('about.html')

/** /about's pictures, in web/about/: the Plant care example in the demo, shot in headless Chrome. */
const PICTURES = new Set(['canvas.webp', 'mock.webp', 'rules.webp'])
/** GET /about/:picture. */
export function aboutPicture(req: Request & { params: { picture: string } }): Response {
  const name = req.params.picture
  if (!PICTURES.has(name)) return new Response('Not found', { status: 404 })
  return new Response(Bun.file(join(import.meta.dir, '../about', name)), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400' } })
}

let script: Promise<string> | null = null
/** GET /privacy.js: privacy-page.ts, built once. */
export async function privacyScript(): Promise<Response> {
  script ??= Bun.build({ entrypoints: [join(import.meta.dir, 'privacy-page.ts')], target: 'browser' }).then((b) => b.outputs[0]!.text())
  script.catch(() => { script = null })
  return new Response(await script, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } })
}
