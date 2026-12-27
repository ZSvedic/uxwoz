// What a search engine meets (spec/behavior.md, Search engines): the main address of each page, robots.txt, the sitemap,
// share links kept out, and /about; with the owner's gate on or off, with no cookie, making no visitor.
import { afterEach, describe, expect, test } from 'bun:test'
import { ScreenCache } from '@uxwoz/core'
import { copyFileSync, mkdtempSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { people } from '../packages/web/src/people.ts'
import { APP_URL, createServer } from '@uxwoz/web/src/server.ts'
import { DEMO_FILE, DEMO_TOKENS } from '../scripts/make-demo-cache.ts'

const WEB = resolve(import.meta.dir, '../packages/web')
let server: ReturnType<typeof createServer> | null = null
afterEach(() => { server?.stop(true); server = null })
const noModel = async () => { throw new Error('a model was called') }
function start(o: object = {}) {
  server?.stop(true)
  const file = join(mkdtempSync(join(tmpdir(), 'uxwoz-search-')), 'cache.json')
  copyFileSync(DEMO_FILE, file)
  server = createServer({ port: 0, cache: new ScreenCache(file), env: {}, log: () => {}, fetch: noModel as any, public: false, owner: '', ...o })
}
const get = (path: string) => fetch(new URL(path, server!.url), { redirect: 'manual' })
const canonical = (html: string) => [...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map((m) => m[1])
const MODES: [string, () => object][] = [
  ['a local copy', () => ({})],
  ['a private server', () => ({ owner: 'sesame' })],
  ['public mode', () => ({ public: true, owner: 'sesame', people: people(':memory:') })],
]
const PAGES = ['/about', '/privacy', '/robots.txt', '/sitemap.xml', '/about/canvas.webp', '/about/mock.webp', '/about/rules.webp']

describe('search engines', () => {
  test.each(MODES)('%s: a crawler with no cookie reads the pages, robots.txt and the sitemap, and gets no cookie', async (_, o) => {
    start(o())
    for (const path of PAGES) {
      const res = await get(path)
      expect([path, res.status, res.headers.get('set-cookie'), res.headers.get('x-robots-tag')]).toEqual([path, 200, null, null])
    }
  })

  test('in public mode a crawl of every page and link makes no person', async () => {
    const store = people(':memory:')
    start({ public: true, owner: 'sesame', people: store })
    for (const path of ['/', '/tour', '/m/abc123', ...PAGES, ...Object.values(DEMO_TOKENS).map((t) => `/s/${t}`), '/s/dead']) {
      expect([path, (await get(path)).headers.get('set-cookie')]).toEqual([path, null])
    }
    expect(store.db.query('SELECT count(*) AS n FROM people').get()).toEqual({ n: 0 })
  })

  test('each page names its main address: the app one for all of its own', async () => {
    start()
    for (const [path, want] of [['/', ''], ['/tour', ''], ['/tour/meet-woz', ''], ['/m/abc123/home', ''], ['/about', 'about'], ['/privacy', 'privacy']] as const) {
      expect([path, canonical(await (await get(path)).text())]).toEqual([path, [APP_URL + want]])
    }
  })

  test('an address with a slash at its end goes to the one without, never to another site', async () => {
    start()
    for (const [path, to] of [['/about/', '/about'], ['/privacy/?a=1', '/privacy?a=1'], ['/m/abc123/home/', '/m/abc123/home']] as const) {
      const res = await get(path)
      expect([path, res.status, res.headers.get('location')]).toEqual([path, 301, to])
    }
    for (const path of ['//evil.example/', '/%5Cevil.example/', '/nothing']) {
      const res = await fetch(server!.url.origin + path, { redirect: 'manual' })
      expect([path, res.status, res.headers.get('location')]).toEqual([path, 404, null])
    }
    expect((await fetch(new URL('/about/', server!.url), { method: 'POST', redirect: 'manual' })).status).toBe(404)
  })

  test('robots.txt blocks nothing, so the noindex of share links is seen, and names the sitemap', async () => {
    start()
    const robots = await get('/robots.txt')
    expect(robots.headers.get('content-type')).toContain('text/plain')
    const text = await robots.text()
    expect(text).not.toContain('Disallow')
    expect(text).toContain(`Sitemap: ${APP_URL}sitemap.xml`)
    const map = await get('/sitemap.xml')
    expect(map.headers.get('content-type')).toContain('xml')
    expect([...(await map.text()).matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1])).toEqual([APP_URL, `${APP_URL}about`, `${APP_URL}privacy`])
  })

  test.each(MODES)('%s: every answer at a share link says noindex, and names no other page', async (_, o) => {
    start(o())
    for (const [token, status] of [[DEMO_TOKENS.view, 200], [DEMO_TOKENS.comment, 200], [DEMO_TOKENS.edit, 200], ['dead', 404]] as const) {
      const res = await get(`/s/${token}`)
      expect([token, res.status, res.headers.get('x-robots-tag'), canonical(await res.text())]).toEqual([token, status, 'noindex', []])
    }
  })
})

describe('/about', () => {
  test('is readable with no script: one h1, headings, real links, and it says Wizard of Oz', async () => {
    start()
    const html = (await (await get('/about')).text()).replace(/<style>[\s\S]*?<\/style>/, '')
    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(html.match(/<h2/g)!.length).toBeGreaterThan(3)
    for (const to of ['/', '/tour', '/privacy', 'https://github.com/ZSvedic/uxwoz', 'https://www.nngroup.com/articles/wizard-of-oz/']) expect(html).toContain(`<a href="${to}">`)
    expect(html).toContain('UX Wizard of Oz')
    expect(html).not.toMatch(/{{|<!--|—/)
    const words = html.slice(html.indexOf('<main')).replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length
    expect(words).toBeGreaterThan(400)
    expect(words).toBeLessThan(700)
  })

  test('its pictures are there, small, with alt text and their real size; no other file is served', async () => {
    start()
    const imgs = [...readFileSync(join(WEB, 'src/about.html'), 'utf8').matchAll(/<img src="(\/about\/([\w.]+))" width="(\d+)" height="(\d+)"[^>]* alt="([^"]+)"/g)]
    expect(imgs).toHaveLength(3)
    for (const [, path, file, w, h, alt] of imgs) {
      const res = await get(path!), b = Buffer.from(await res.arrayBuffer())
      expect([path, res.status, res.headers.get('content-type')]).toEqual([path, 200, 'image/webp'])
      expect(statSync(join(WEB, 'about', file!)).size).toBeLessThan(150 * 1024)
      // An extended WebP's header, as Chrome writes it: width and height, each less one, in 3 bytes.
      expect(b.toString('latin1', 12, 16)).toBe('VP8X')
      expect([path, b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]).toEqual([path, Number(w), Number(h)])
      expect(alt!.length).toBeGreaterThan(20)
    }
    for (const path of ['/about/admin.ts', '/about/..%2Fsrc%2Fadmin.ts']) expect([path, (await get(path)).status]).toEqual([path, 404])
  })

  test('the menu and the privacy page link to it', async () => {
    start()
    for (const path of ['/', '/privacy']) expect([path, (await (await get(path)).text()).includes('href="/about"')]).toEqual([path, true])
  })
})
