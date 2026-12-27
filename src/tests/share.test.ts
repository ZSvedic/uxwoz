// Sharing: links per role, the player's map, feedback and trips, the edit link's cap, the owner's gate (no cassette: a fake provider).
import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_MODEL, MODELS, STARTERS, ScreenCache, linkTarget, recordedHtml, recordingFor, type Fetch, type Version } from '@uxwoz/core'
import { createServer } from '@uxwoz/web/src/server.ts'

const env = { OPENROUTER_API_KEY: 'fake' }
const reply = (html: string) => `data: ${JSON.stringify({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: html }, finish_reason: 'stop' }], usage: { cost: 0.001 } })}\n\n`
/** Every model call gets the same small screen. */
const fakeFetch: Fetch = async () => new Response(reply('<title>Changed</title><h1>Changed</h1>'))
const ver = (html: string, name: string): Version => ({
  html, name, model: DEFAULT_MODEL, servedModel: null, createdAt: '2026-11-09T00:00:00Z', device: 'phone',
  costUsd: 0.001, costEstimated: false, firstChunkMs: 900, totalMs: 4000, finishReason: 'stop',
})
const APP = 'A sleep tracker'

/** A mockup with Home (a link to Nights and one to a planned Settings) and Nights. */
function mockup(file: string | null = null) {
  const cache = new ScreenCache(file)
  const home = cache.addScreen(APP, null, ver('<h1>Home</h1><nav>Tabs</nav><button data-action="@nights: Last nights">Nights</button><button data-action="@settings: Settings">Settings</button>', 'Home'))!
  const nights = cache.addScreen(APP, '@nights: Last nights', ver('<h1>Nights</h1><button data-action="back">Back</button>', 'Nights'), { key: home.key, label: 'Nights' })!
  return { cache, home: home.key, nights: nights.key }
}

let server: ReturnType<typeof createServer> | null = null
afterEach(() => { server?.stop(true); server = null; delete process.env.UXWOZ_OWNER })
// A recording answers at once here: at its recorded pace a replay takes as long as the model took.
const start = (cache: ScreenCache) => (server = createServer({ port: 0, cache, fetch: fakeFetch, env, log: () => {}, sleep: async () => {} }))
const url = (path: string) => new URL(path, server!.url)
const post = (path: string, body: object, headers: Record<string, string> = {}) =>
  fetch(url(path), { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
const share = async (role: string, cap?: number) => (await (await post('/api/share', { app: APP, role, cap })).json()) as { token: string; url: string; role: string }

describe('sharing', () => {
  test('a link per role has a random hex token, is listed with its opens, and stops working when revoked', async () => {
    const { cache } = mockup()
    start(cache)
    const view = await share('view'), edit = await share('edit')
    expect(view.token).toMatch(/^[a-f0-9]{32}$/)
    expect(view.url).toBe(`${server!.url.origin}/s/${view.token}`)
    expect(edit).toMatchObject({ role: 'edit', cap: 20, used: 0 })
    expect((await post('/api/share', { app: APP, role: 'admin' })).status).toBe(400)
    expect((await post('/api/share', { app: 'Nothing here', role: 'view' })).status).toBe(404)
    await fetch(url(`/api/s/${view.token}/map`))
    const list = await (await fetch(url(`/api/shares?app=${encodeURIComponent(APP)}`))).json()
    expect(list.shares.map((s: any) => [s.role, s.opens])).toEqual([['view', 1], ['edit', 0]])
    expect((await post('/api/unshare', { token: view.token })).status).toBe(200)
    expect((await fetch(url(`/api/s/${view.token}/map`))).status).toBe(404)
    expect((await fetch(url(`/s/${view.token}`))).status).toBe(404)
    expect((await post('/api/unshare', { token: view.token })).status).toBe(404)
  })

  test('the player\'s map holds the drawn mocks\' showing versions and their parents, nothing else', async () => {
    const { cache, home, nights } = mockup()
    // Another design of Nights, then Undo: the first shows again, and the player reads that one.
    cache.addVersion(nights, ver('<h1>Nights, again</h1>', 'Nights'))
    cache.undo(nights)
    start(cache)
    const { token } = await share('view')
    const page = await fetch(url(`/s/${token}`))
    expect(page.status).toBe(200)
    const html = await page.text()
    expect(html).toContain('<html')
    expect(html).toContain(`<meta property="og:image" content="${server!.url.origin}/og.png">`)
    const map = await (await fetch(url(`/api/s/${token}/map`))).json()
    expect(map).toMatchObject({ role: 'view', app: APP, root: home })
    expect(map.screens.map((s: any) => [s.key, s.name, s.title, s.parent])).toEqual([[home, 'home', 'Home', null], [nights, 'nights', 'Nights', home]])
    expect(Object.keys(map)).toEqual(['role', 'app', 'name', 'theme', 'root', 'screens'])
    expect(Object.keys(map.screens[0])).toEqual(['key', 'name', 'title', 'html', 'device', 'parent'])
    expect(map.screens[1].html).toBe('<h1>Nights</h1><button data-action="back">Back</button>')
  })

  test('feedback and trips: a view link 403, a comment link stores them, thumbs and answers sent before stay, texts, lists and trips capped', async () => {
    const { cache, home, nights } = mockup()
    start(cache)
    const view = await share('view'), comment = await share('comment')
    const visitor = 'abcdef0123456789'
    const send = (token: string, body: object) => post(`/api/s/${token}/feedback`, { visitor, name: 'Ana', ...body })
    expect((await send(view.token, { kind: 'comment', screen: home, text: 'Nice' })).status).toBe(403)
    expect((await send(comment.token, { kind: 'comment', screen: home, text: 'Too busy', about: 'Nights' })).status).toBe(200)
    // Sent before XWZ096: a thumb and an answer. They stay, and no new one is taken.
    const old = { at: '2026-11-01T00:00:00Z', visitor, name: 'Ana', screen: home, title: 'Home' }
    cache.ownShared(APP).feedback.push({ id: 'a'.repeat(16), ...old, kind: 'thumb', up: false }, { id: 'b'.repeat(16), ...old, kind: 'done', text: 'Yes, for my kids' })
    expect((await send(comment.token, { kind: 'thumb', screen: home, up: true })).status).toBe(400)
    const late = await send(comment.token, { kind: 'done', text: 'Yes' })
    expect([late.status, (await late.json()).error]).toEqual([400, 'Please reload the page.'])
    // A dead control's answer is a comment with the control's label; kind 'dead' is no longer written.
    expect((await send(comment.token, { kind: 'comment', screen: home, text: 'My settings', label: 'Settings' })).status).toBe(200)
    expect((await send(comment.token, { kind: 'dead', screen: home, text: 'My settings', label: 'Settings' })).status).toBe(400)
    expect((await send(comment.token, { kind: 'comment', screen: home, text: 'x'.repeat(1001) })).status).toBe(400)
    expect((await send(comment.token, { kind: 'comment', screen: 'elsewhere', text: 'Hi' })).status).toBe(404)
    expect((await send(comment.token, { kind: 'comment', screen: home, text: '' })).status).toBe(400)
    expect((await post(`/api/s/${comment.token}/feedback`, { kind: 'comment', screen: home, text: 'Hi' }, { Origin: 'https://evil.example' })).status).toBe(403)
    // A trip is stored once per visit and replaced as it grows; a view link sends none.
    const trip = { id: '0123456789abcdef', visitor, name: 'Ana', screens: ['Home'], dead: [] }
    expect((await post(`/api/s/${view.token}/trip`, trip)).status).toBe(403)
    await post(`/api/s/${comment.token}/trip`, trip)
    await post(`/api/s/${comment.token}/trip`, { ...trip, screens: ['Home', 'Nights'], dead: ['Settings'] })
    const s = cache.sharedOf(APP)
    expect(s.feedback.map((f) => [f.kind, f.name, f.title, f.text ?? f.up])).toEqual([
      ['comment', 'Ana', 'Home', 'Too busy'], ['thumb', 'Ana', 'Home', false], ['done', 'Ana', 'Home', 'Yes, for my kids'], ['comment', 'Ana', 'Home', 'My settings'],
    ])
    expect(s.feedback[0]!.about).toBe('Nights')
    expect(s.feedback[3]!.label).toBe('Settings')
    expect(s.trips).toEqual([expect.objectContaining({ id: trip.id, screens: ['Home', 'Nights'], dead: ['Settings'] })])
    // At most 500 comments: the oldest go, and the thumb and the answer stay.
    for (let i = 0; i < 505; i++) s.feedback.push({ ...s.feedback[0]!, text: `n${i}` })
    await send(comment.token, { kind: 'comment', screen: nights, text: 'last' })
    expect(s.feedback.filter((f) => f.kind === 'comment')).toHaveLength(500)
    expect(s.feedback.filter((f) => f.kind !== 'comment')).toHaveLength(2)
    expect(s.feedback.at(-1)!.text).toBe('last')
    // A trip keeps at most 50 screens and 50 dead clicks.
    await post(`/api/s/${comment.token}/trip`, { ...trip, screens: Array(80).fill('Home'), dead: Array(80).fill('X') })
    expect([s.trips[0]!.screens.length, s.trips[0]!.dead.length]).toEqual([50, 50])
  })

  test('every link shows the theme the owner works in now; Mockup for links from before; only the owner changes it', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-theme-')), 'cache.json')
    const { cache } = mockup(file)
    start(cache)
    const theme = async (token: string) => (await (await fetch(url(`/api/s/${token}/map`))).json()).theme
    // A link made before themes were stored, or with none named: Mockup, as before.
    const old = await share('view')
    expect(await theme(old.token)).toBe('mockup')
    // A link made in Clean: that link and the old one both show Clean.
    const made = await (await post('/api/share', { app: APP, role: 'comment', theme: 'clean' })).json()
    expect([await theme(made.token), await theme(old.token)]).toEqual(['clean', 'clean'])
    expect((await (await fetch(url(`/api/shares?app=${encodeURIComponent(APP)}`))).json()).theme).toBe('clean')
    // The owner switches back: every link follows, and it is kept in the file.
    expect((await post('/api/share-theme', { app: APP, theme: 'mockup' })).status).toBe(200)
    expect(await theme(made.token)).toBe('mockup')
    expect(new ScreenCache(file).sharedOf(APP).theme).toBe('mockup')
    expect((await post('/api/share-theme', { app: APP, theme: 'neon' })).status).toBe(400)
    // An edit link cannot change it; a project with no links stores nothing.
    const edit = await share('edit')
    expect((await post('/api/share-theme', { app: APP, theme: 'clean' }, { 'x-uxwoz-share': edit.token })).status).toBe(403)
    expect(await theme(edit.token)).toBe('mockup')
    cache.addScreen('Another app', null, ver('<h1>Other</h1>', 'Other'))
    expect((await post('/api/share-theme', { app: 'Another app', theme: 'clean' })).status).toBe(200)
    expect(cache.sharedOf('Another app').theme).toBeUndefined()
  })

  test('an edit link reaches only its mockup, not the share routes; a cache hit is free, a model call counts, past the cap 429', async () => {
    const { cache, home, nights } = mockup()
    cache.addScreen('Another app', null, ver('<h1>Other</h1>', 'Other'))
    start(cache)
    const edit = await share('edit', 1), comment = await share('comment')
    const h = { 'x-uxwoz-share': edit.token }
    expect((await fetch(url(`/api/map?app=${encodeURIComponent(APP)}`), { headers: h })).status).toBe(200)
    expect((await fetch(url('/api/map?app=Another%20app'), { headers: h })).status).toBe(403)
    expect((await (await fetch(url('/api/apps'), { headers: h })).json()).apps.map((a: any) => a.app)).toEqual([APP])
    expect((await post('/api/delete-app', { app: APP }, h)).status).toBe(403)
    expect((await post('/api/share', { app: APP, role: 'edit' }, h)).status).toBe(403)
    expect((await fetch(url(`/api/map?app=${encodeURIComponent(APP)}`), { headers: { 'x-uxwoz-share': comment.token } })).status).toBe(403)
    // A cache hit costs nothing; an Edit counts; past the cap, 429.
    expect((await post('/api/screen', { app: APP, action: '@nights', from: home, label: 'Nights' }, h)).status).toBe(200)
    expect(cache.share(edit.token)!.share.used).toBe(0)
    const first = await post('/api/revise', { key: nights, change: 'Bigger title' }, h)
    expect(first.status).toBe(200)
    await first.text()
    const over = await post('/api/revise', { key: home, change: 'Bigger title' }, h)
    expect(over.status).toBe(429)
    expect((await over.json()).error).toBe('This link\'s budget is used up.')
    expect(cache.share(edit.token)!.share.used).toBe(1)
    // The owner has no cap.
    expect((await post('/api/revise', { key: home, change: 'Bigger title' })).status).toBe(200)
  })

  test('with UXWOZ_OWNER set, the app, mock addresses, the tour and the API need the owner\'s cookie; share links still work', async () => {
    const { cache } = mockup()
    const token = 'ab'.repeat(12)
    cache.ownShared(APP).shares.push({ token, role: 'comment', createdAt: '', used: 0, opens: 0 })
    process.env.UXWOZ_OWNER = 'sesame'
    start(cache)
    const home = await fetch(url('/'))
    expect(home.status).toBe(403)
    expect(await home.text()).toBe('This UXWoz is private.')
    expect((await fetch(url('/api/apps'))).status).toBe(401)
    expect((await post('/api/share', { app: APP, role: 'view' })).status).toBe(401)
    const secure = await fetch(url('/?owner=sesame'), { redirect: 'manual', headers: { 'x-forwarded-proto': 'https' } })
    expect(secure.headers.get('set-cookie')).toContain('; Secure')
    const enter = await fetch(url('/?owner=sesame'), { redirect: 'manual' })
    expect(enter.status).toBe(302)
    expect(enter.headers.get('set-cookie')).not.toContain('Secure')
    const cookie = enter.headers.get('set-cookie')!.split(';')[0]!
    expect(cookie).toBe('uxwoz_owner=sesame')
    expect((await fetch(url('/'), { headers: { cookie } })).status).toBe(200)
    // A mockup's address has the same gate as `/`; the secret's redirect keeps the address.
    const id = cache.get(cache.map(APP).root)!.mid!
    expect((await fetch(url(`/m/${id}/ab`))).status).toBe(403)
    expect((await fetch(url(`/m/${id}`))).status).toBe(403)
    expect((await fetch(url(`/m/${id}/ab`), { headers: { cookie } })).status).toBe(200)
    expect((await fetch(url(`/m/${id}/ab?owner=sesame`), { redirect: 'manual' })).headers.get('location')).toBe(`/m/${id}/ab`)
    // The tour's pages too.
    for (const p of ['/tour', '/tour/meet-woz']) {
      expect((await fetch(url(p))).status).toBe(403)
      expect((await fetch(url(p), { headers: { cookie } })).status).toBe(200)
    }
    expect((await fetch(url('/api/tour'))).status).toBe(401)
    expect((await fetch(url('/api/apps'), { headers: { cookie } })).status).toBe(200)
    expect((await fetch(url(`/api/s/${token}/map`))).status).toBe(200)
    expect((await fetch(url(`/s/${token}`))).status).toBe(200)
  })

  test('behind a proxy that ends HTTPS: POSTs from the page pass, a foreign Origin is refused, links are https, /healthz is open', async () => {
    const { cache } = mockup()
    process.env.UXWOZ_OWNER = 'sesame'
    start(cache)
    const cookie = 'uxwoz_owner=sesame'
    const proxy = { Host: 'uxwoz.example', 'X-Forwarded-Proto': 'https', cookie }
    const health = await fetch(url('/healthz'), { headers: { Host: 'uxwoz.example' } })
    expect([health.status, await health.text()]).toEqual([200, 'ok'])
    const made = await post('/api/share', { app: APP, role: 'view' }, { ...proxy, Origin: 'https://uxwoz.example' })
    expect(made.status).toBe(200)
    const view = await made.json()
    expect(view.url).toBe(`https://uxwoz.example/s/${view.token}`)
    expect((await post('/api/share', { app: APP, role: 'view' }, { ...proxy, Origin: 'https://evil.example' })).status).toBe(403)
    expect((await post('/api/share', { app: APP, role: 'view' }, { ...proxy, Origin: 'null' })).status).toBe(403)
    const page = await (await fetch(url(`/s/${view.token}`), { headers: proxy })).text()
    expect(page).toContain('<meta property="og:image" content="https://uxwoz.example/og.png">')
    // A proxy that rewrites Host says the browser's host in X-Forwarded-Host.
    const inner = { Host: 'internal:8080', 'X-Forwarded-Host': 'uxwoz.example', 'X-Forwarded-Proto': 'https', cookie }
    const again = await post('/api/share', { app: APP, role: 'view' }, { ...inner, Origin: 'https://uxwoz.example' })
    expect([again.status, (await again.json()).url.startsWith('https://uxwoz.example/s/')]).toEqual([200, true])
    expect((await post('/api/share', { app: APP, role: 'view' }, { ...inner, Origin: 'https://internal:8080' })).status).toBe(403)
  })

  test('an edit link\'s scope reads a POST\'s body, refuses an app or key that is not a string, and cannot delete its Home', async () => {
    const { cache, home, nights } = mockup()
    cache.addScreen('Another app', null, ver('<h1>Other</h1>', 'Other'))
    start(cache)
    const h = { 'x-uxwoz-share': (await share('edit')).token }
    // 1. The query names this mockup, the body another (or the other way round): refused.
    expect((await post(`/api/box?app=${encodeURIComponent(APP)}`, { app: 'Another app', op: 'visit' }, h)).status).toBe(403)
    expect((await post('/api/box?app=Another%20app', { app: APP, op: 'seen', box: 'rules' }, h)).status).toBe(403)
    // 2. An array or object key never reaches the route.
    expect((await post('/api/delete', { key: ['another app'] }, h)).status).toBe(403)
    expect((await post('/api/map', { app: { x: 1 } }, h)).status).toBe(403)
    expect(cache.get('another app')).toBeDefined()
    // 4. Its own first screen (the whole mockup) stays; another screen may go.
    expect((await post('/api/delete', { key: home }, h)).status).toBe(403)
    expect(cache.get(home)).toBeDefined()
    expect((await post('/api/delete', { key: nights }, h)).status).toBe(200)
  })

  test('an edit link: every project and mock a request names must be the link\'s own, each by itself', async () => {
    const { cache, home, nights } = mockup()
    const other = cache.addScreen('Another app', null, ver('<h1>Other</h1>', 'Other'))!.key
    cache.addVersion(other, ver('<h1>Other 2</h1>', 'Other 2'))
    const mine = '@more: More'
    start(cache)
    const h = { 'x-uxwoz-share': (await share('edit')).token }
    const before = JSON.stringify([cache.map('Another app'), cache.map(APP)])
    const q = '?app=Another%20app', own = `?app=${encodeURIComponent(APP)}`
    const bodies: [string, object][] = [
      ['/api/undo', { app: APP, key: other }], ['/api/undo', { key: other }], ['/api/undo', { app: 'Another app', key: nights }],
      ['/api/revise', { app: APP, key: other, change: 'Bigger' }], ['/api/revise', { app: APP, key: other }], ['/api/revise', { app: 'Another app', key: home }],
      ['/api/delete', { app: APP, key: other }], ['/api/delete', { app: 'Another app', key: nights }], ['/api/delete', { app: APP, key: home }],
      ['/api/screen', { app: 'Another app', key: home, action: mine }], ['/api/screen', { app: APP, key: other, action: mine }], ['/api/screen', { app: APP, key: home, action: mine, from: other }],
      ['/api/box', { app: 'Another app', key: home, box: 'rules', op: 'add', text: 'Be kind' }], ['/api/box', { app: APP, key: other, box: 'rules', op: 'add', text: 'Be kind' }],
      [`/api/undo${q}`, { app: APP, key: nights }], [`/api/undo${own}`, { key: other }],
      [`/api/map${q}`, { app: APP }], [`/api/export${q}`, { app: APP }],
    ]
    for (const [path, body] of bodies) expect([path, body, (await post(path, body, h)).status]).toEqual([path, body, 403])
    for (const path of ['/api/map', '/api/export']) expect((await fetch(url(path + q), { headers: h })).status).toBe(403)
    expect(JSON.stringify([cache.map('Another app'), cache.map(APP)])).toBe(before)
  })

  test('an edit link\'s request must name what its route works on', async () => {
    const { cache, home, nights } = mockup()
    const dots = cache.addScreen('!!!', null, ver('<h1>Dots</h1>', 'Dots'))!.key
    cache.addVersion(dots, ver('<h1>Dots 2</h1>', 'Dots 2'))
    start(cache)
    const h = { 'x-uxwoz-share': (await share('edit')).token }
    const before = JSON.stringify([cache.map('!!!'), cache.map(APP)])
    for (const path of ['/api/undo', '/api/revise', '/api/delete']) for (const body of [{}, { app: APP }, { key: '' }, { app: APP, key: '' }, { app: APP, key: null }, { app: APP, from: nights }])
      expect([path, body, (await post(path, body, h)).status]).toEqual([path, body, 403])
    for (const path of ['/api/screen', '/api/box']) for (const body of [{}, { key: home }, { app: '' }, { app: '!!!' }, { app: ' ', key: home }])
      expect([path, body, (await post(path, { box: 'rules', op: 'add', text: 'Be kind', ...body }, h)).status]).toEqual([path, body, 403])
    for (const path of ['/api/map', '/api/export', '/api/map?app=', '/api/export?app=']) expect((await fetch(url(path), { headers: h })).status).toBe(403)
    expect(JSON.stringify([cache.map('!!!'), cache.map(APP)])).toBe(before)
    // A project whose key is empty has no working edit link.
    const none = await (await post('/api/share', { app: '!!!', role: 'edit' })).json()
    expect((await post('/api/undo', { key: '' }, { 'x-uxwoz-share': none.token })).status).toBe(403)
  })

  test('every sentence the app takes gives keys it takes, however long they are normalized', async () => {
    const { cache } = mockup()
    start(cache)
    const action = `@${'n'.repeat(499)}`
    for (const app of ['…x'.repeat(1000), '㌖'.repeat(2000), 'ﷺ'.repeat(1666), '"'.repeat(1999) + 'a']) {
      const draw = async (body: object) => { const r = await post('/api/screen', { app, ...body }); return [r.status, (await r.text()).includes('"type":"done"')] }
      expect(await draw({})).toEqual([200, true])
      const home = cache.find(app, null)!.key
      expect(await draw({ action, from: home, label: 'N' })).toEqual([200, true])
      const mock = cache.find(app, action)!.key
      expect(await draw({ action: '@next: Next', from: mock, label: 'Next' })).toEqual([200, true])
      const h = { 'x-uxwoz-share': (await (await post('/api/share', { app, role: 'edit' })).json()).token }
      for (const [path, body] of [['/api/revise', { key: mock, change: 'Bigger' }], ['/api/undo', { key: mock }], ['/api/delete', { key: mock }]] as const) {
        const r = await post(path, body, h)
        await r.text()
        expect([path, r.status]).toEqual([path, 200])
      }
      expect((await post('/api/delete', { key: home })).status).toBe(200)
    }
    expect((await post('/api/screen', { app: 'ﷺ'.repeat(2000) })).status).toBe(400)
  })

  test('a body over 64 KB is 413 on every route, its length stated or not; other requests go on while one is open', async () => {
    const { cache, home } = mockup()
    process.env.UXWOZ_OWNER = 'sesame'
    server = createServer({ port: 0, cache, fetch: fakeFetch, env, log: () => {}, public: true })
    const cookie = { cookie: 'uxwoz_owner=sesame', 'Content-Type': 'application/json' }
    const { token } = await (await post('/api/share', { app: APP, role: 'comment' }, cookie)).json()
    const bytes = (s: string) => new TextEncoder().encode(s)
    /** A body sent piece by piece, with no length, on its own connection; `ended` false leaves it open. */
    const send = (path: string, parts: string[], ended = true, signal?: AbortSignal) => fetch(url(path), { method: 'POST', headers: cookie, signal, keepalive: false, body: new ReadableStream({
      start(c) { for (const p of parts) c.enqueue(bytes(p)); if (ended) c.close() },
    }) })
    const big = ['{"pad":"', ...Array(20).fill('a'.repeat(10_000)), '"}']
    for (const path of ['screen', 'revise', 'undo', 'box', 'delete', 'delete-app', 'share', 'unshare', 'feedback', 'step', 'signin', 'verify', 'signout', 'ask', 'admin', 'map', 'me', `s/${token}/feedback`, `s/${token}/trip`].map((p) => `/api/${p}`).concat('/healthz'))
      expect([path, (await send(path, big)).status]).toEqual([path, 413])
    // Answered at the limit, though the body never ends.
    expect((await send('/api/undo', big.slice(0, -1), false)).status).toBe(413)
    // Within the limit, sent in pieces, it works.
    expect((await send(`/api/s/${token}/feedback`, ['{"kind":"comment","name":"Ana","text":"Hi",', `"screen":"${home}"}`])).status).toBe(200)
    const stop = new AbortController()
    const open = send('/api/undo', ['{"key":'], false, stop.signal).catch(() => null)
    expect((await fetch(url('/healthz'))).status).toBe(200)
    expect((await post('/api/box', { app: APP, box: 'rules', op: 'seen' }, cookie)).status).toBe(200)
    stop.abort()
    await open
  })

  test('an edit link does all its work on its own project: draw, click, Another, Edit, Undo, Redo, Rules, Export, delete, rename', async () => {
    const { cache, home, nights } = mockup()
    start(cache)
    const h = { 'x-uxwoz-share': (await share('edit')).token }
    const ok = async (path: string, body: object) => {
      const r = await post(path, body, h), text = await r.text()
      expect([path, body, r.status, text.includes('"type":"error"')]).toEqual([path, body, 200, false])
      return text
    }
    await ok('/api/screen', { app: APP, action: '@settings: Settings', from: home, label: 'Settings' })
    const settings = cache.find(APP, '@settings')!.key
    expect(cache.get(settings)!.parent!.key).toBe(home)
    await ok('/api/screen', { app: APP, action: '@help: Help', from: null })
    await ok('/api/revise', { key: nights })
    // Versions are told apart by their time.
    await Bun.sleep(5)
    await ok('/api/revise', { app: APP, key: nights, change: 'Bigger title' })
    const last = cache.get(nights)!.versions.at(-1)!.createdAt
    await ok('/api/undo', { key: nights })
    expect(cache.get(nights)!.redo).toHaveLength(1)
    await ok('/api/undo', { key: nights, at: last })
    expect(cache.get(nights)!.redo).toBeUndefined()
    await ok('/api/box', { app: APP, box: 'rules', op: 'add', text: 'Big buttons' })
    const id = cache.map(APP).boxes.rules[0]!.id
    await ok('/api/box', { app: APP, box: 'rules', op: 'set', id, text: 'Bigger buttons' })
    await ok('/api/box', { app: APP, box: 'rules', op: 'seen' })
    await ok('/api/box', { app: APP, box: 'rules', op: 'delete', id })
    await ok('/api/box', { app: APP, box: 'rules', op: 'undo-box' })
    expect((await fetch(url(`/api/export?app=${encodeURIComponent(APP)}`), { headers: h })).status).toBe(200)
    await ok('/api/delete', { key: settings })
    await ok('/api/revise', { key: home, prompt: 'A nap tracker' })
    expect(cache.get('a nap tracker')).toBeDefined()
    // The link follows the project to its new name.
    await ok('/api/undo', { key: 'a nap tracker » @nights' })
    expect((await fetch(url('/api/map?app=A%20nap%20tracker'), { headers: h })).status).toBe(200)
  })

  test('every route answers 400 to a project, a mock or an action that is too long, or that is no text', async () => {
    const { cache, home } = mockup()
    start(cache)
    const h = { 'x-uxwoz-share': (await share('edit')).token }
    const app = 'a'.repeat(60_000)
    for (const path of ['screen', 'revise', 'undo', 'box', 'delete', 'delete-app', 'share', 'share-theme', 'unshare', 'feedback', 'step', 'map', 'export', 'shares', 'apps', 'config'].map((p) => `/api/${p}`))
      for (const body of [{ app }, { app: 'a'.repeat(2001) }, { key: app }, { from: app, app: APP }, { app: APP, action: app }]) for (const headers of [{}, h])
        expect([path, (await post(path, body, headers)).status]).toEqual([path, 400])
    for (const path of ['/api/map', '/api/export', '/api/shares']) expect((await fetch(url(`${path}?app=${'a'.repeat(2001)}`))).status).toBe(400)
    for (const body of [{ key: [home] }, { app: [APP] }]) expect((await post('/api/delete', body)).status).toBe(400)
    // Spaces around a prompt do not count, and a prompt of the full length works.
    expect((await post('/api/box', { app: `  ${APP}  `, box: 'rules', op: 'seen' }, h)).status).toBe(200)
    expect((await fetch(url(`/api/map?app=${'a'.repeat(2000)}`))).status).toBe(200)
    // A rule far too long is refused as any long rule is.
    expect((await (await post('/api/box', { app: APP, box: 'rules', op: 'add', text: 'a' + '\u0301\u0323'.repeat(14_000) }, h)).json()).error).toBe('A rule is at most 120 characters: this one has 28001.')
  })

  test('a click\'s from must be a mock of the same project: an edit link gets 403, the owner\'s click hangs under none', async () => {
    const { cache, home } = mockup()
    const other = cache.addScreen('Another app', null, ver('<h1>Other</h1>', 'Other'))!
    start(cache)
    const h = { 'x-uxwoz-share': (await share('edit')).token }
    expect((await post('/api/screen', { app: APP, action: '@nights', from: other.key, label: 'x' }, h)).status).toBe(403)
    expect((await post('/api/screen', { app: APP, action: '@nights', from: 7, label: 'x' }, h)).status).toBe(403)
    await (await post('/api/screen', { app: APP, action: '@settings: Settings', from: other.key, label: 'x' })).text()
    expect(cache.find(APP, '@settings')!.parent).toBeNull()
    expect(cache.get(home)).toBeDefined()
  })

  test('a request a recording answers takes no unit of an edit link\'s budget', async () => {
    const plants = STARTERS.find((s) => s.id === 'plants')!.prompt, rec = recordingFor(plants, 'small-phone')!
    const cache = new ScreenCache()
    const home = cache.addScreen(plants, null, { ...ver(recordedHtml(rec.screens.home!.designs[0]!), 'Home'), device: 'small-phone', costUsd: 0 })!
    start(cache)
    const edit = await (await post('/api/share', { app: plants, role: 'edit', cap: 1 })).json()
    const h = { 'x-uxwoz-share': edit.token }
    const evs = (await (await post('/api/revise', { key: home.key }, h)).text()).trim().split('\n').map((l) => JSON.parse(l))
    expect(evs.at(-1).type).toBe('done')
    expect(cache.get(home.key)!.versions.at(-1)!.costUsd).toBe(0)
    expect(cache.share(edit.token)!.share.used).toBe(0)
  })

  test('the player\'s words say mock, never mockup or screen; it waits for no size from its frame', () => {
    const html = readFileSync(new URL('../packages/web/src/player.html', import.meta.url), 'utf8')
    const ts = readFileSync(new URL('../packages/web/src/player.ts', import.meta.url), 'utf8')
    const words = [...html.matchAll(/(?:title|content|aria-label)="([^"]*)"|<title>([^<]*)/g)].map((m) => m[1] ?? m[2]).join(' | ')
    expect(words).toContain('UXWoz mock')
    expect(words).not.toMatch(/mockup|screen/i)
    // The player's frame reports no size: the player never waits for one.
    expect(ts).not.toContain("'size'")
  })

  test('XWZ022: a dead link is the player\'s page with 404 that says so, with Go to UXWoz, read from the server once', async () => {
    const { cache } = mockup()
    start(cache)
    // The page is read from this server once, not on every hit.
    const plain = globalThis.fetch
    let reads = 0
    globalThis.fetch = ((input: any, init?: any) => { if (String(input).endsWith('/_player')) reads++; return plain(input, init) }) as typeof fetch
    try {
      for (const bad of ['deadbeef', 'deadbeef', '00ff']) {
        const res = await fetch(url(`/s/${bad}`))
        expect(res.status).toBe(404)
        expect(res.headers.get('content-type')).toContain('text/html')
        const html = await res.text()
        // Says so at once: no stage, no Loading…, the note and its way to the site.
        expect(html).toContain('id="stage" hidden')
        expect(html).not.toContain('Loading…')
        expect(html).toContain('<div id="note" class="note"><p>This link does not work any more.</p><a href="/">Go to UXWoz</a></div>')
      }
    } finally { globalThis.fetch = plain }
    expect(reads).toBe(1)
  })

  test('the player page is fetched from this server, whatever Host the request names', async () => {
    const { cache } = mockup()
    start(cache)
    const { token } = await share('comment')
    const res = await fetch(url(`/s/${token}`), { headers: { Host: 'evil.example:9' } })
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('<html')
  })

  test('a control whose action names no mock leads nowhere; back, home and @names lead somewhere', () => {
    expect(linkTarget('Open settings')).toBeNull()
    expect(linkTarget('back')).toEqual({ back: true })
    expect(linkTarget('home')).toEqual({ name: 'home' })
    expect(linkTarget('@nights: Last nights')).toEqual({ name: 'nights' })
  })

  test('visitors cannot flood: a big body 413, the file saved at most once a second and never on a GET', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-')), 'cache.json')
    const { cache, home } = mockup(file)
    start(cache)
    const { token } = await share('comment')
    const before = statSync(file).mtimeMs
    await fetch(url(`/api/s/${token}/map`))
    await fetch(url(`/api/shares?app=${encodeURIComponent('Nothing here')}`))
    expect(statSync(file).mtimeMs).toBe(before)
    expect((await post(`/api/s/${token}/feedback`, { kind: 'comment', screen: home, text: 'x'.repeat(70_000) })).status).toBe(413)
    for (const text of ['one', 'two']) await post(`/api/s/${token}/feedback`, { visitor: 'abcdef0123456789', name: 'Ana', kind: 'comment', screen: home, text })
    expect(readFileSync(file, 'utf8')).not.toContain('"two"')
    await Bun.sleep(1100)
    expect(JSON.parse(readFileSync(file, 'utf8')).shared['a sleep tracker'].feedback.map((f: any) => f.text)).toEqual(['one', 'two'])
    expect(JSON.parse(readFileSync(file, 'utf8')).shared['nothing here']).toBeUndefined()
  })

  test('nothing is stored without a name; with one, the anchor is kept (a bad tag or place dropped) and an id comes back', async () => {
    const { cache, home } = mockup()
    start(cache)
    const { token } = await share('comment')
    const visitor = 'abcdef0123456789'
    for (const name of [undefined, '', '   ']) {
      const res = await post(`/api/s/${token}/feedback`, { visitor, name, kind: 'comment', screen: home, text: 'Hi' })
      expect(res.status).toBe(400)
      expect((await res.json()).error).toBe('Type your name first.')
    }
    expect((await post(`/api/s/${token}/trip`, { id: '0123456789abcdef', visitor, screens: ['Home'], dead: [] })).status).toBe(400)
    expect(cache.sharedOf(APP)).toMatchObject({ feedback: [], trips: [] })
    const res = await post(`/api/s/${token}/feedback`, { visitor, name: 'Ana', kind: 'comment', screen: home, text: 'Bigger', about: 'Nights', tag: 'button', nth: 1 })
    const { ok, id } = await res.json()
    expect(ok).toBe(true)
    expect(id).toMatch(/^[a-f0-9]{16}$/)
    expect(cache.sharedOf(APP).feedback[0]).toMatchObject({ id, name: 'Ana', about: 'Nights', tag: 'button', nth: 1 })
    // A bad tag or place is dropped; the words stay.
    await post(`/api/s/${token}/feedback`, { visitor, name: 'Ana', kind: 'comment', screen: home, text: 'x', about: 'Nights', tag: 'BUTTON<', nth: 1000 })
    expect(cache.sharedOf(APP).feedback[1]).not.toHaveProperty('tag')
    expect(cache.sharedOf(APP).feedback[1]).not.toHaveProperty('nth')
  })

  test('XWZ096: a reviewer changes or deletes only their own comment, and not one the owner resolved; the owner sees the new words', async () => {
    const { cache, home } = mockup()
    start(cache)
    const view = await share('view'), { token } = await share('comment')
    const ana = 'aaaaaaaaaaaaaaaa', bo = 'bbbbbbbbbbbbbbbb'
    const send = (visitor: string, body: object, t = token) => post(`/api/s/${t}/feedback`, { visitor, name: 'Someone', ...body })
    const { id, at } = await (await post(`/api/s/${token}/feedback`, { visitor: ana, name: 'Ana', kind: 'comment', screen: home, text: 'Too busy', about: 'Nights', tag: 'button', nth: 0 })).json()
    const seen = async () => (await (await fetch(url(`/api/shares?app=${encodeURIComponent(APP)}`))).json()).feedback
    expect((await send(ana, { id, text: '  Too busy at night ' })).status).toBe(200)
    expect(await seen()).toEqual([{ id, at, visitor: ana, name: 'Ana', screen: home, title: 'Home', kind: 'comment', text: 'Too busy at night', about: 'Nights', tag: 'button', nth: 0 }])
    // Not another's, not by a made-up visitor, not through a view link, not with bad words.
    expect((await send(bo, { id, text: 'Hacked' })).status).toBe(404)
    expect((await send(bo, { id, remove: true })).status).toBe(404)
    expect((await send('nope', { id, remove: true })).status).toBe(404)
    expect((await send(ana, { id, remove: true }, view.token)).status).toBe(403)
    expect((await send(ana, { id, text: ' ' })).status).toBe(400)
    expect((await send(ana, { id, text: 'x'.repeat(1001) })).status).toBe(400)
    // Resolved: it stays. Opened again: it can go.
    await post('/api/feedback', { app: APP, id, resolved: true })
    expect((await send(ana, { id, text: 'Later' })).status).toBe(409)
    expect((await send(ana, { id, remove: true })).status).toBe(409)
    expect((await seen())[0].text).toBe('Too busy at night')
    await post('/api/feedback', { app: APP, id, resolved: false })
    expect((await send(ana, { id, remove: true })).status).toBe(200)
    // Its place stays, so no number changes; its words, its part and the name are gone, for the owner and the reviewer.
    const gone = [{ id, at, visitor: ana, name: '', screen: home, title: '', kind: 'gone' }]
    expect(await seen()).toEqual(gone)
    expect((await (await fetch(url(`/api/s/${token}/feedback?visitor=${ana}`))).json()).feedback).toEqual(gone)
    expect((await send(ana, { id, text: 'Back' })).status).toBe(404)
    // The answer was lost and it is deleted again: that is no failure. Another's stays unknown.
    expect([(await send(ana, { id, remove: true })).status, (await send(bo, { id, remove: true })).status]).toEqual([200, 404])
    expect((await post('/api/feedback', { app: APP, id, resolved: true })).status).toBe(404)
  })

  test('a reviewer gets back only their own feedback; a view link gets 403', async () => {
    const { cache, home } = mockup()
    start(cache)
    const view = await share('view'), { token } = await share('comment')
    const ana = 'aaaaaaaaaaaaaaaa', bo = 'bbbbbbbbbbbbbbbb'
    await post(`/api/s/${token}/feedback`, { visitor: ana, name: 'Ana', kind: 'comment', screen: home, text: 'Mine' })
    await post(`/api/s/${token}/feedback`, { visitor: ana, name: 'Ana', kind: 'comment', screen: home, text: 'Mine too', about: 'Nights', tag: 'button', nth: 0 })
    await post(`/api/s/${token}/feedback`, { visitor: bo, name: 'Bo', kind: 'comment', screen: home, text: 'Theirs' })
    const get = (t: string, v: string) => fetch(url(`/api/s/${t}/feedback?visitor=${v}`))
    const got = (await (await get(token, ana)).json()).feedback
    expect(got.map((f: any) => [f.name, f.text])).toEqual([['Ana', 'Mine'], ['Ana', 'Mine too']])
    expect((await (await get(token, 'nope')).json()).feedback).toEqual([])
    expect((await (await get(token, 'cccccccccccccccc')).json()).feedback).toEqual([])
    expect((await get(view.token, ana)).status).toBe(403)
  })

  test('only the owner resolves and reopens a comment, which the reviewer then sees; not an edit link, not a browser without the cookie', async () => {
    const { cache, home } = mockup()
    start(cache)
    const { token } = await share('comment'), edit = await share('edit')
    const visitor = 'aaaaaaaaaaaaaaaa'
    const { id } = await (await post(`/api/s/${token}/feedback`, { visitor, name: 'Ana', kind: 'comment', screen: home, text: 'Hi' })).json()
    expect((await post('/api/feedback', { app: APP, id, resolved: true })).status).toBe(200)
    const resolved = cache.sharedOf(APP).feedback[0]!.resolved
    expect(new Date(resolved!).getTime()).toBeGreaterThan(0)
    expect((await (await fetch(url(`/api/s/${token}/feedback?visitor=${visitor}`))).json()).feedback[0].resolved).toBe(resolved)
    expect((await post('/api/feedback', { app: APP, id, resolved: false })).status).toBe(200)
    expect(cache.sharedOf(APP).feedback[0]).not.toHaveProperty('resolved')
    expect((await post('/api/feedback', { app: APP, id: 'ffffffffffffffff', resolved: true })).status).toBe(404)
    expect((await post('/api/feedback', { app: APP, id, resolved: true }, { 'x-uxwoz-share': edit.token })).status).toBe(403)
    expect(cache.sharedOf(APP).feedback[0]).not.toHaveProperty('resolved')
    // The ids and anchors reach the owner's list.
    expect((await (await fetch(url(`/api/shares?app=${encodeURIComponent(APP)}`))).json()).feedback[0].id).toBe(id)
    server!.stop(true)
    process.env.UXWOZ_OWNER = 'sesame'
    start(cache)
    expect((await post('/api/feedback', { app: APP, id, resolved: true })).status).toBe(401)
    expect((await post('/api/feedback', { app: APP, id, resolved: true }, { cookie: 'uxwoz_owner=sesame' })).status).toBe(200)
  })

  test('the backup is the cache file as saved, for the owner only, never through a link, and loads back the same', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-')), 'cache.json')
    const { cache, home } = mockup(file)
    const shares = cache.ownShared(APP).shares
    const tok = (n: number) => String(n).padStart(32, '0')
    shares.push(...(['view', 'comment', 'edit'] as const).map((role, i) => ({ token: tok(i + 1), role, createdAt: '', used: 0, opens: 0 })))
    process.env.UXWOZ_OWNER = 'sesame'
    start(cache)
    const visitor = 'abcdef0123456789'
    await post(`/api/s/${tok(2)}/feedback`, { visitor, name: 'Ana', kind: 'comment', screen: home, text: 'Nice' })
    await post(`/api/s/${tok(2)}/trip`, { id: '0123456789abcdef', visitor, name: 'Ana', screens: ['Home'], dead: [] })
    const owner = { cookie: 'uxwoz_owner=sesame' }
    // No cookie, a view, a comment and an edit link: refused, also with the owner's cookie beside a link.
    expect((await fetch(url('/api/backup'))).status).toBe(401)
    expect((await fetch(url('/api/backup'), { headers: { cookie: 'uxwoz_owner=wrong' } })).status).toBe(401)
    for (const n of [1, 2, 3]) expect((await fetch(url('/api/backup'), { headers: { 'x-uxwoz-share': tok(n) } })).status).toBe(403)
    expect((await fetch(url('/api/backup'), { headers: { 'x-uxwoz-share': tok(3), ...owner } })).status).toBe(403)
    const res = await fetch(url('/api/backup'), { headers: owner })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('application/json')
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="screen-cache.json"')
    expect(res.headers.get('cache-control')).toBe('no-store')
    const text = await res.text()
    cache.save()
    expect(text).toBe(readFileSync(file, 'utf8'))
    expect(Object.values(JSON.parse(text).shared)[0]).toMatchObject({ feedback: [{ text: 'Nice' }], trips: [{ id: '0123456789abcdef' }] })
    // Loaded as a new cache, it serves the same mockups and the same map.
    const apps = await (await fetch(url('/api/apps'), { headers: owner })).json()
    const map = await (await fetch(url(`/api/map?app=${encodeURIComponent(APP)}`), { headers: owner })).json()
    const copy = join(mkdtempSync(join(tmpdir(), 'uxwoz-')), 'backup.json')
    await Bun.write(copy, text)
    const loaded = new ScreenCache(copy)
    expect(JSON.parse(loaded.serialize())).toEqual(JSON.parse(text))
    server!.stop(true)
    start(loaded)
    expect(await (await fetch(url('/api/apps'), { headers: owner })).json()).toEqual(apps)
    expect(await (await fetch(url(`/api/map?app=${encodeURIComponent(APP)}`), { headers: owner })).json()).toEqual(map)
    // Without UXWOZ_OWNER it answers like any other route, but never through an edit link.
    server!.stop(true)
    delete process.env.UXWOZ_OWNER
    start(loaded)
    expect((await fetch(url('/api/backup'))).status).toBe(200)
    expect((await fetch(url('/api/backup'), { headers: { 'x-uxwoz-share': tok(3) } })).status).toBe(403)
  })

  test('feedback saved before names and ids loads, each given an id that stays the same across loads', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-')), 'cache.json')
    const { cache, home } = mockup(file)
    const old = { at: '2026-11-01T00:00:00Z', visitor: 'abcdef0123456789', name: 'Someone', screen: home, title: 'Home' }
    cache.ownShared(APP).feedback.push(
      { ...old, kind: 'dead', text: 'My settings', label: 'Settings' } as any,
      { ...old, kind: 'done', text: 'Yes' } as any,
      { ...old, kind: 'done', text: 'Yes' } as any,
    )
    cache.save()
    const a = new ScreenCache(file).sharedOf(APP).feedback, b = new ScreenCache(file).sharedOf(APP).feedback
    expect(a.map((f) => [f.name, f.kind])).toEqual([['Someone', 'dead'], ['Someone', 'done'], ['Someone', 'done']])
    for (const f of a) expect(f.id).toMatch(/^[a-f0-9]{16}$/)
    expect(new Set(a.map((f) => f.id)).size).toBe(3)
    expect(b.map((f) => f.id)).toEqual(a.map((f) => f.id))
  })
})
