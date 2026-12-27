// Feature: Export project writes a mockup as a zip: the prompt, the boxes and every drawn screen (no model calls).
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_MODEL, ScreenCache, crc32, zip, type Version } from '@uxwoz/core'
import { contentPolicy } from '@uxwoz/core/frame'
import { createServer } from '@uxwoz/web/src/server.ts'
import { exportHint } from '../packages/web/src/export-hint.ts'
import { SPEC, exportFiles, screenPage, slugOf } from '../packages/web/src/export.ts'

/** The entries of a zip, read from its central directory: name, size, and the stored bytes as text. */
function unzip(z: Uint8Array): Record<string, string> {
  const v = new DataView(z.buffer, z.byteOffset, z.byteLength), dec = new TextDecoder()
  const end = z.length - 22
  expect(v.getUint32(end, true)).toBe(0x06054b50)
  const out: Record<string, string> = {}
  let at = v.getUint32(end + 16, true)
  for (let i = 0; i < v.getUint16(end + 10, true); i++) {
    expect(v.getUint32(at, true)).toBe(0x02014b50)
    const size = v.getUint32(at + 24, true), n = v.getUint16(at + 28, true), local = v.getUint32(at + 42, true)
    const name = dec.decode(z.subarray(at + 46, at + 46 + n))
    const start = local + 30 + v.getUint16(local + 26, true)
    const data = z.subarray(start, start + size)
    expect(crc32(data)).toBe(v.getUint32(at + 16, true))
    out[name] = dec.decode(data)
    at += 46 + n
  }
  return out
}

const ver = (html: string): Version => ({
  html, model: DEFAULT_MODEL, servedModel: null, createdAt: '2026-11-09T00:00:00Z', device: 'phone',
  costUsd: 0.001, costEstimated: false, firstChunkMs: 900, totalMs: 4000, finishReason: 'stop',
})

describe('zip writer', () => {
  test('a zip of stored entries with UTF-8 names and the standard CRC-32 reads back, also with unzip', async () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
    const z = zip([{ name: 'a.txt', data: 'hello' }, { name: 'dir/č.md', data: '# Ž\n' }, { name: 'bin', data: new Uint8Array([0, 255, 7]) }])
    const files = unzip(z)
    expect(Object.keys(files)).toEqual(['a.txt', 'dir/č.md', 'bin'])
    expect(files['dir/č.md']).toBe('# Ž\n')
    if (!Bun.which('unzip')) return
    const path = join(mkdtempSync(join(tmpdir(), 'uxwoz-zip-')), 't.zip')
    writeFileSync(path, z)
    const p = Bun.spawnSync(['unzip', '-t', path])
    expect(p.exitCode).toBe(0)
    expect(p.stdout.toString()).toContain('No errors detected')
  })
})

describe('export project', () => {
  const APP = 'A tiny sleep tracker'
  let server: ReturnType<typeof createServer>
  beforeAll(() => {
    const cache = new ScreenCache()
    const home = cache.addScreen(APP, null, ver('<title>Tonight</title><nav class="tabs"><a data-action="@home" aria-current="page">Home</a></nav><h1>Tonight</h1><section style="height:50vh">Sleep well</section><button data-action="@report: The sleep report">Report</button><a data-action="@alarm: Set an alarm">Alarm</a>'))!
    cache.addScreen(APP, '@report: The sleep report', ver('<title>Sleep report</title><nav class="tabs"><a data-action="@home">Home</a></nav><h1>Report</h1>'), { key: home.key, label: 'Report' })
    cache.setBox(APP, 'add', 'rules', { id: 'calm', text: 'Use calm colors.' }, 'user')
    server = createServer({ port: 0, cache, log: () => {} })
  })
  afterAll(() => server.stop(true))

  test('the zip holds the handoff, Rules and one page per drawn screen', async () => {
    const res = await fetch(new URL(`/api/export?app=${encodeURIComponent(APP)}`, server.url))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('application/zip')
    // The counts the page's hint says: home and report drawn, alarm not.
    expect([res.headers.get('x-uxwoz-drawn'), res.headers.get('x-uxwoz-missing')]).toEqual(['2', '1'])
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="a-tiny-sleep-tracker.zip"')
    const raw = unzip(new Uint8Array(await res.arrayBuffer()))
    expect(Object.keys(raw).sort()).toEqual(['HANDOFF.md', 'README.md', 'rules.md', 'screens/home.html', 'screens/report.html'].map((n) => `a-tiny-sleep-tracker/${n}`))
    const files = Object.fromEntries(Object.entries(raw).map(([n, t]) => [n.replace('a-tiny-sleep-tracker/', ''), t]))
    const home = files['screens/home.html']!
    // As in the app's frame: vh is pixels of the phone's 844 px height, and the page is at least that tall.
    expect(home).toContain('<section style="height:422px">')
    expect(home).toContain('min-height: 844px')
    // As in the app: the control with the action wins over a link inside it, the page is as stored, back opens the tree parent.
    expect(home).toContain(`const el = e.target.closest('[data-action]')`)
    expect(home).toContain('<a data-action="@home" aria-current="page">')
    expect(files['screens/report.html']).not.toContain('aria-current="page">')
    expect(home).toContain('back = null')
    expect(files['screens/report.html']).toContain('back = "home.html"')
    expect(home).toContain('<nav class="tabs">')
    expect(home.match(/<title>/g)).toHaveLength(1)
    expect(home).toContain('--pico-') // the theme inlined
    expect(home).toContain('location.href = file')
    expect(files['HANDOFF.md']).toContain('is not drawn yet')
    for (const s of SPEC) expect(files['HANDOFF.md']).toContain(s)
    expect(files['HANDOFF.md']).toContain('every item opens its own screen')
    expect(home).toContain('"report":"report.html"')
    expect(home).not.toContain('"alarm"')
    expect(files['README.md']).toContain('**Tonight**')
    expect(files['README.md']).toContain('**Sleep report**')
    expect(files['README.md']).toContain('"Report" on Tonight')
    expect(files['README.md']).toContain('"Home" on Sleep report')
    expect(files['README.md']).toMatch(/## Not drawn yet[\s\S]*`@alarm`: Set an alarm/)
    expect(files['rules.md']).toContain('- calm: Use calm colors.')
    expect(files['HANDOFF.md']).toContain('## Prompt to paste')
  })

  test('an exported page carries the content policy, before anything it could load', () => {
    const home = new ScreenCache().addScreen('Recipes', null, ver('<h1>Hi</h1>'))!
    expect(screenPage(home, '', { home: 'home.html' }, null)).toStartWith(`<!doctype html><html data-theme="light"><head><meta charset="utf-8">${contentPolicy()}`)
  })

  test('a button to a mock not drawn names it, in the exported page (XWZ049)', () => {
    const cache = new ScreenCache()
    const home = cache.addScreen('Recipes', null, { ...ver('<button data-action="@meal-planner: Plan">Go</button>'), name: '</title></script><b>Home' })!
    expect(screenPage({ ...home, versions: [{ ...home.versions.at(-1)!, html: '<h1>\u05e9\u05dc\u05d5\u05dd</h1>' }] }, '', { home: 'home.html' }, null)).toContain('<body><main dir="rtl"><h1>')
    const page = screenPage(home, '', { home: 'home.html', '</script>': 'x.html' }, null).replace('me = "home"', 'me = "stats"')
    const script = page.match(/<script>([\s\S]*?)<\/script>/)![1]!
    // Run on a document that only keeps its listeners and what is put in it.
    const on: Record<string, (e: any) => void> = {}, shown: any[] = [], location = { href: '' }
    class Element { closest(q: string) { return q === '[data-action]' ? this : null }; matches() { return false }; constructor(private action: string) {}; getAttribute() { return this.action } }
    const document = {
      addEventListener: (t: string, f: (e: any) => void) => { on[t] = f },
      createElement: () => ({ style: {}, setAttribute() {} }), body: { append: (e: any) => shown.push(e) },
    }
    new Function('document', 'location', 'history', 'Element', 'setTimeout', 'clearTimeout', script)(document, location, {}, Element, () => 0, () => {})
    const click = (action: string) => on.click!({ target: new Element(action), preventDefault() {} })
    click('Something else')
    click('@meal planner') // no name in the app either (screenRef)
    expect(shown).toHaveLength(0)
    click('@meal-planner: Plan the week')
    expect(shown.map((e) => e.textContent)).toEqual(['Meal planner is not drawn yet'])
    expect(location.href).toBe('')
    on.submit!({ target: new Element('@shopping_list'), preventDefault() {} })
    expect(shown.map((e) => e.textContent)).toEqual(['Shopping list is not drawn yet'])
    click('@constructor') // Object's own, not a file
    expect(shown.map((e) => e.textContent)).toEqual(['Constructor is not drawn yet'])
    expect(location.href).toBe('')
    click('@home')
    expect(location.href).toBe('home.html#from-stats')
    // A mock's name cannot end the title or the script.
    expect(page).toContain('<title>&lt;/title&gt;&lt;/script&gt;&lt;b&gt;Home</title>')
    expect(page.match(/<\/script>/g)).toHaveLength(1)
  })

  test('XWZ083: back is the browser\'s when a page of ours led here, else the tree parent; nothing on Home', () => {
    const cache = new ScreenCache()
    const home = cache.addScreen('Recipes', null, ver('<h1>Hi</h1>'))!
    const run = (hash: string, back: string | null, length = 2) => {
      const on: Record<string, (e: any) => void> = {}, location = { href: '', hash }, went: string[] = []
      class Element { closest() { return this }; matches() { return false }; getAttribute() { return 'back' } }
      const script = screenPage(home, '', { home: 'home.html' }, back).match(/<script>([\s\S]*?)<\/script>/)![1]!
      new Function('document', 'location', 'history', 'Element', script)({ addEventListener: (t: string, f: any) => { on[t] = f } }, location, { length, back: () => went.push('back') }, Element)
      on.click!({ target: new Element(), preventDefault() {} })
      return went[0] ?? location.href
    }
    expect(run('#from-orders', 'home.html')).toBe('back')
    expect(run('', 'home.html')).toBe('home.html')
    expect(run('#from-orders', 'home.html', 1)).toBe('home.html') // its address opened in a new tab
    expect(run('#from-orders', null)).toBe('back')
    expect(run('', null)).toBe('')
  })

  test('the hint counts the mocks drawn and missing, and says nothing of missing ones when there are none', () => {
    expect(exportHint('recipe-box.zip', 2, 4)).toBe('Saved recipe-box.zip: 2 mocks. 4 more are linked but not drawn, and your agent is told to design them in the same style. To decide how they look, open them first.')
    expect(exportHint('a.zip', 1, 1)).toBe('Saved a.zip: 1 mock. 1 more is linked but not drawn, and your agent is told to design it in the same style. To decide how it looks, open it first.')
    expect(exportHint('a.zip', 6, 0)).toBe('Saved a.zip: the whole project, 6 mocks, for your developer or your coding agent to build from.')
  })

  test('the zip\'s name is the project\'s words: accents dropped, cut at a whole word, at most 40 letters (XWZ017)', () => {
    expect(slugOf('Čišćenje stana: a cleaning app')).toBe('ciscenje-stana-a-cleaning-app')
    expect(slugOf('Booking app for a small dog grooming salon with reminders')).toBe('booking-app-for-a-small-dog-grooming')
    expect(slugOf('Booking app for a small dog grooming sal')).toBe('booking-app-for-a-small-dog-grooming-sal')
    expect(slugOf('x'.repeat(60))).toBe('x'.repeat(40))
    expect(slugOf('?!')).toBe('mockup')
    // A cut that would leave less than half the limit cuts the long word instead.
    expect(slugOf(`my ${'a'.repeat(45)}`)).toBe(`my-${'a'.repeat(37)}`)
  })

  test('XWZ078: the prompt to paste has the whole sentence, however long, on one line', () => {
    const app = `A tool for small dev teams that finds stale feature flags in their GitHub repos,\n${'shows who owns each flag, '.repeat(5)}\n\`\`\`\nand opens cleanup pull requests`
    const cache = new ScreenCache()
    cache.addScreen(app, null, ver('<h1>Flags</h1>'))
    const m = cache.map(app), handoff = String(exportFiles(app, m.entries, m.boxes, '')![0]!.data)
    expect(handoff.split('## Prompt to paste')[1]).toContain(`mockup of "${app.replace(/\s+/g, ' ')}". Read`)
    expect(handoff.match(/^```/gm)).toHaveLength(2)
  })

  test('a mockup with no drawn first screen is 404', async () => {
    expect((await fetch(new URL('/api/export?app=nothing+here', server.url))).status).toBe(404)
  })
})
