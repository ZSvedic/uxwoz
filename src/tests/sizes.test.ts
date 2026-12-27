// Projects of one sentence at several sizes (XWZ087) and a project's name (XWZ088): ids, the map's find or free id,
// drawing, Draw again, moving into an account, share links, export. No cassette: a fake provider.
import { afterEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  CHARS, DEFAULT_MODEL, DEVICES, MODELS, STARTERS, ScreenCache, appFits, normalizePrompt, recordedHtml, recordingFor, screenKey, sentenceKey, sentenceOf,
  sizeIn, sizedApp, type Device, type Fetch, type Version,
} from '@uxwoz/core'
import { createServer } from '@uxwoz/web/src/server.ts'
import { drawing } from '../packages/web/src/drawing.ts'
import { people } from '../packages/web/src/people.ts'
import { TOUR_APP, isTour } from '../packages/web/src/tour.ts'

const APP = 'A plant care app.'
let clock = Date.parse('2026-12-27T00:00:00Z')
const ver = (device: Device | undefined, html = '<title>My plants</title><h1>Plants</h1><a data-action="@log: The log">Log</a>', name = 'My plants'): Version => ({
  html, name, model: DEFAULT_MODEL, servedModel: null, createdAt: new Date(clock += 1000).toISOString(), ...(device && { device }),
  costUsd: 0.001, costEstimated: false, firstChunkMs: 1, totalMs: 2, finishReason: 'stop',
})
/** A project with Home and a log. */
function add(cache: ScreenCache, app: string, device: Device | undefined, project?: string) {
  const home = cache.addScreen(app, null, ver(device), null, project)!
  cache.addScreen(app, '@log: The log', ver(device, '<h1>Log</h1>', 'Log'), { key: home.key, label: 'Log' })
  return home
}

let sent: string[] = [], html = '<title>Home</title><h1>Home</h1>', wait: Promise<void> | null = null
const fakeFetch: Fetch = async (_url, init) => {
  const b = JSON.parse(String(init?.body))
  sent.push(b.input ?? b.messages?.[1]?.content ?? '')
  if (wait) await wait
  return new Response(`data: ${JSON.stringify({ model: MODELS[DEFAULT_MODEL].model, choices: [{ delta: { content: html }, finish_reason: 'stop' }], usage: { cost: 0.01 } })}\n\n`)
}
let server: ReturnType<typeof createServer> | null = null
afterEach(() => { server?.stop(true); server = null; sent = []; wait = null; html = '<title>Home</title><h1>Home</h1>' })
const start = (cache = new ScreenCache(), o: object = {}) => {
  server = createServer({ port: 0, cache, fetch: fakeFetch, env: { OPENROUTER_API_KEY: 'fake' }, log: () => {}, sleep: async () => {}, ...o })
  return cache
}
type H = Record<string, string>
const get = (p: string, headers: H = {}) => fetch(new URL(p, server!.url), { headers })
const post = (p: string, body: object, headers: H = {}) => fetch(new URL(p, server!.url), { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
const map = async (app: string, device?: string, h: H = {}) => (await get(`/api/map?app=${encodeURIComponent(app)}${device ? `&device=${device}` : ''}`, h)).json() as Promise<any>
const lines = async (res: Response) => (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
const last = async (res: Promise<Response>) => (await lines(await res)).at(-1)
const roots = (cache: ScreenCache) => cache.apps().map((a) => a.app).sort()

describe('a project\'s id', () => {
  test('an app and its key agree on the sentence and the size, however it is written', () => {
    for (const d of Object.keys(DEVICES) as Device[]) {
      expect(sizedApp(APP, d)).toBe(`A plant care app. [${d}]`)
      expect([sentenceOf(sizedApp(APP, d)), sizeIn(sizedApp(APP, d))]).toEqual([APP, d])
    }
    expect(['Notes', 'Notes [tablet]', '[laptop]', 'Notes laptop]', 'Notes [laptop] app', ''].map((s) => [sentenceOf(s), sizeIn(s)]))
      .toEqual(['Notes', 'Notes [tablet]', '[laptop]', 'Notes laptop]', 'Notes [laptop] app', ''].map((s) => [s, null]))
    // Typed by a person: another case, wide brackets, a full stop after it, two of them.
    for (const s of ['Notes [Laptop]', 'Notes ［laptop］', 'Notes [laptop].', 'Notes [monitor] [laptop]', 'Notes[laptop] ']) expect([s, sentenceOf(s), sizeIn(s)]).toEqual([s, 'Notes', 'laptop'])
    const parts = ['Notes', ' ', '.', '…', '[', ']', '［', '］', '﹇', 'laptop', 'LAPTOP', '[laptop]', '[monitor]', '\u0301', '»', '\n', 'é']
    let seed = 5
    const next = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    for (let i = 0; i < 20_000; i++) {
      const s = Array.from({ length: next(9) }, () => parts[next(parts.length)]!).join(''), key = normalizePrompt(s)
      if (sizeIn(s) !== sizeIn(key) || sentenceKey(s) !== sentenceKey(key) || sizeIn(sentenceOf(s))) expect([s, sizeIn(s), sentenceKey(s), sizeIn(sentenceOf(s))]).toEqual([s, sizeIn(key), sentenceKey(key), null])
    }
  })

  test('a long run of sizes is read at once', () => {
    const t = performance.now()
    expect(sentenceOf(`x${' [laptop]'.repeat(3400)}`)).toBe('x')
    expect(performance.now() - t).toBeLessThan(500)
  })

  test('the longest sentence fits with its size; a longer one does not', () => {
    const s = 'x'.repeat(CHARS.app)
    expect([appFits(s), appFits(sizedApp(s, 'small-phone')), appFits(`${s}x`), appFits(sizedApp(`${s}x`, 'laptop')), appFits(`x${' [laptop]'.repeat(400)}`)]).toEqual([true, true, false, false, false])
  })

  test('the tour with a size is the tour', () => {
    for (const s of [`${TOUR_APP} [laptop]`, 'the uxwoz tour [laptop]', 'the uxwoz tour [laptop] » @meet-woz', 'The UXWoz tour ［Laptop］.']) expect([s, isTour(s)]).toEqual([s, true])
    expect(isTour('A shop [laptop]')).toBe(false)
  })
})

describe('the cache', () => {
  test('rename, delete and the old file: a sized project and the bare one never touch each other', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-sizes-')), 'cache.json'), cache = new ScreenCache(file), phone = sizedApp(APP, 'small-phone')
    add(cache, APP, 'monitor')
    add(cache, phone, 'small-phone')
    cache.setBox(phone, 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'user')
    cache.rename(APP, 'A garden app')
    expect(cache.map(phone).entries.map((e) => [e.key, e.app])).toEqual([[screenKey(phone, null), phone], [screenKey(phone, '@log'), phone]])
    expect(cache.map(phone).entries[1]!.parent!.key).toBe(screenKey(phone, null))
    expect(cache.map('A garden app').entries).toHaveLength(2)
    cache.rename('A garden app', APP)
    cache.delete(screenKey(APP, null))
    expect(roots(cache)).toEqual([phone])
    expect(cache.boxesOf(phone).rules).toHaveLength(1)
    // Still format 8, and a file with no names opens as it was.
    expect(JSON.parse(readFileSync(file, 'utf8')).version).toBe(8)
    expect(new ScreenCache(file).map(phone)).toEqual(cache.map(phone))
  })

  test('the models read the sentence, never its size', () => {
    const cache = new ScreenCache(), app = sizedApp(APP, 'laptop')
    add(cache, app, 'laptop')
    expect(cache.paper(app, 'laptop')).toMatchObject({ app: APP, device: 'laptop' })
    expect(JSON.stringify(cache.paper(app, 'laptop'))).not.toContain('[laptop]')
  })

  test('a visitor\'s projects move in by sentence and size: one here at another size only comes in with its size, whole', () => {
    const phone = sizedApp(APP, 'small-phone')
    const mine = new ScreenCache(), theirs = new ScreenCache()
    add(mine, APP, 'monitor', 'Mine')
    const home = add(theirs, APP, 'small-phone', 'Theirs')
    add(theirs, sizedApp(APP, 'monitor'), 'monitor')
    add(theirs, sizedApp(APP, 'laptop'), 'laptop')
    theirs.setBox(APP, 'add', 'rules', { id: 'calm', text: 'Calm.' }, 'user')
    const token = 'ab'.repeat(16)
    theirs.ownShared(APP).shares.push({ token, role: 'view', createdAt: '2026-12-27T00:00:00Z', used: 0, opens: 1 })
    theirs.ownShared(APP).feedback.push({ id: 'f'.repeat(16), at: '2026-12-27T00:00:00Z', visitor: 'v', name: 'V', screen: screenKey(APP, '@log'), title: 'Log', kind: 'comment', text: 'Hi' })
    // Theirs at Monitor is here already.
    expect(mine.takeIn(theirs)).toEqual([phone, sizedApp(APP, 'laptop')])
    expect(mine.get(screenKey(APP, null))!.project).toBe('Mine')
    expect(mine.get(screenKey(phone, null))).toMatchObject({ project: 'Theirs', app: phone, mid: home.mid! })
    expect(mine.get(screenKey(phone, '@log'))!.parent!.key).toBe(screenKey(phone, null))
    expect(mine.boxesOf(phone).rules).toHaveLength(1)
    expect(mine.past(phone).rules).toHaveLength(1)
    expect(mine.share(token)!.root).toBe(normalizePrompt(phone))
    expect(mine.sharedOf(phone).feedback[0]!.screen).toBe(screenKey(phone, '@log'))
    // The visitor's own cache is not changed, and a second time takes nothing.
    expect(theirs.get(screenKey(APP, '@log'))!.app).toBe(APP)
    expect(mine.takeIn(theirs)).toEqual([])
    // The other way round: the account has the sized one only.
    const other = new ScreenCache(), bare = new ScreenCache()
    add(other, phone, 'small-phone')
    add(bare, APP, 'small-phone')
    expect(other.takeIn(bare)).toEqual([])
    add(bare, sizedApp(APP, 'laptop'), 'laptop')
    expect(other.takeIn(bare)).toEqual([sizedApp(APP, 'laptop')])
  })

  test('the list has each size with its shown name: the project\'s, else Home\'s, else the sentence', () => {
    const cache = new ScreenCache()
    add(cache, APP, 'monitor', 'Plant care')
    add(cache, sizedApp(APP, 'laptop'), 'laptop')
    cache.addScreen(sizedApp('No name', 'laptop'), null, { ...ver(undefined), name: undefined })
    expect(cache.apps().map(({ app, name, device }) => ({ app, name, device })).sort((a, b) => a.app.localeCompare(b.app))).toEqual([
      { app: APP, name: 'Plant care', device: 'monitor' },
      { app: sizedApp(APP, 'laptop'), name: 'My plants', device: 'laptop' },
      { app: 'No name [laptop]', name: 'No name', device: undefined },
    ])
  })
})

describe('the server', () => {
  test('another size makes another project; the same size opens the one there; later mocks, Another, Edit and Redraw keep to theirs', async () => {
    const cache = start(), phone = sizedApp(APP, 'small-phone')
    expect(await map(APP, 'monitor')).toMatchObject({ app: APP, entries: [] })
    expect((await last(post('/api/screen', { app: APP, device: 'monitor' }))).type).toBe('done')
    const free = await map(` ${APP} `, 'small-phone')
    expect(free).toMatchObject({ app: phone, root: normalizePrompt(phone), entries: [] })
    const { entry } = await last(post('/api/screen', { app: phone, device: 'small-phone' }))
    expect(entry).toMatchObject({ app: phone, key: normalizePrompt(phone) })
    expect(entry.versions[0].device).toBe('small-phone')
    const log = (await last(post('/api/screen', { app: phone, action: '@log: The log', from: entry.key, label: 'Log', device: 'monitor' }))).entry
    expect(log).toMatchObject({ key: `${entry.key} » @log`, parent: { key: entry.key } })
    expect(log.versions[0].device).toBe('small-phone')
    for (const b of [{}, { change: 'Bigger title' }, { redraw: true }]) expect((await last(post('/api/revise', { key: entry.key, ...b }))).entry.versions.at(-1).device).toBe('small-phone')
    expect(sent).toHaveLength(6)
    for (const s of sent) { expect(s).toContain(`App: ${APP}\n`); expect(s).not.toContain('[small-phone]') }
    // Asked from either project, typed otherwise: each size finds its own.
    expect((await map('a PLANT care app', 'monitor')).app).toBe(APP)
    expect((await map(APP, 'small-phone')).entries).toHaveLength(2)
    expect((await map(phone, 'monitor')).app).toBe(APP)
    expect((await map(APP)).app).toBe(APP)
    expect((await map(phone)).app).toBe(phone)
    // One deleted: the other stays, is found again, and the bare sentence is free for a third size.
    await post('/api/delete-app', { app: APP })
    expect(roots(cache)).toEqual([phone])
    expect((await map(APP, 'small-phone')).app).toBe(phone)
    expect((await map(APP, 'laptop')).app).toBe(APP)
    expect((await get(`/api/map?app=x&device=watch`)).status).toBe(400)
  })

  test('a sized id\'s Home is drawn at its own size, whatever size comes with it', async () => {
    start()
    expect((await last(post('/api/screen', { app: sizedApp(APP, 'laptop'), device: 'monitor' }))).entry.versions[0].device).toBe('laptop')
  })

  test('a Home from before sizes opens at every size', async () => {
    const cache = start()
    add(cache, APP, undefined)
    for (const d of ['small-phone', 'monitor']) expect(await map(APP, d)).toMatchObject({ app: APP, entries: [{ name: 'home' }, { name: 'log' }] })
  })

  test('while a Home is being drawn its id is taken for another size', async () => {
    start()
    let go = () => {}
    wait = new Promise((r) => { go = r })
    const drawn = post('/api/screen', { app: APP, device: 'monitor' })
    while (!sent.length) await Bun.sleep(1)
    expect((await map(APP, 'monitor')).app).toBe(APP)
    expect((await map(APP, 'laptop')).app).toBe(sizedApp(APP, 'laptop'))
    go()
    expect((await last(drawn)).type).toBe('done')
  })

  test('a Home asked for at another size than the one there, or being drawn, goes to its own project; an edit link\'s stays', async () => {
    const cache = start(), phone = sizedApp(APP, 'small-phone'), ask = (device?: string, h: H = {}) => post('/api/screen', { app: APP, device }, h)
    // Two tabs whose maps both gave the bare sentence, at once.
    let go = () => {}
    wait = new Promise((r) => { go = r })
    const first = ask('monitor')
    while (!sent.length) await Bun.sleep(1)
    const second = ask('small-phone')
    expect((await ask('monitor')).status).toBe(409)
    while (sent.length < 2) await Bun.sleep(1)
    go()
    expect((await last(first)).entry).toMatchObject({ app: APP, versions: [{ device: 'monitor' }] })
    expect((await last(second)).entry).toMatchObject({ app: phone, versions: [{ device: 'small-phone' }] })
    // Asked again, each is there; with no size, the project named.
    for (const [d, app] of [['small-phone', phone], ['monitor', APP], [undefined, APP]] as const) {
      const evs = await lines(await ask(d))
      expect([evs[0], evs[1].entry.app]).toEqual([{ type: 'meta', key: normalizePrompt(app), cached: true }, app])
    }
    expect(sent).toHaveLength(2)
    const { token } = await (await post('/api/share', { app: APP, role: 'edit' })).json() as { token: string }
    for (const d of ['small-phone', 'laptop']) expect((await last(ask(d, { 'x-uxwoz-share': token }))).entry.app).toBe(APP)
    expect(cache.sharedOf(APP).shares[0]!.used).toBe(0)
    expect(roots(cache)).toEqual([APP, phone])
  })

  test('a sentence stored with a size typed in it, drawn at another: its id is never given to a new project', async () => {
    const cache = start(), typed = 'Notes [laptop]', id = 'Notes [laptop] [laptop]'
    add(cache, typed, 'monitor', 'Typed')
    add(cache, 'Notes', 'small-phone')
    add(cache, 'A shop', 'laptop', 'Shop')
    expect((await map('Notes', 'monitor')).app).toBe(typed)
    expect(await map('Notes', 'laptop')).toMatchObject({ app: id, entries: [] })
    expect([sentenceOf(id), sizeIn(id)]).toEqual(['Notes', 'laptop'])
    // Draw again to these words, and a visitor's project that moves in, get it too.
    expect((await last(post('/api/revise', { key: 'a shop', prompt: 'Notes' }))).entry).toMatchObject({ app: id, project: 'Shop' })
    await post('/api/delete-app', { app: id })
    const theirs = new ScreenCache()
    add(theirs, 'Notes', 'laptop', 'Theirs')
    expect(cache.takeIn(theirs)).toEqual([id])
    expect(cache.apps().map((a) => [a.app, a.name, a.device]).sort((a, b) => a[0]!.length - b[0]!.length)).toEqual([['Notes', 'My plants', 'small-phone'], [typed, 'Typed', 'monitor'], [id, 'Theirs', 'laptop']])
  })

  test('Draw again on Home moves it to the new sentence at its size; refused only for one at this size; the name stays', async () => {
    const cache = start(), shop = 'A garden shop'
    add(cache, APP, 'monitor', 'Plant care')
    add(cache, sizedApp(APP, 'laptop'), 'laptop', 'Laptop plants')
    add(cache, shop, 'small-phone')
    const key = screenKey(APP, null)
    // Taken at another size: this one's id gets its size.
    const { entry } = await last(post('/api/revise', { key, prompt: shop }))
    expect(entry).toMatchObject({ app: sizedApp(shop, 'monitor'), project: 'Plant care' })
    expect(sent[0]).toContain(`App: ${shop}\n`)
    expect(cache.map(entry.app).entries.map((e) => e.key)).toEqual([entry.key, `${entry.key} » @log`])
    // Taken at this size: refused, the size typed or not.
    add(cache, APP, 'monitor')
    for (const prompt of [shop, `${shop} [laptop]`]) expect((await post('/api/revise', { key, prompt })).status).toBe(409)
    expect(sent).toHaveLength(1)
    // The same sentence, written otherwise: its size stays in the id while the bare one is taken.
    const words = { prompt: 'A PLANT care app' }
    let again = (await last(post('/api/revise', { key: screenKey(sizedApp(APP, 'laptop'), null), ...words }))).entry
    expect(again).toMatchObject({ app: 'A PLANT care app [laptop]', project: 'Laptop plants' })
    await post('/api/delete-app', { app: APP })
    again = (await last(post('/api/revise', { key: again.key, ...words }))).entry
    expect(again).toMatchObject({ app: 'A PLANT care app', project: 'Laptop plants' })
    // The tour's name, a size after it or not.
    for (const prompt of [TOUR_APP, `${TOUR_APP} [laptop]`]) expect((await post('/api/revise', { key: again.key, prompt })).status).toBe(409)
  })

  test('the tour with a size is refused as the tour is', async () => {
    const cache = start(), app = `${TOUR_APP} [laptop]`
    const res = [post('/api/screen', { app }), post('/api/name', { app, name: 'x' }), post('/api/name', { app: TOUR_APP, name: 'x' }), post('/api/revise', { key: `${normalizePrompt(app)} » @meet-woz` }), get(`/api/map?app=${encodeURIComponent(TOUR_APP)}&device=laptop`)]
    expect((await Promise.all(res)).map((r) => r.status)).toEqual([404, 404, 404, 404, 404])
    expect(cache.size).toBe(0)
  })

  test('a 2,000 character sentence and its size pass every route', async () => {
    const s = 'x'.repeat(CHARS.app), app = sizedApp(s, 'small-phone'), key = normalizePrompt(app)
    const cache = start()
    add(cache, s, 'monitor')
    expect((await map(s, 'small-phone')).app).toBe(app)
    expect((await last(post('/api/screen', { app, device: 'small-phone' }))).type).toBe('done')
    expect((await last(post('/api/screen', { app, action: '@log: The log', from: key, label: 'Log' }))).type).toBe('done')
    const link = await (await post('/api/share', { app, role: 'comment' })).json() as any
    expect(link.token).toBeString()
    const q = `?app=${encodeURIComponent(app)}`
    const res = [
      post('/api/revise', { key: `${key} » @log`, change: 'Bigger' }), post('/api/undo', { key: `${key} » @log` }), post('/api/box', { app, box: 'rules', op: 'add', text: 'Calm.' }),
      post('/api/name', { app, name: 'Long' }), post('/api/share-theme', { app, theme: 'clean' }), get(`/api/shares${q}`), get(`/api/export${q}`), get(`/api/map${q}`),
    ]
    for (const r of await Promise.all(res)) { expect(r.status).toBe(200); await r.text() }
    expect(cache.sharedOf(app)).toMatchObject({ theme: 'clean', shares: [{ token: link.token }] })
    expect((await (await get(`/api/shares${q}`)).json() as any).shares).toHaveLength(1)
    expect((await post('/api/delete-app', { app })).status).toBe(200)
    expect(roots(cache)).toEqual([s])
    expect((await post('/api/screen', { app: sizedApp(`${s}x`, 'laptop') })).status).toBe(400)
  })

  test('an edit link reaches its own size only', async () => {
    const cache = start(), phone = sizedApp(APP, 'small-phone')
    add(cache, APP, 'monitor')
    add(cache, phone, 'small-phone')
    for (const [mine, other] of [[APP, phone], [phone, APP]] as const) {
      const { token } = await (await post('/api/share', { app: mine, role: 'edit' })).json() as { token: string }
      const h = { 'x-uxwoz-share': token }
      expect((await (await get('/api/apps', h)).json() as any).apps.map((a: any) => a.app)).toEqual([mine])
      // The other's size asked for: still this link's project.
      for (const d of ['small-phone', 'monitor', 'laptop']) expect(await map(mine, d, h)).toMatchObject({ app: mine, root: normalizePrompt(mine) })
      const res = [
        get(`/api/map?app=${encodeURIComponent(other)}`, h), post('/api/screen', { app: other, action: '@new: New' }, h), post('/api/revise', { key: screenKey(other, null), change: 'x' }, h),
        post('/api/undo', { key: screenKey(other, '@log') }, h), post('/api/box', { app: other, box: 'rules', op: 'add', text: 'x' }, h), get(`/api/export?app=${encodeURIComponent(other)}`, h),
        post('/api/delete', { key: screenKey(other, '@log') }, h), post('/api/name', { app: mine, name: 'x' }, h), post('/api/name', { app: other, name: 'x' }, h),
      ]
      expect((await Promise.all(res)).map((r) => r.status)).toEqual(Array(res.length).fill(403))
    }
    expect(sent).toEqual([])
  })

  test('a share link and the export show the name and the sentence, never the size\'s id', async () => {
    const cache = start(), phone = sizedApp(APP, 'small-phone'), q = `?app=${encodeURIComponent(phone)}`
    add(cache, phone, 'small-phone')
    const { token } = await (await post('/api/share', { app: phone, role: 'view' })).json() as { token: string }
    const seen = async () => (await get(`/api/s/${token}/map`)).json() as Promise<any>
    expect(await seen()).toMatchObject({ app: APP, name: 'My plants' })
    const zipped = async () => { const r = await get(`/api/export${q}`); return { name: r.headers.get('content-disposition'), text: await r.text() } }
    const before = await zipped()
    expect(before.name).toContain('"a-plant-care-app.zip"')
    expect(before.text).toContain(`# ${APP}\n`)
    await post('/api/name', { app: phone, name: 'Leafy' })
    expect(await seen()).toMatchObject({ app: APP, name: 'Leafy' })
    const after = await zipped()
    expect(after.name).toContain('"leafy.zip"')
    expect(after.text).toContain('# Leafy\n')
    expect(after.text).toContain(`\`\`\`text\n${APP}\n\`\`\``)
    expect(after.text).toContain(`mockup of "${APP}"`)
    expect(before.text + after.text).not.toContain('[small-phone]')
  })
})

describe('a visitor\'s projects at a sign-in', () => {
  const ANA = 'a'.repeat(16), VISITOR = 'b'.repeat(16)
  const open = () => {
    const dir = mkdtempSync(join(tmpdir(), 'uxwoz-move-'))
    start(new ScreenCache(), { usersDir: dir, who: (req: Request) => req.headers.get('x-person') ?? 'owner' })
    return { file: join(dir, `${VISITOR}.json`), ana: server!.desks.desk(ANA)!.cache, visitor: server!.desks.desk(VISITOR)!.cache }
  }

  test('one that takes the id of a Home being drawn gets another: each keeps its own designs', async () => {
    const { ana, visitor } = open(), app = sizedApp(APP, 'monitor')
    add(visitor, APP, 'monitor', 'Theirs')
    let go = () => {}
    wait = new Promise((r) => { go = r })
    const drawn = post('/api/screen', { app: APP, device: 'small-phone' }, { 'x-person': ANA })
    while (!sent.length) await Bun.sleep(1)
    expect(server!.desks.move(VISITOR, ANA)).toEqual([app])
    go()
    expect((await last(drawn)).entry).toMatchObject({ app: APP, versions: [{ device: 'small-phone' }] })
    expect(ana.get(screenKey(APP, null))!.versions).toHaveLength(1)
    expect(ana.get(screenKey(app, null))).toMatchObject({ project: 'Theirs', versions: [{ device: 'monitor' }] })
  })

  test('only one the account has at that very size is left out: a Home from before sizes hides none, nor does another of the visitor\'s', () => {
    const { ana, visitor, file } = open()
    add(ana, APP, undefined)
    add(visitor, APP, 'laptop')
    add(visitor, sizedApp(APP, 'monitor'), 'laptop') // two at one size, as an older page could make
    expect(server!.desks.move(VISITOR, ANA)).toEqual([sizedApp(APP, 'laptop'), sizedApp(APP, 'monitor')])
    expect(existsSync(file)).toBe(false)
  })

  test('while the account\'s file cannot be saved, nothing moves and the visitor\'s file stays', () => {
    const { visitor, file } = open()
    add(visitor, APP, 'laptop')
    writeFileSync(join(file, '..', `${'c'.repeat(16)}.json`), JSON.stringify({ version: 99 }))
    expect(server!.desks.move(VISITOR, 'c'.repeat(16))).toEqual([])
    expect(existsSync(file)).toBe(true)
  })
})

describe('the project\'s name', () => {
  test('a sample takes its label, live or recorded; another sentence takes none when the model gives none', async () => {
    const cache = start(), s = STARTERS[0]!
    expect((await last(post('/api/screen', { app: sizedApp(s.prompt, 'desktop') }))).entry.project).toBe(s.label)
    expect((await last(post('/api/screen', { app: s.prompt, device: 'small-phone' }))).entry.project).toBe(s.label)
    expect((await last(post('/api/screen', { app: APP }))).entry.project).toBeUndefined()
    expect(cache.apps().find((a) => a.app === APP)!.name).toBe('Home')
  })

  test('else the one the model wrote with Home, once: no later design changes it', async () => {
    const cache = new ScreenCache()
    let project: string | undefined
    const d = drawing(cache, {}, () => {}, async function* () { yield { type: 'done', version: ver('laptop'), rules: [], ...(project != null && { project }) } })
    const run = async (evs: AsyncIterable<any>) => { let e: any; for await (e of evs); return e.entry }
    const draw = (app: string) => run(d.screenEvents(app, null, DEFAULT_MODEL, 'laptop', null, new AbortController().signal))
    const revise = (key: string, ask: any) => run(d.reviseEvents(cache.get(key)!, ask, DEFAULT_MODEL, new AbortController().signal))
    project = '  Leafy\n Days '
    const home = await draw(APP)
    expect(home.project).toBe('Leafy Days')
    project = 'Other'
    for (const ask of [null, { change: 'x' }, { redraw: true }]) expect((await revise(home.key, ask)).project).toBe('Leafy Days')
    expect((await revise(home.key, { prompt: 'A garden app' })).project).toBe('Leafy Days')
    expect((await run(d.screenEvents('A garden app', '@log: The log', DEFAULT_MODEL, 'laptop', null, new AbortController().signal))).project).toBeUndefined()
    // A sample keeps its label, a long name is cut, an empty one is none.
    expect((await draw(STARTERS[0]!.prompt)).project).toBe(STARTERS[0]!.label)
    project = 'x'.repeat(80)
    expect((await draw('Long')).project).toBe('x'.repeat(60))
    // An emoji at the cut stays whole, and is one character here and in a rename.
    project = `${'x'.repeat(59)}🌱🌱`
    const cut = await draw('Emoji')
    expect(cut.project).toBe(`${'x'.repeat(59)}🌱`)
    start(cache)
    expect((await post('/api/name', { app: 'Emoji', name: cut.project })).status).toBe(200)
    expect((await post('/api/name', { app: 'Emoji', name: `${cut.project}x` })).status).toBe(400)
    project = '  '
    expect((await draw('Empty')).project).toBeUndefined()
  })

  test('POST /api/name names it: trimmed, 1 to 60 characters, kept by later designs and in the file', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-name-')), 'cache.json')
    const cache = start(new ScreenCache(file))
    const home = add(cache, APP, 'monitor')
    const res = await post('/api/name', { app: APP, name: '  My \n garden ' })
    expect(await res.json()).toMatchObject({ root: home.key, past: { rules: [] }, entries: [{ project: 'My garden' }, {}] })
    for (const name of ['', '   ', 'x'.repeat(61), 7, undefined]) expect((await post('/api/name', { app: APP, name })).status).toBe(400)
    expect((await post('/api/name', { app: APP, name: 'x'.repeat(60) })).status).toBe(200)
    expect((await post('/api/name', { app: 'Nothing here', name: 'x' })).status).toBe(404)
    await post('/api/name', { app: APP, name: 'My garden' })
    for (const b of [{}, { change: 'Bigger' }, { prompt: 'A garden app' }]) await last(post('/api/revise', { key: cache.apps()[0]!.app === APP ? home.key : 'a garden app', ...b }))
    expect(new ScreenCache(file).apps()).toMatchObject([{ app: 'A garden app', name: 'My garden' }])
    expect(sent.join('')).not.toContain('My garden')
  })
})

describe('the public', () => {
  test('a Home the map gave another project\'s id is metered as the new one it is', async () => {
    const store = people(':memory:'), s = STARTERS.find((x) => x.id === 'plants')!
    const cache = start(new ScreenCache(), { public: true, owner: 'sesame', people: store })
    const res = await post('/api/screen', { app: APP, device: 'monitor' }), cookie = res.headers.get('set-cookie')!.split(';')[0]!
    await res.text()
    const ask = (app: string, device: string) => post('/api/screen', { app, device }, { cookie })
    const left = async () => (await (await get('/api/me', { cookie })).json() as any).left as number
    const before = await left()
    expect((await last(ask(APP, 'laptop'))).entry.app).toBe(sizedApp(APP, 'laptop'))
    expect(await left()).toBeCloseTo(before - 0.01, 6)
    // A sample at its second size: a sample still, and free.
    await (await ask(s.prompt, 'monitor')).text()
    expect((await last(ask(s.prompt, 'laptop'))).entry).toMatchObject({ app: sizedApp(s.prompt, 'laptop'), project: s.label, versions: [{ costUsd: 0 }] })
    expect(await left()).toBeCloseTo(before - 0.01, 6)
    expect(sent).toHaveLength(2)
    // With no credit left the new one is refused; the one there still opens.
    store.charge(store.byToken(cookie.split('=')[1]!)!, 100, DEFAULT_MODEL, 'x')
    expect((await ask(APP, 'small-phone')).status).toBe(402)
    expect((await last(ask(APP, 'laptop'))).type).toBe('done')
    expect(cache.size).toBe(0)
  })

  test('a sized sample replays for free and counts as a sample; a sized sentence of one\'s own is paid', async () => {
    const store = people(':memory:'), s = STARTERS.find((x) => x.id === 'plants')!
    start(new ScreenCache(), { public: true, owner: 'sesame', people: store })
    let cookie = ''
    const ask = async (body: object) => {
      const res = await post('/api/screen', body, { ...(cookie && { cookie }) })
      cookie ||= res.headers.get('set-cookie')!.split(';')[0]!
      return last(Promise.resolve(res))
    }
    // Nobody yet: the sentence is free.
    expect((await map(s.prompt, 'laptop')).app).toBe(s.prompt)
    await ask({ app: s.prompt, device: 'monitor' })
    const { app } = await map(s.prompt, 'laptop', { cookie })
    expect(app).toBe(sizedApp(s.prompt, 'laptop'))
    const { entry } = await ask({ app, device: 'laptop' })
    const rec = recordingFor(s.prompt, 'laptop')!
    expect(entry.versions[0]).toMatchObject({ html: recordedHtml(rec.screens.home!.designs[0]!), costUsd: 0, device: 'laptop' })
    const name = Object.keys(rec.screens).find((n) => n !== 'home')!
    expect((await ask({ app, action: rec.screens[name]!.action, from: entry.key, label: 'x' })).entry.versions[0].costUsd).toBe(0)
    const another = await last(post('/api/revise', { key: entry.key }, { cookie }))
    expect(another.entry.versions.at(-1).html).toBe(recordedHtml(rec.screens.home!.designs[1]!))
    const person = () => store.byToken(cookie.split('=')[1]!)!
    const left = async () => (await (await get('/api/me', { cookie })).json() as any)
    expect(sent).toEqual([])
    expect((await left()).left).toBe((await left()).allowance)
    expect(person().steps).toEqual(['starter', 'picked'])
    // A visitor names their own project, for free.
    expect((await post('/api/name', { app, name: 'Mine' }, { cookie })).status).toBe(200)
    expect((await left()).left).toBe((await left()).allowance)
    await ask({ app: sizedApp(APP, 'laptop') })
    expect(sent).toHaveLength(1)
    expect((await left()).left).toBeLessThan((await left()).allowance)
    expect(person().steps).toContain('own')
  })
})
