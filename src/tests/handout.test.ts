// The handout (spec/behavior.md, Export): a project on a link for a coding agent, and the prompt that names it. No model calls.
import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_MODEL, ScreenCache, type Version } from '@uxwoz/core'
import { createServer } from '@uxwoz/web/src/server.ts'
import { MAKING, Prompt, copiedHint } from '../packages/web/src/export-hint.ts'
import { dayWords, handoutPrompt } from '../packages/web/src/handout.ts'
import { people } from '../packages/web/src/people.ts'

const APP = 'A tiny sleep tracker', DAY = 24 * 3600_000, PAST = '2026-01-01T00:00:00.000Z'
const ver = (html: string, name?: string): Version => ({
  html, ...(name && { name }), model: DEFAULT_MODEL, servedModel: null, createdAt: '2026-11-09T00:00:00Z', device: 'phone',
  costUsd: 0.001, costEstimated: false, firstChunkMs: 900, totalMs: 4000, finishReason: 'stop',
})
/** Home, Report under it with a script of the model's, and a planned Alarm; one rule. */
function project(cache: ScreenCache, app = APP) {
  const home = cache.addScreen(app, null, ver('<title>Tonight</title><h1>Tonight</h1><button data-action="@report: The sleep report">Report</button><a data-action="@alarm: Set an alarm">Alarm</a>', 'Tonight'), null, 'NiceSnore')!
  cache.addScreen(app, '@report: The sleep report', ver('<h1>Report</h1><button data-action="back">Back</button><script>document.title = document.cookie</script>', 'Sleep report'), { key: home.key, label: 'Report' })
  cache.setBox(app, 'add', 'rules', { id: 'calm', text: 'Use calm colors.' }, 'user')
  return cache
}

let server: ReturnType<typeof createServer> | null = null
afterEach(() => { server?.stop(true); server = null })
const start = (cache: ScreenCache, o: object = {}) => (server = createServer({ port: 0, cache, log: () => {}, env: {}, ...o }))
const url = (p: string) => new URL(p, server!.url)
const post = (p: string, body: object, headers: Record<string, string> = {}) =>
  fetch(url(p), { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
const make = async (app = APP, headers = {}) => (await (await post('/api/handout', { app }, headers)).json()) as { url: string; until: string; prompt: string; missing: number }
/** A link that ended: 410, and not a word of the project. */
async function isGone(at: string) {
  for (const p of ['', '/screens/home.html', '/links.js', '/sketch.css', '/nicesnore.zip']) {
    const res = await fetch(at + p), text = await res.text()
    expect([p, res.status, res.headers.get('x-robots-tag')]).toEqual([p, 410, 'noindex, nofollow'])
    expect(text).toContain('This handout is gone')
    expect(text).not.toMatch(/snore|sleep|tonight|calm|report/i)
  }
}

describe('the handout', () => {
  test('the prompt is short: the link, what it is, and until when', async () => {
    start(project(new ScreenCache()))
    const h = await make()
    expect(h.url).toMatch(new RegExp(`^${url('/h/').href}[0-9a-f]{32}$`))
    expect(Math.abs(Date.parse(h.until) - Date.now() - 7 * DAY)).toBeLessThan(60_000)
    expect(h.missing).toBe(1)
    expect(h.prompt).toBe(`Build the app designed in this handout: ${h.url}

It is a clickable mock of "NiceSnore": every screen as HTML, where each control leads, and the rules all screens follow. The look is only a sketch, so choose a real one. Before you start, ask me about anything the handout leaves open.

The link works until ${dayWords(h.until)}.`)
    expect(dayWords('2027-01-03T23:59:00.000Z')).toBe('3 January 2027')
    expect(handoutPrompt('u', 'The "best" app', PAST)).toContain('mock of "The \'best\' app":')
  })

  test('the page says it all in plain HTML: the sentence, size, rules, the tree with what leads where, what is not drawn, the files', async () => {
    start(project(new ScreenCache()))
    const h = await make(), res = await fetch(h.url), page = await res.text()
    expect(res.status).toBe(200)
    for (const [k, v] of [['content-type', 'text/html; charset=utf-8'], ['x-robots-tag', 'noindex, nofollow'], ['referrer-policy', 'no-referrer'], ['cache-control', 'no-store'], ['set-cookie', null]] as const) expect([k, res.headers.get(k)]).toEqual([k, v])
    expect(res.headers.get('content-security-policy')).toStartWith("default-src 'none'; style-src 'unsafe-inline'")
    expect(page).not.toContain('<script')
    for (const s of ['<h1>NiceSnore</h1>', `<pre>${APP}</pre>`, 'Phone (390 px wide). Screens: 2 drawn, 1 not drawn yet.', '<li>calm: Use calm colors.</li>', 'The look is not: the hand-drawn sketch', 'the drawing wins, so ask about the rest', 'are sample data', 'States that are not drawn', 'then the screens from Home outward',
      `<a href="${h.url}/screens/home.html">Tonight</a> (@home): the first screen`, `<a href="${h.url}/screens/report.html">Sleep report</a> (@report): The sleep report. Reached by &quot;Report&quot; on Tonight`,
      '@alarm: Set an alarm. Reached by &quot;Alarm&quot; on Tonight', `${h.url}/nicesnore.zip`, dayWords(h.until)]) expect(page).toContain(s)
    expect(page.match(/<ul>/g)!.length).toBe(page.match(/<\/ul>/g)!.length)
    expect(page.match(/<li>/g)!.length).toBe(page.match(/<\/li>/g)!.length)
    // As it is when read, not when it was made.
    server!.desks.owner.cache.setBox(APP, 'add', 'rules', { id: 'big', text: 'Big letters.' }, 'user')
    expect(await (await fetch(h.url)).text()).toContain('Big letters.')
    const zip = await fetch(`${h.url}/nicesnore.zip`)
    expect([zip.status, zip.headers.get('content-disposition'), zip.headers.get('x-robots-tag')]).toEqual([200, 'attachment; filename="nicesnore.zip"', 'noindex, nofollow'])
  })

  test('a screen is light, and runs in a sandbox: a header no page can undo', async () => {
    start(project(new ScreenCache()))
    const h = await make(), res = await fetch(`${h.url}/screens/report.html`), page = await res.text()
    const policy = res.headers.get('content-security-policy')!
    expect(policy).toStartWith("sandbox allow-scripts allow-forms; default-src 'none'; ")
    expect(policy).not.toContain('allow-same-origin')
    for (const s of [`script-src 'unsafe-inline' ${h.url}/;`, `style-src 'unsafe-inline' ${h.url}/;`, "form-action 'none'", `font-src ${url('/themes/').href};`]) expect(policy).toContain(s)
    for (const [k, v] of [['x-robots-tag', 'noindex, nofollow'], ['referrer-policy', 'no-referrer'], ['cache-control', 'no-store']]) expect(res.headers.get(k!)).toBe(v!)
    expect(page.length).toBeLessThan(1500)
    expect((await (await fetch(`${h.url}/screens/home.html`)).text()).match(/<title>/g)).toHaveLength(1)
    expect(page).not.toContain('--pico-font')
    expect(page).toContain('<link rel="stylesheet" href="../sketch.css">')
    expect(page).toContain('<script src="../links.js" data-me="report" data-back="home.html"></script>')
    // No second policy in the page: it would shut out the two files.
    expect(page).not.toContain('http-equiv')
    expect(await (await fetch(`${h.url}/sketch.css`)).text()).toContain('--pico-font')
    const links = await (await fetch(`${h.url}/links.js`)).text()
    expect(links).toContain('files = {"home":"home.html","report":"report.html"}')
    expect(() => new Function(links)).not.toThrow()
    for (const p of ['screens/alarm.html', 'screens/constructor.html', 'other']) expect([p, (await fetch(`${h.url}/${p}`)).status]).toEqual([p, 404])
  })

  test('everything of the user\'s and the model\'s is escaped', async () => {
    const X = '</pre></title><script>alert(1)</script><img src=x>', cache = new ScreenCache()
    const home = cache.addScreen(`An app ${X}`, null, ver(`<button data-action="@next: ${X.replace(/</g, '&lt;')}">&lt;script>go</button><a data-action="@far: &lt;script>far">Far</a>`, X), null, X)!
    cache.addScreen(home.app, `@next: ${X}`, ver('<p>', X), { key: home.key, label: X })
    cache.setBox(home.app, 'add', 'rules', { id: 'r', text: X }, 'user')
    start(cache)
    const page = await (await fetch((await make(home.app)).url)).text()
    expect(page).not.toMatch(/<script|<img/)
    expect(page.match(/<\/title>/g)).toHaveLength(1)
    expect(page).toContain('&lt;script&gt;far')
  })

  test('asked again, the same link has 7 new days; past them it is gone, forgotten, and a new one is another', async () => {
    const cache = project(new ScreenCache())
    start(cache)
    const h = await make(), own = cache.ownShared(APP), soon = new Date(Date.now() + 1000).toISOString()
    own.handout!.until = soon
    const again = await make()
    expect(again.url).toBe(h.url)
    expect(again.until > soon).toBe(true)
    own.handout!.until = PAST
    await isGone(h.url)
    expect(own.handout).toBeUndefined()
    expect(cache.serialize()).not.toContain(h.url.split('/h/')[1]!)
    own.handout = { token: h.url.split('/h/')[1]!, until: PAST }
    const next = await make()
    expect(next.url).not.toBe(h.url)
    await isGone(h.url)
    expect((await fetch(next.url)).status).toBe(200)
  })

  test('it goes with its project: Start over, or Delete of its Home', async () => {
    const cache = project(new ScreenCache())
    start(cache)
    const h = await make()
    await post('/api/delete-app', { app: APP })
    await isGone(h.url)
    project(cache)
    await isGone(h.url)
    const h2 = await make()
    await post('/api/delete', { key: cache.map(APP).root })
    await isGone(h2.url)
  })

  test('a handout\'s token opens no share link, nor a share link\'s a handout; an edit link may make none; the tour and what is not there have none', async () => {
    start(project(new ScreenCache()))
    const h = await make(), token = h.url.split('/h/')[1]!
    const link = async (role: string) => ((await (await post('/api/share', { app: APP, role })).json()) as { token: string }).token
    for (const role of ['view', 'comment', 'edit']) {
      const t = await link(role)
      await isGone(url(`/h/${t}`).href)
      expect((await post('/api/handout', { app: APP }, { 'x-uxwoz-share': t })).status).toBe(403)
    }
    expect((await fetch(url(`/s/${token}`))).status).toBe(404)
    expect((await fetch(url(`/api/s/${token}/map`))).status).toBe(404)
    expect((await fetch(url(`/api/apps`), { headers: { 'x-uxwoz-share': token } })).status).toBe(403)
    for (const app of ['tour', 'Nothing here', '', 7]) expect([app, (await post('/api/handout', { app })).ok]).toEqual([app, false])
    // Another site's page cannot make one.
    expect((await post('/api/handout', { app: APP }, { origin: 'https://evil.example' })).status).toBe(403)
    // Nor does the list of links name it: it is the prompt's.
    expect(await (await fetch(url(`/api/shares?app=${encodeURIComponent(APP)}`))).text()).not.toContain(token)
  })

  test('a data file from before handouts opens unchanged, and one with a handout keeps it', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-handout-')), 'c.json')
    writeFileSync(file, project(new ScreenCache()).serialize())
    const old = new ScreenCache(file)
    expect(old.warning).toBeNull()
    expect(JSON.parse(old.serialize())).toEqual(JSON.parse(readFileSync(file, 'utf8')))
    start(old)
    const h = await make()
    expect(new ScreenCache(file).handed(h.url.split('/h/')[1]!)).toMatchObject({ handout: { until: h.until } })
  })

  test('the owner\'s gate leaves the link open and the making shut', async () => {
    start(project(new ScreenCache()), { owner: 'sesame', public: false })
    expect((await post('/api/handout', { app: APP })).status).toBe(401)
    const h = await make(APP, { cookie: 'uxwoz_owner=sesame' })
    expect((await fetch(h.url)).status).toBe(200)
    expect((await fetch(`${h.url}/screens/home.html`)).status).toBe(200)
  })
})

describe('the handout in public mode', () => {
  const at = (o: object = {}) => {
    const store = people(':memory:'), usersDir = mkdtempSync(join(tmpdir(), 'uxwoz-handout-'))
    start(new ScreenCache(), { public: true, owner: 'sesame', people: store, usersDir, ...o })
    /** A person with the project: a visitor, or registered with an email. */
    const person = (email?: string) => {
      const p = store.makeVisitor('10.0.0.1')!
      project(server!.desks.desk(p.person.id)!.cache)
      if (email) store.db.query('UPDATE people SET email = ? WHERE id = ?').run(email, p.person.id)
      return { id: p.person.id, cookie: { cookie: `uxwoz_who=${p.token}` } }
    }
    const count = () => (store.db.query('SELECT count(*) AS n FROM people').get() as { n: number }).n
    return { store, person, count }
  }

  test('a visitor registers first; a registered person\'s link opens for anyone, makes nobody, and works with their desk closed', async () => {
    const { person, count, store } = at({ idleMs: 0 })
    const vic = person(), ana = person('ana@example.com')
    const no = await post('/api/handout', { app: APP }, vic.cookie)
    expect([no.status, await no.json()]).toEqual([403, { error: 'Register to export it.', reason: 'register' }])
    expect((await post('/api/handout', { app: APP })).status).toBe(401)
    const h = await make(APP, ana.cookie), token = h.url.split('/h/')[1]!, before = count()
    server!.desks.sweep(Date.now() + DAY)
    expect(server!.desks.open()).not.toContain(ana.id)
    for (const p of ['', '/screens/home.html', '/sketch.css', '/links.js', '/nicesnore.zip']) {
      const res = await fetch(h.url + p)
      expect([p, res.status, res.headers.get('set-cookie')]).toEqual([p, 200, null])
      await res.arrayBuffer()
    }
    expect(count()).toBe(before)
    // Past its time it leaves the index too.
    server!.desks.desk(ana.id)!.cache.ownShared(APP).handout!.until = PAST
    await isGone(h.url)
    expect(store.shareOwner(token)).toBeNull()
  })

  test('it goes with the account, and leaves the index with the project', async () => {
    const { person, store } = at()
    const ana = person('ana@example.com'), h = await make(APP, ana.cookie)
    expect((await post('/api/delete-account', { email: 'ana@example.com' }, ana.cookie)).status).toBe(204)
    await isGone(h.url)
    const bob = person('bob@example.com'), b = await make(APP, bob.cookie)
    await post('/api/delete-app', { app: APP }, bob.cookie)
    expect(store.shareOwner(b.url.split('/h/')[1]!)).toBeNull()
    await isGone(b.url)
  })
})

test('the hint after Copy says where the prompt goes, and what the agent has to design', () => {
  expect(copiedHint(0)).toBe('Prompt copied: paste it into your coding agent.')
  expect(copiedHint(1)).toBe('Prompt copied: paste it into your coding agent. 1 mock is linked but not drawn, so your agent has to design it.')
  expect(copiedHint(3)).toBe('Prompt copied: paste it into your coding agent. 3 mocks are linked but not drawn, so your agent has to design them.')
})

describe('the prompt while its page stays open', () => {
  const at = Date.parse('2027-01-01T00:00:00Z')
  const answer = (n: number, days = 7, status = 200) => async () => Response.json(status === 200 ? { prompt: `prompt ${n}`, until: new Date(at + days * DAY).toISOString(), missing: 0 } : { error: 'no such project' }, { status })
  function page() {
    const said: [string, string?][] = [], o = { now: at, ask: answer(1) as () => Promise<Response> }
    const p = new Prompt(() => o.ask(), (text, why) => { said.push(why ? [text, (why as Error).message] : [text]) }, () => o.now)
    return { p, o, said }
  }

  test('asked again, what shows stays until the answer is there, and Copy has a prompt all the while', async () => {
    const { p, o, said } = page()
    await p.load()
    let answered = (_: Response) => {}
    o.ask = () => new Promise((r) => { answered = r })
    const again = p.load()
    expect([p.works(), p.got!.prompt, said]).toEqual([true, 'prompt 1', [['prompt 1']]])
    answered(await answer(2)())
    await again
    expect([p.got!.prompt, said.at(-1)]).toEqual(['prompt 2', ['prompt 2']])
  })

  test('past its 7 days it is not copied: a new one is made first', async () => {
    const { p, o, said } = page()
    await p.load()
    o.now += 8 * DAY
    expect(p.works()).toBe(false)
    o.ask = answer(2, 15)
    await p.load()
    expect([p.works(), said]).toEqual([true, [['prompt 1'], [MAKING], ['prompt 2']]])
  })

  test('the server away for a moment changes nothing while the link works; a project that is gone has no prompt', async () => {
    const { p, o, said } = page()
    await p.load()
    for (const ask of [async () => { throw new Error('offline') }, answer(0, 7, 502)]) { o.ask = ask; await p.load() }
    expect([p.works(), said]).toEqual([true, [['prompt 1']]])
    o.ask = answer(0, 7, 404)
    await p.load()
    expect([p.works(), said.at(-1)]).toEqual([false, ['There is no prompt now. Go back and open this page again.', 'no such project']])
  })
})
