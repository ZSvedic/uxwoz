// Sharing: links per role, the player's map, feedback and trips, the edit link's cap, the owner's gate (no cassette: a fake provider).
import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_MODEL, MODELS, STARTERS, ScreenCache, linkTarget, recordedHtml, recordingFor, type Fetch, type Version } from '@uxwoz/core'
import { createServer } from '@uxwoz/web/src/server.ts'

const env = { OPENROUTER_API_KEY: 'fake' }
const reply = (html: string) => `data: ${JSON.stringify({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: html }, finish_reason: 'stop' }], usage: { cost: 0.001 } })}\n\n`
/** Every model call gets the same small screen; filing cannot read it and fails quietly. */
const fakeFetch: Fetch = async () => new Response(reply('<title>Changed</title><h1>Changed</h1>'))
const ver = (html: string, name: string): Version => ({
  html, name, model: DEFAULT_MODEL, servedModel: null, createdAt: '2026-11-09T00:00:00Z', device: 'phone',
  costUsd: 0.001, costEstimated: false, firstChunkMs: 900, totalMs: 4000, finishReason: 'stop',
})
const APP = 'A sleep tracker'

/** A mockup with Home (a link to Nights and one to a planned Settings), Nights, and a component. */
function mockup(file: string | null = null) {
  const cache = new ScreenCache(file)
  const home = cache.addScreen(APP, null, ver('<h1>Home</h1><div data-component="tab-bar"></div><button data-action="@nights: Last nights">Nights</button><button data-action="@settings: Settings">Settings</button>', 'Home'))!
  const nights = cache.addScreen(APP, '@nights: Last nights', ver('<h1>Nights</h1><button data-action="back">Back</button>', 'Nights'), { key: home.key, label: 'Nights' })!
  cache.addComponent(APP, 'tab-bar', 'every screen', ver('<nav>Tabs</nav>', 'tab-bar'), 'filing')
  return { cache, home: home.key, nights: nights.key }
}

let server: ReturnType<typeof createServer> | null = null
afterEach(() => { server?.stop(true); server = null; delete process.env.UXWOZ_OWNER })
// A recording answers at once here: at its recorded pace a replay takes as long as the model took.
const start = (cache: ScreenCache) => (server = createServer({ port: 0, cache, fetch: fakeFetch, env, log: () => {}, fileWaitMs: 0, sleep: async () => {} }))
const url = (path: string) => new URL(path, server!.url)
const post = (path: string, body: object, headers: Record<string, string> = {}) =>
  fetch(url(path), { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
const share = async (role: string, cap?: number) => (await (await post('/api/share', { app: APP, role, cap })).json()) as { token: string; url: string; role: string }

describe('sharing', () => {
  test('a link per role is made with a random token, listed with its usage, and revoked', async () => {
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

  test('the player gets the drawn screens\' versions showing, their parents and the components, nothing else', async () => {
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
    expect(map).toMatchObject({ role: 'view', app: APP, root: home, components: { 'tab-bar': '<nav>Tabs</nav>' } })
    expect(map.screens.map((s: any) => [s.key, s.name, s.title, s.parent])).toEqual([[home, 'home', 'Home', null], [nights, 'nights', 'Nights', home]])
    expect(Object.keys(map)).toEqual(['role', 'app', 'theme', 'root', 'components', 'screens'])
    expect(Object.keys(map.screens[0])).toEqual(['key', 'name', 'title', 'html', 'device', 'parent'])
    expect(map.screens[1].html).toBe('<h1>Nights</h1><button data-action="back">Back</button>')
  })

  test('feedback: a view link gets 403, a comment link stores it, one thumb per visitor and screen, texts and lists capped', async () => {
    const { cache, home, nights } = mockup()
    start(cache)
    const view = await share('view'), comment = await share('comment')
    const visitor = 'abcdef0123456789'
    const send = (token: string, body: object) => post(`/api/s/${token}/feedback`, { visitor, name: 'Ana', ...body })
    expect((await send(view.token, { kind: 'comment', screen: home, text: 'Nice' })).status).toBe(403)
    expect((await send(comment.token, { kind: 'comment', screen: home, text: 'Too busy', about: 'Nights' })).status).toBe(200)
    expect((await send(comment.token, { kind: 'thumb', screen: home, up: true })).status).toBe(200)
    expect((await send(comment.token, { kind: 'thumb', screen: home, up: false })).status).toBe(200)
    // A dead control's answer is a comment with the control's label; kind 'dead' is no longer written.
    expect((await send(comment.token, { kind: 'comment', screen: home, text: 'My settings', label: 'Settings' })).status).toBe(200)
    expect((await send(comment.token, { kind: 'dead', screen: home, text: 'My settings', label: 'Settings' })).status).toBe(400)
    expect((await send(comment.token, { kind: 'done', text: 'Yes, for my kids' })).status).toBe(200)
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
      ['comment', 'Ana', 'Home', 'Too busy'], ['thumb', 'Ana', 'Home', false], ['comment', 'Ana', 'Home', 'My settings'], ['done', 'Ana', '', 'Yes, for my kids'],
    ])
    expect(s.feedback[0]!.about).toBe('Nights')
    expect(s.feedback[2]!.label).toBe('Settings')
    expect(s.trips).toEqual([expect.objectContaining({ id: trip.id, screens: ['Home', 'Nights'], dead: ['Settings'] })])
    // At most 500 of each kind: the oldest comments go, and the thumb and the answers stay.
    for (let i = 0; i < 505; i++) s.feedback.push({ ...s.feedback[0]!, text: `n${i}` })
    await send(comment.token, { kind: 'comment', screen: nights, text: 'last' })
    expect(s.feedback.filter((f) => f.kind === 'comment')).toHaveLength(500)
    expect(s.feedback.filter((f) => f.kind !== 'comment')).toHaveLength(2)
    expect(s.feedback.at(-1)!.text).toBe('last')
    // A trip keeps at most 50 screens and 50 dead clicks.
    await post(`/api/s/${comment.token}/trip`, { ...trip, screens: Array(80).fill('Home'), dead: Array(80).fill('X') })
    expect([s.trips[0]!.screens.length, s.trips[0]!.dead.length]).toEqual([50, 50])
  })

  test('every link shows the theme the owner works in now; Mockup for links from before, the owner alone changes it', async () => {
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

  test('an edit link reaches only its mockup, not the share routes, and stops at its cap with 429', async () => {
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
    expect((await post('/api/screen', { app: APP, action: '@nights' }, h)).status).toBe(200)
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

  test('with UXWOZ_OWNER set, the app and its API need the owner\'s cookie; share links still work', async () => {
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

  test('without UXWOZ_OWNER, everything works as before', async () => {
    start(mockup().cache)
    expect((await fetch(url('/'))).status).toBe(200)
    expect((await fetch(url('/api/apps'))).status).toBe(200)
  })

  test('an edit link\'s scope reads a POST\'s body only, refuses an app or key that is not a string, and cannot delete its mockup', async () => {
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

  test('a settle that files counts against the budget; one that files nothing, or is refused, costs nothing', async () => {
    const { cache, nights } = mockup()
    start(cache)
    const edit = await share('edit', 1), h = { 'x-uxwoz-share': edit.token }
    expect((await post('/api/settle', { key: `${nights}x` }, h)).status).toBe(404)
    expect(cache.share(edit.token)!.share.used).toBe(0)
    expect((await post('/api/settle', { key: nights }, h)).status).toBe(200)
    expect(cache.share(edit.token)!.share.used).toBe(1)
    // Settled already: nothing to file, so free even past the cap.
    expect((await post('/api/settle', { key: nights }, h)).status).toBe(200)
    expect((await post('/api/box', { app: APP, op: 'visit' }, h)).status).toBe(429)
  })

  test('a click into a drawn screen pays when its `from` files, once: an Undo between brings no new filing', async () => {
    const { cache, home, nights } = mockup()
    cache.addVersion(home, { ...ver('<h1>Home 2</h1><button data-action="@nights: Last nights">Nights</button>', 'Home'), createdAt: '2026-11-10T00:00:00Z' })
    start(cache)
    const edit = await share('edit', 2), h = { 'x-uxwoz-share': edit.token }
    const click = () => post('/api/screen', { app: APP, action: '@nights', from: home, label: 'Nights' }, h).then((r) => r.text())
    await click()
    expect(cache.share(edit.token)!.share.used).toBe(1)
    expect(cache.get(home)!.settled).toBeDefined()
    // Undo, then Redo: the version showing was filed already or is older, so the clicks are free.
    for (const at of [undefined, cache.get(home)!.versions[1]!.createdAt]) {
      expect((await post('/api/undo', { key: home, ...(at && { at }) }, h)).status).toBe(200)
      await click()
    }
    expect(cache.share(edit.token)!.share.used).toBe(1)
    expect(cache.get(nights)!.versions).toHaveLength(1)
  })

  test('a click\'s `from` must be a screen of the same mockup: an edit link gets 403, the owner\'s click counts as none', async () => {
    const { cache, home } = mockup()
    const other = cache.addScreen('Another app', null, ver('<h1>Other</h1>', 'Other'))!
    start(cache)
    const h = { 'x-uxwoz-share': (await share('edit')).token }
    expect((await post('/api/screen', { app: APP, action: '@nights', from: other.key, label: 'x' }, h)).status).toBe(403)
    expect((await post('/api/screen', { app: APP, action: '@nights', from: 7, label: 'x' }, h)).status).toBe(403)
    await (await post('/api/screen', { app: APP, action: '@settings: Settings', from: other.key, label: 'x' })).text()
    expect(cache.get(other.key)!.settled).toBeUndefined()
    expect(cache.find(APP, '@settings')!.parent).toBeNull()
    expect(cache.get(home)!.settled).toBeUndefined()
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

  test('the player\'s words say mock, never mockup or screen, and it waits for no size from its frame', () => {
    const html = readFileSync(new URL('../packages/web/src/player.html', import.meta.url), 'utf8')
    const ts = readFileSync(new URL('../packages/web/src/player.ts', import.meta.url), 'utf8')
    const words = [...html.matchAll(/(?:title|content|aria-label)="([^"]*)"|<title>([^<]*)/g)].map((m) => m[1] ?? m[2]).join(' | ')
    expect(words).toContain('UXWoz mock')
    expect(words).not.toMatch(/mockup|screen/i)
    expect(ts).not.toContain("'size'")
  })

  test('XWZ022: a dead link is the player\'s page with 404, which says so with a way to the site', async () => {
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
    const ts = readFileSync(new URL('../packages/web/src/player.ts', import.meta.url), 'utf8')
    expect(ts).toContain("'Go to UXWoz'")
    expect(ts).toMatch(/home\.href = '\/'/)
  })

  test('XWZ022: in the player a dead control says *Not designed yet* before a name is asked for; the tab never shows the sentence', () => {
    const ts = readFileSync(new URL('../packages/web/src/player.ts', import.meta.url), 'utf8')
    const go = ts.slice(ts.indexOf('function go('), ts.indexOf("addEventListener('message'"))
    expect(go.indexOf("toast('Not designed yet')")).toBeGreaterThan(-1)
    expect(go.indexOf("toast('Not designed yet')")).toBeLessThan(go.indexOf('withName('))
    expect(go).toContain("'Not designed yet. Tell the owner what you expected, after your name.'")
    expect(ts).not.toContain('map.app')
  })

  test('XWZ015: pressing Comment does not scroll the page; a card opened comes into view between the strip and the dock', () => {
    const ts = readFileSync(new URL('../packages/web/src/player.ts', import.meta.url), 'utf8')
    const picking = ts.slice(ts.indexOf('function setPicking('), ts.indexOf("addEventListener('keydown'"))
    expect(picking).not.toContain('scrollIntoView')
    // Every card the player opens comes into view through `bring`, which asks `scrollToCard` with the strip's real edge.
    expect(ts).toContain("document.querySelector('.bar')!.getBoundingClientRect().bottom")
    expect(ts.match(/\.scrollIntoView\(/g)?.length).toBe(2) // in bring, and a pin's own card
    expect(ts).toContain('field.focus({ preventScroll: true })')
    const css = readFileSync(new URL('../packages/web/src/design/player.css', import.meta.url), 'utf8')
    expect(css).toMatch(/\.wide \.margin \{[^}]*position: sticky/)
  })

  test('3. a page is fetched from this server, whatever Host the request names', async () => {
    const { cache } = mockup()
    start(cache)
    const { token } = await share('comment')
    const res = await fetch(url(`/s/${token}`), { headers: { Host: 'evil.example:9' } })
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('<html')
  })

  test('5. in the player, a plain-text control leads nowhere; back, home and names lead somewhere', () => {
    expect(linkTarget('Open settings')).toBeNull()
    expect(linkTarget('back')).toEqual({ back: true })
    expect(linkTarget('home')).toEqual({ name: 'home' })
    expect(linkTarget('@nights: Last nights')).toEqual({ name: 'nights' })
  })

  test('8. visitors cannot flood: big bodies refused, the file saved at most once a second and never on a GET', async () => {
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

  test('a name first: without one, no feedback and no trip are stored; with one, the anchor is kept and an id comes back', async () => {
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

  test('a visitor gets back only their own feedback; a view link gets 403', async () => {
    const { cache, home } = mockup()
    start(cache)
    const view = await share('view'), { token } = await share('comment')
    const ana = 'aaaaaaaaaaaaaaaa', bo = 'bbbbbbbbbbbbbbbb'
    await post(`/api/s/${token}/feedback`, { visitor: ana, name: 'Ana', kind: 'comment', screen: home, text: 'Mine' })
    await post(`/api/s/${token}/feedback`, { visitor: ana, name: 'Ana', kind: 'thumb', screen: home, up: true })
    await post(`/api/s/${token}/feedback`, { visitor: bo, name: 'Bo', kind: 'comment', screen: home, text: 'Theirs' })
    const get = (t: string, v: string) => fetch(url(`/api/s/${t}/feedback?visitor=${v}`))
    const got = (await (await get(token, ana)).json()).feedback
    expect(got.map((f: any) => [f.name, f.kind])).toEqual([['Ana', 'comment'], ['Ana', 'thumb']])
    expect((await (await get(token, 'nope')).json()).feedback).toEqual([])
    expect((await (await get(token, 'cccccccccccccccc')).json()).feedback).toEqual([])
    expect((await get(view.token, ana)).status).toBe(403)
  })

  test('the owner resolves and unresolves a comment; an edit link and a browser without the cookie cannot', async () => {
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

  test('the backup is the cache file as save() writes it, for the owner only, and it loads back the same', async () => {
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

  test('feedback from before names and ids loads: Someone, kinds dead and done, each with an id that stays the same', () => {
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
