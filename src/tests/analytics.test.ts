// Visit counts (spec/behavior.md, Visit counts): what leaves the browser, whole, through our cleaner and Umami's own
// script in a made-up window. No token, project ID, mock ID, title or typed word, on any address.
import { describe, expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { DEVICES, MODELS, ProviderError, STARTERS, ScreenCache } from '@uxwoz/core'
import { COUNTS_URL, EVENTS, HOST, PAGES, SCRIPT_URL, TOUR_MOCKS, WEBSITE_ID, clean, counting, pageOf, whyOf, type EventName, type Page } from '../packages/web/src/analytics.ts'
import { Refusal, plainOf } from '../packages/web/src/drawing.ts'
import { REASONS } from '../packages/web/src/public.ts'
import { createServer } from '@uxwoz/web/src/server.ts'

const SCRIPT = readFileSync(join(import.meta.dir, '../packages/web/umami/script-3.5.1.js'), 'utf8')
const TOKEN = 'a3f0c1d2e3f4a5b6c7d8e9f0a1b2c3d4', PROJECT = 'k3v9x2ab', MOCK = 'q7w8e9'
const SECRETS = [TOKEN, PROJECT, MOCK, 'Ana', 'divorce', 'utm', 'hunter2']
const BASE = { website: WEBSITE_ID, hostname: HOST, title: 'UXWoz', screen: '1440x900' }
const tick = () => new Promise((r) => setTimeout(r, 0))

type Load = 'ok' | 'blocked' | 'never' | 'empty'
/** A browser's window at `path`; the script tag runs the real script, unless blocked. `sent`: each request it makes. */
function browser(path: string, o: { host?: string; referrer?: string; load?: Load; role?: string | null; cookie?: string; send?: () => Promise<Response> } = {}) {
  const host = o.host ?? HOST
  const sent: { url: string; init: RequestInit; body: any }[] = [], tags: any[] = [], asked: string[] = []
  const w: any = {
    name: '', screen: { width: 1512, height: 982 }, navigator: { language: 'hr-HR' }, history: { pushState() {}, replaceState() {} },
    addEventListener() {}, localStorage: { getItem: () => null },
    location: { hostname: host, origin: `https://${host}`, pathname: '', href: '' },
    document: {
      title: 'Ana\'s divorce planner · hunter2', referrer: o.referrer ?? '', cookie: o.cookie, readyState: 'complete', currentScript: null as any, addEventListener() {},
      createElement: () => {
        const attrs: Record<string, string> = {}
        return { src: '', setAttribute: (k: string, v: string) => { attrs[k] = v }, getAttribute: (k: string) => attrs[k] ?? null, attrs }
      },
      head: { append: (s: any) => { tags.push(s); if (o.load !== 'never') queueMicrotask(() => run(s)) } },
    },
    fetch: async (url: string) => { asked.push(url); if (o.role === null) throw new Error('offline'); return Response.json({ role: o.role ?? 'visitor', email: 'ana@example.com' }) },
  }
  w.top = w
  const go = (p: string) => { w.location.pathname = p.split(/[?#]/)[0]; w.location.href = `https://${host}${p}` }
  go(path)
  const run = (s: any) => {
    if (o.load === 'blocked') return s.onerror()
    if (o.load === 'empty') return s.onload()
    w.document.currentScript = { ...s, src: `https://${host}${s.src}` }
    new Function('window', 'fetch', SCRIPT)(w, async (url: string, init: RequestInit) => {
      sent.push({ url, init, body: JSON.parse(String(init.body)) })
      return o.send ? o.send() : Response.json({ cache: 'c', disabled: false })
    })
    s.onload()
  }
  return { w, go, sent, tags, asked, count: counting(w as Page), bodies: () => sent.map((s) => s.body) }
}
const noSecrets = (x: unknown) => { for (const s of SECRETS) expect(JSON.stringify(x)).not.toContain(s) }

const ADDRESSES: [string, string | null][] = [
  ['/', '/'], ['/?owner=hunter2', '/'], ['/#deleted', '/'],
  [`/s/${TOKEN}`, '/review'], [`/s/${TOKEN}?utm_source=Ana#x`, '/review'],
  [`/m/${PROJECT}`, '/project'], [`/m/${PROJECT}/${MOCK}`, '/project'], [`/m/${PROJECT}/box-rules`, '/project/rules'],
  ['/tour', '/tour/home'], ['/tour/meet-woz', '/tour/meet-woz'], ['/tour/box-rules', '/tour/rules'],
  ['/privacy', '/privacy'], ['/about', '/about'],
  ['/tour/divorce', null], ['/admin', null], ['/design', null], [`/s/${TOKEN}/more`, null], [`/api/s/${TOKEN}/map`, null], ['/hunter2', null],
]

describe('what leaves the browser', () => {
  test.each(ADDRESSES)('%s is sent as %s, and the whole of it is known', async (path, page) => {
    const b = browser(path, { referrer: `https://news.ycombinator.com/item?id=hunter2` })
    b.count.viewed()
    b.count.isRole('visitor')
    await tick()
    expect(b.bodies()).toEqual(page ? [{ type: 'event', payload: { ...BASE, url: page, referrer: 'https://news.ycombinator.com/' } }] : [])
    if (page) {
      expect(b.sent[0]!.url).toBe(`${COUNTS_URL}/api/send`)
      expect(b.sent[0]!.init.credentials).toBe('omit')
      expect(b.sent[0]!.init.headers).toEqual({ 'Content-Type': 'application/json', 'x-umami-website-id': WEBSITE_ID, 'x-umami-hostname': HOST })
    }
    noSecrets(b.sent)
  })

  test('the page before: another site\'s name only, never ours, on the first view only', async () => {
    for (const [referrer, want] of [
      ['https://192.168.7.7/x', undefined], ['https://[fe80::1]/x', undefined], ['https://intranet-acme/x', undefined], ['https://wiki.acme.internal/x', undefined],
      ['https://ana:hunter2@example.com:8443/divorce?q=Ana#x', 'https://example.com/'], ['http://example.org', 'https://example.org/'],
      [`https://${HOST}/s/${TOKEN}`, undefined], [`https://stats.uxwoz.com/x`, undefined], ['https://uxwoz.com/', undefined],
      ['android-app://com.ana.mail/', undefined], ['hunter2', undefined], ['', undefined],
    ] as const) {
      const b = browser(`/m/${PROJECT}`, { referrer })
      b.count.viewed()
      b.count.isRole('user')
      await tick()
      b.go(`/m/${PROJECT}/box-rules`)
      b.count.viewed()
      await tick()
      expect(b.bodies().map((x) => x.payload)).toEqual([{ ...BASE, url: '/project', ...(want && { referrer: want }) }, { ...BASE, url: '/project/rules' }])
      noSecrets(b.sent)
    }
  })

  test('walking from mock to mock is one view', async () => {
    const b = browser(`/m/${PROJECT}/${MOCK}`)
    b.count.isRole('new')
    for (const p of [`/m/${PROJECT}/${MOCK}`, `/m/${PROJECT}/b2`, `/m/${PROJECT}`, '/tour/home', '/tour/home', `/m/other`]) { b.go(p); b.count.viewed(); await tick() }
    expect(b.bodies().map((x) => x.payload.url)).toEqual(['/project', '/tour/home', '/project'])
  })

  test('whatever reaches Umami\'s script by another way is cleaned or not sent', async () => {
    const b = browser(`/s/${TOKEN}`)
    b.count.isRole('visitor')
    await tick()
    expect(b.sent).toEqual([]) // it counts nothing by itself
    await b.w.umami.track() // the script's own payload: the real address and title
    await b.w.umami.track({ ...BASE, url: `https://${HOST}/s/${TOKEN}`, title: 'Ana', tag: 'Ana', id: 'Ana', salt: 'Ana', language: 'Ana', screen: 'Ana', extra: 'Ana' })
    await b.w.umami.identify('Ana', { email: 'hunter2' })
    await b.w.umami.track({ url: `https://elsewhere.example/${TOKEN}` })
    const { screen: _, ...bare } = BASE
    expect(b.bodies().map((x) => x.payload)).toEqual([{ ...BASE, url: '/review' }, { ...bare, url: '/review' }])
    noSecrets(b.sent)
  })

  test('cleaning twice changes nothing, and what is no payload gives nothing', () => {
    for (const url of PAGES) {
      const once = clean({ url, screen: '10x10', referrer: 'https://example.com/a' })!
      expect(once.url).toBe(url)
      expect(clean(once)).toEqual(once)
    }
    for (const x of [null, undefined, 3, 'x', {}, { url: '//' }, { url: {} }]) expect(clean(x)?.url ?? '/').toMatch(/^\/$/)
  })

  test('the tour\'s names are the files in tour/', () => {
    const files = readdirSync(join(import.meta.dir, '../../tour')).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5))
    expect([...TOUR_MOCKS].sort() as string[]).toEqual(files.sort())
    for (const n of files) expect(pageOf(`/tour/${n}`)).toBe(`/tour/${n}`)
  })
})

describe('who counts', () => {
  test('nothing loads on another host, and nothing is asked', async () => {
    for (const host of ['localhost', '127.0.0.1', 'uxwoz.example.com', `${HOST}.evil.com`, 'uxwoz.com']) {
      const b = browser('/', { host })
      b.count.viewed(); b.count.askRole(); b.count.isRole('visitor')
      await tick()
      expect([b.tags, b.sent, b.asked]).toEqual([[], [], []])
    }
  })

  test('never the owner, nor somebody unknown: no script, nothing sent', async () => {
    for (const role of ['owner', undefined, 'Owner', '']) {
      const b = browser('/')
      b.count.viewed(); b.count.isRole(role); b.count.isRole('visitor')
      await tick()
      expect([b.tags, b.sent]).toEqual([[], []])
    }
    const b = browser('/')
    b.count.viewed()
    await tick()
    expect([b.tags, b.sent]).toEqual([[], []])
  })

  test('XWZ104: never a browser that opened ?test, whatever its role; another cookie changes nothing', async () => {
    for (const [cookie, n] of [['uxwoz_test=1', 0], ['a=b; uxwoz_test=1', 0], ['not_uxwoz_test=1', 1], ['', 1]] as const) {
      const b = browser('/', { cookie })
      b.count.viewed(); b.count.isRole('visitor'); b.count.count('tour-end')
      await tick()
      expect([cookie, b.tags.length, b.sent.length]).toEqual([cookie, n, 2 * n])
    }
  })

  test('one who turns out to be the owner later is counted no more', async () => {
    const b = browser('/')
    b.count.isRole('visitor')
    await tick()
    b.count.isRole('owner')
    b.go('/privacy'); b.count.viewed()
    await tick()
    expect(b.sent).toEqual([])
  })

  test('the player and the privacy page ask /api/me themselves', async () => {
    for (const [role, n] of [['new', 1], ['owner', 0], [null, 0]] as const) {
      const b = browser(`/s/${TOKEN}`, { role })
      b.count.viewed(); b.count.askRole()
      await tick(); await tick()
      expect(b.asked).toEqual(['/api/me'])
      expect(b.sent.length).toBe(n)
    }
  })
})

describe('it never breaks the page', () => {
  test('blocked, never answering, emptied by a blocker, or the counts refused: nothing is thrown or sent', async () => {
    for (const o of [{ load: 'blocked' }, { load: 'never' }, { load: 'empty' }, { send: () => Promise.reject(new Error('offline')) }, { send: async () => new Response('no', { status: 500 }) }] as const) {
      const b = browser('/', o)
      for (let i = 0; i < 200; i++) { b.go(i % 2 ? '/' : '/privacy'); b.count.viewed(); if (i === 9) b.count.isRole('visitor') }
      await tick()
      if ('load' in o) expect(b.sent).toEqual([])
    }
  })

  test('a window that throws at everything', () => {
    const c = counting(new Proxy({}, { get() { throw new Error('no') } }) as Page)
    c.viewed(); c.isRole('visitor'); c.askRole()
  })
})

/** Every way an event can be said: each value of each word, the other words at their first. */
type Said = readonly [EventName, Record<string, string> | undefined]
const said = (Object.entries(EVENTS) as [EventName, Record<string, readonly string[]>][]).flatMap(([name, lists]): Said[] => {
  const first = Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v[0]!]))
  return Object.keys(lists).length ? Object.entries(lists).flatMap(([k, vs]) => vs.map((v): Said => [name, { ...first, [k]: v }])) : [[name, undefined]]
})

describe('events', () => {
  test('every event with every word, from every kind of address: the whole object sent', async () => {
    for (const [path, page] of ADDRESSES) {
      const b = browser(path, { referrer: `https://example.com/${TOKEN}` })
      const half = said.length >> 1
      const put = ([name, data]: Said) => (b.count.count as (n: string, d?: object) => void)(name, data)
      said.slice(0, half).forEach(put) // before the script is there
      b.count.isRole('visitor')
      await tick()
      said.slice(half).forEach(put)
      await tick()
      expect(b.bodies()).toEqual(page ? said.map(([name, data]) => ({ type: 'event', payload: { ...BASE, url: page, name, ...(data && { data }) } })) : [])
      noSecrets(b.sent)
    }
    expect(new Set(said.map(([n]) => n)).size).toBe(Object.keys(EVENTS).length)
  })

  test('no event takes free text: an unknown name, word or value, or a missing word, and nothing is sent', async () => {
    const b = browser('/')
    b.count.isRole('visitor')
    await tick()
    const put = b.count.count as (n: string, d?: unknown) => void
    for (const [name, lists] of Object.entries(EVENTS)) {
      const first = Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v[0]]))
      for (const k of Object.keys(lists)) for (const v of ['Ana', '', 3, null, undefined, {}, ['example']]) put(name, { ...first, [k]: v })
      put(name, { ...first, note: 'Ana' })
      if (Object.keys(lists).length) put(name)
    }
    for (const name of ['Ana', '', 'constructor', '__proto__']) put(name)
    put('undo', { on: 'mock', constructor: 'Ana' })
    await b.w.umami.track('Ana', { note: 'hunter2' })
    await b.w.umami.track({ ...BASE, url: '/', data: { note: 'Ana' } })
    await tick()
    expect(b.sent).toEqual([])
  })

  test('a typo does not compile', () => {
    const { count } = browser('/').count
    // @ts-expect-error no such event
    count('draw-hom')
    // @ts-expect-error no such value
    count('undo', { on: 'mocks' })
    // @ts-expect-error a word is missing
    count('draw-home', { kind: 'own', model: 'gpt-6.2-sol' })
    // @ts-expect-error the words are missing
    count('draw-mock')
    // @ts-expect-error it takes no words
    count('another', { on: 'mock' })
    // @ts-expect-error a person's own words
    count('edit-mock', { by: String('typing') })
    count('draw-home', { kind: 'own', size: 'laptop', model: 'gpt-6.2-sol' })
    count('another')
  })

  test('the examples, sizes and models are the app\'s', () => {
    const w = EVENTS['draw-home']
    expect([...w.example] as string[]).toEqual(STARTERS.map((s) => s.id))
    expect([...w.size].sort() as string[]).toEqual(Object.keys(DEVICES).sort())
    expect([...w.model].sort() as string[]).toEqual(Object.keys(MODELS).sort())
  })

  test('why a design failed, from the words the server sends', () => {
    const why = (e: unknown) => whyOf(plainOf(e), false)
    expect(why(new ProviderError('no complete screen within 20 s'))).toBe('too slow')
    expect(why(new ProviderError('the screen was cut off (length)'))).toBe('cut off')
    expect(why(new ProviderError('the stream ended before the screen was complete'))).toBe('cut off')
    expect(why(new Refusal(REASONS.paused))).toBe('refused')
    expect(why(new Error('hunter2'))).toBe('other')
    expect(whyOf('no answer from the server, try again', false)).toBe('other')
    expect(whyOf('anything', true)).toBe('refused')
  })
})

test('our server serves our copy of the script, and the privacy page\'s, to anyone', async () => {
  const server = createServer({ port: 0, cache: new ScreenCache(), env: {}, log: () => {}, public: false, owner: 'sesame' })
  try {
    const js = await fetch(new URL(SCRIPT_URL, server.url))
    expect(js.headers.get('content-type')).toContain('javascript')
    expect(await js.text()).toBe(SCRIPT)
    const page = await fetch(new URL('/privacy.js', server.url))
    expect(page.headers.get('content-type')).toContain('javascript')
    expect(await page.text()).toContain('/api/me')
  } finally { server.stop(true) }
})

test('the screen is sent as a kind of device, never its exact size', () => {
  const of = (screen: string) => clean({ url: '/', screen })?.screen
  expect(['375x812', '768x1024', '1512x982', '2560x1440'].map(of)).toEqual(['390x844', '820x1180', '1440x900', '1920x1080'])
  for (const kind of ['390x844', '820x1180', '1440x900', '1920x1080']) expect(of(kind)).toBe(kind)
})
