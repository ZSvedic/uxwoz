// A mock shown the way the app shows it (framePage with Pico and the Mockup theme, a frame with the app's sandbox
// flags, at the device's size) in one headless Chrome, and measured there. `starters:record` checks each design right after it is drawn, and `bun run starters:check` checks every
// design in recordings/*.json: one line a broken design (file, screen, design, why), then PASS or FAIL.
// `bun scripts/mock-check.ts --caches <folder>` checks every screen's newest design in the cache files of a folder
// (time-model.ts keeps its caches in one), as the app frames it, and ends with a CHECK line of counts.
//
// A mock is broken when it hangs or its script throws at load, when its page is wider than its device by more than
// WIDE_PX (a page a person must drag sideways to read), or when text lies over a control (see `brokenWhy`).
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import type { ScreenCache } from '@uxwoz/core'
import { DEVICES, FRAME_SANDBOX, framePage, type Device } from '@uxwoz/core/frame'

// ---- What counts as broken (no Chrome) ----

/**
 * How far a page may reach past its device's width before it is broken: room for a shadow, a focus ring, a rounding.
 * On 2026-12-09 the 214 recorded designs were 0 px too wide or 43 px and more, each of those a row or a table cut at
 * the frame's edge, so a margin this small flags no design a person would call whole.
 */
export const WIDE_PX = 8

/** `textOver`: the first text that lies over a control, and the control. */
export interface Measure { scriptErrors: string[]; overflowX: number; hangs?: boolean; textOver?: string | null }

/** Why a measured mock is broken, or null: it hangs at load, a script error at load, a page wider than its device by more than WIDE_PX, then text over a control. */
export function brokenWhy(m: Measure): string | null {
  if (m.hangs) return 'hangs at load'
  if (m.scriptErrors.length) return `script error: ${m.scriptErrors[0]!.split('\n')[0]!.slice(0, 200)}`
  if (m.overflowX > WIDE_PX) return `${Math.round(m.overflowX)} px wider than its device`
  if (m.textOver) return `text over a control: ${m.textOver}`
  return null
}

/** A result a person gets from what they did, then, in the same sentence, that it is not known. A slot or a seat may well be unavailable. */
const NO_RESULT = /(?:\b(?:your|today's) (?:\w+ ){0,3}?(?:stars|points|rank|results?|score|streak|total|balance)|\b(?:score|streak|total|balance))\b[^.!?\d]{0,40}?(?:(?:\bnot|n't) (?:\w+ )?(?:available|known|shown)|\bunavailable|\bunknown|\bmissing)\b/i

/**
 * The words with which a mock says that the person's result is not known (*Your score isn't available on this screen*), or
 * null. For mocks drawn again on purpose (`starters:record --only`); no reason to call a recorded one broken.
 */
export function saysUnknown(html: string): string | null {
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&#39;|&rsquo;|’/g, "'").replace(/\s+/g, ' ')
  const m = NO_RESULT.exec(text)
  return m && `says it does not know the result: "${m[0]}"`
}

/** How many times a design is drawn before its example fails. */
export const TRIES = 3

/**
 * Draw until the design is whole: `draw` makes one, `check` says why it is broken or null, `drop` takes a broken one
 * out of the server's cache before the next try. After TRIES broken designs it throws with the mock's name.
 */
export async function drawWhole<T>(name: string, draw: () => Promise<T>, check: (d: T) => Promise<string | null>,
  drop: (d: T) => void, log: (m: string) => void = console.log): Promise<T> {
  let why = ''
  for (let i = 1; i <= TRIES; i++) {
    const d = await draw()
    const bad = await check(d)
    if (!bad) return d
    why = bad
    drop(d)
    log(`  ${name}: broken (${bad}), try ${i} of ${TRIES}`)
  }
  throw new Error(`${name} broken ${TRIES} times: ${why}`)
}

/**
 * Take a screen's newest design out of the cache, so no later design is drawn from it: the version, or the screen
 * when it is its only one. Not an Undo: an undone version comes back with the next design.
 */
export function dropNewest(cache: ScreenCache, key: string) {
  const e = cache.get(key)
  if (!e) return
  if (e.versions.length < 2) { cache.delete(key); return }
  e.versions.pop()
  e.draws = Math.max(1, (e.draws ?? 1) - 1)
  cache.save()
}

// ---- Chrome over the DevTools protocol ----

export const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const CALL_MS = 15_000
/** The strip under a cut page that says *continues* (shoot.ts). */
export const BAND = 32
export class Timeout extends Error {}
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export class Chrome {
  private id = 0
  private waiting = new Map<number, { ok: (v: any) => void; no: (e: Error) => void }>()
  private listeners = new Map<string, (method: string, params: any) => void>()
  constructor(private proc: ReturnType<typeof Bun.spawn>, private ws: WebSocket, private profile: string) {
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(String(e.data))
      const w = m.id && this.waiting.get(m.id)
      if (w) { this.waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result) }
      else if (m.method && m.sessionId) this.listeners.get(m.sessionId)?.(m.method, m.params)
    })
    ws.addEventListener('close', () => this.kill())
  }
  static async start(): Promise<Chrome> {
    const profile = mkdtempSync(join(tmpdir(), 'uxwoz-chrome-'))
    // The frame stays in the page's own process, so its contexts and errors reach the tab's session.
    const proc = Bun.spawn([CHROME, '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
      '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--disable-features=IsolateSandboxedIframes', 'about:blank'],
      { stdout: 'ignore', stderr: 'ignore' })
    const portFile = join(profile, 'DevToolsActivePort')
    for (let i = 0; i < 75 && !existsSync(portFile); i++) await sleep(200)
    const [port, path] = readFileSync(portFile, 'utf8').split('\n')
    const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`)
    await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no) })
    return new Chrome(proc, ws, profile)
  }
  send(method: string, params: any = {}, sessionId?: string): Promise<any> {
    const id = ++this.id
    return new Promise((ok, no) => {
      const t = setTimeout(() => { this.waiting.delete(id); no(new Timeout(`${method}: no answer in ${CALL_MS / 1000} s`)) }, CALL_MS)
      this.waiting.set(id, { ok: (v) => { clearTimeout(t); ok(v) }, no: (e) => { clearTimeout(t); no(e) } })
      try { this.ws.send(JSON.stringify({ id, method, params, sessionId })) } catch (e) { this.waiting.get(id)?.no(e as Error) }
    })
  }
  async tab(host: string) {
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true })
    const call = (method: string, params: any = {}) => this.send(method, params, sessionId)
    const errors: string[] = []
    this.listeners.set(sessionId, (method, p) => {
      // Only an uncaught exception is a script error; a console.error is the page's own business.
      if (method === 'Runtime.exceptionThrown') errors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text)
    })
    await call('Page.enable'); await call('Runtime.enable')
    await call('Page.navigate', { url: host })
    for (let i = 0; i < 50 && (await call('Runtime.evaluate', { expression: 'typeof show', returnByValue: true })).result.value !== 'function'; i++) await sleep(100)
    return { call, errors }
  }
  kill() {
    for (const w of this.waiting.values()) w.no(new Error('Chrome closed'))
    this.waiting.clear()
    try { this.ws.close() } catch {}
    this.proc.kill()
    rmSync(this.profile, { recursive: true, force: true })
  }
}
export type Tab = Awaited<ReturnType<Chrome['tab']>>

/** What the app's and the player's pages say of their frames: none may go to another site. */
export const FRAME_SRC = `<meta http-equiv="Content-Security-Policy" content="frame-src 'self'">`

// The host page: the frame at the top left, as the app's card holds it; for the page picture a line where the first view
// ends and the word *continues* under a cut page. Fonts are served from /themes/ as the app serves them.
const HOST = `<!doctype html><html><head><meta charset="utf-8">${FRAME_SRC}<style>html,body{margin:0;background:#fff}
iframe{position:absolute;left:0;top:0;border:0;display:block}
.line{position:absolute;left:0;right:0;border-top:2px dashed #d92c5c;pointer-events:none}
.band{position:absolute;left:0;right:0;height:${BAND}px;background:#eee;color:#555;font:600 15px/${BAND}px -apple-system,Helvetica,sans-serif;text-align:center}
</style><script>
function show(srcdoc, w, h, sandbox) {
  document.body.replaceChildren()
  const f = document.createElement('iframe')
  f.setAttribute('sandbox', sandbox); f.width = w; f.height = h
  return new Promise((r) => { f.onload = () => r(true); f.srcdoc = srcdoc; document.body.append(f) })
}
function stretch(shotH, firstH, cut) {
  const f = document.querySelector('iframe'); f.height = shotH
  if (shotH > firstH) { const l = document.createElement('div'); l.className = 'line'; l.style.top = (firstH - 1) + 'px'; document.body.append(l) }
  if (cut) { const b = document.createElement('div'); b.className = 'band'; b.style.top = shotH + 'px'; b.textContent = 'continues'; document.body.append(b) }
}
</script></head><body></body></html>`

// Two paints, or 200 ms where a tab in the background paints none.
export const PAINTS = `Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), new Promise((r) => setTimeout(r, 200))])`

// Run in the frame's document (an isolated world: its DOM, not its script): wait for the theme's font and two paints, then measure.
const MEASURE = `(async () => {
  const PAINTS = () => ${PAINTS}
  await Promise.all([document.fonts.load('400 16px "Playpen Sans"', 'a\u010d'), document.fonts.load('700 16px "Playpen Sans"', 'a\u010d')]).catch(() => {})
  await document.fonts.ready
  await PAINTS()
  const de = document.documentElement, W = de.clientWidth
  let cutOffText = 0
  for (const el of document.body.querySelectorAll('*')) {
    const texts = [...el.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim())
    if (!texts.length || !el.getClientRects().length) continue
    let cut = false
    for (const t of texts) {
      const range = document.createRange(); range.selectNodeContents(t)
      for (const b of range.getClientRects()) {
        if (b.width < 1) continue
        if (b.right > W + 1 || b.left < -1) cut = true
        // Clipped by a box that hides what overflows it (one that scrolls is not cut: it can be scrolled to).
        for (let a = el; a && a !== de && !cut; a = a.parentElement) {
          const s = getComputedStyle(a), hx = /hidden|clip/.test(s.overflowX), hy = /hidden|clip/.test(s.overflowY)
          if (!hx && !hy) continue
          const r = a.getBoundingClientRect()
          if ((hx && (b.right > r.right + 1 || b.left < r.left - 1)) || (hy && (b.bottom > r.bottom + 1 || b.top < r.top - 1))) cut = true
        }
      }
    }
    if (cut) cutOffText++
  }
  // Text over a control it is not part of, by more than 3 px each way. Text or a control that is not shown (in a closed
  // <details>, say) is left out, and so is a part placed on purpose: pinned or positioned, it floats over what is below.
  const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getClientRects().length > 0
  const placed = (el, other) => {
    for (let a = el; a && !a.contains(other); a = a.parentElement) if (/fixed|sticky|absolute/.test(getComputedStyle(a).position)) return true
    return false
  }
  // The part of a box that shows: cut to every box around it that clips or scrolls (the page itself is not one).
  const cut = (box, from) => {
    const o = { left: box.left, top: box.top, right: box.right, bottom: box.bottom }
    for (let a = from; a && a !== document.body && a !== de; a = a.parentElement) {
      const s = getComputedStyle(a)
      if (/^(inline|contents)$/.test(s.display)) continue
      const r = a.getBoundingClientRect(), left = r.left + a.clientLeft, top = r.top + a.clientTop
      if (s.overflowX !== 'visible') { o.left = Math.max(o.left, left); o.right = Math.min(o.right, left + a.clientWidth) }
      if (s.overflowY !== 'visible') { o.top = Math.max(o.top, top); o.bottom = Math.min(o.bottom, top + a.clientHeight) }
    }
    return o
  }
  const clear = (el) => /^rgba\\(.*,\\s*0\\)$|\\/\\s*0\\)$/.test(getComputedStyle(el).webkitTextFillColor)
  const controls = [...document.body.querySelectorAll('input, select, textarea, button, a[data-action], [role=button]')].filter(shown)
    .map((c) => ({ c, boxes: [...c.getClientRects()].map((r) => cut(r, c.parentElement)) }))
  let textOver = null
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (controls.length && !textOver && walk.nextNode()) {
    const t = walk.currentNode, el = t.parentElement
    if (!t.textContent.trim() || !shown(el) || clear(el)) continue
    const range = document.createRange(); range.selectNodeContents(t)
    const rects = [...range.getClientRects()].map((b) => cut(b, el))
    for (const { c, boxes } of controls) {
      if (c.contains(t) || !rects.some((b) => boxes.some((r) => Math.min(b.right, r.right) - Math.max(b.left, r.left) > 3 && Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 3))) continue
      if (placed(el, c) || placed(c, el)) continue
      textOver = '"' + t.textContent.trim().slice(0, 40) + '" on ' + (c.tagName === 'INPUT' ? c.type : c.tagName === 'A' ? 'link' : c.tagName.toLowerCase())
      break
    }
  }
  return { pageHeight: de.scrollHeight, overflowX: Math.max(0, de.scrollWidth - W), cutOffText, textOver, hasText: document.body.innerText.trim() !== '',
    font: document.fonts.check('16px "Playpen Sans"', 'a\u010d') }
})()`

const THEMES = resolve(import.meta.dir, '../packages/web/themes')
/** Pico and the Mockup theme, as the app puts them in a frame. */
export const themeCss = () => readFileSync(join(THEMES, 'pico.css'), 'utf8') + '\n' + readFileSync(join(THEMES, 'mockup.css'), 'utf8')

/** A local server of the host page and the fonts; its URL is the tab's address. */
export function hostServer() {
  const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch(req) {
    const p = new URL(req.url).pathname
    const font = p.match(/^\/themes\/(playpen-sans-[47]00(?:-ext)?\.woff2)$/)?.[1]
    if (font) return new Response(Bun.file(join(THEMES, font)), { headers: { 'Content-Type': 'font/woff2', 'Access-Control-Allow-Origin': '*' } })
    return new Response(HOST, { headers: { 'Content-Type': 'text/html' } })
  } })
  return { url: `http://127.0.0.1:${server.port}/`, stop: () => server.stop(true) }
}

export interface Measured extends Measure { pageHeight: number; cutOffText: number; hasText: boolean; font: boolean }

/** Show a mock in the tab at its device's size (scale: the pictures' pixel ratio) and measure it; `inFrame` runs more in its document. */
export async function showMock(tab: Tab, html: string, device: Device, css: string, scale = 1) {
  const { width, height } = DEVICES[device]
  tab.errors.length = 0
  await tab.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false })
  const origin = (await tab.call('Runtime.evaluate', { expression: 'location.origin', returnByValue: true })).result.value
  const srcdoc = framePage(html, css, true, '', origin)
  await tab.call('Runtime.evaluate', { expression: `show(${JSON.stringify(srcdoc)}, ${width}, ${height}, ${JSON.stringify(FRAME_SANDBOX)})`, awaitPromise: true })
  const frameId = (await tab.call('Page.getFrameTree')).frameTree.childFrames[0].frame.id
  const { executionContextId: contextId } = await tab.call('Page.createIsolatedWorld', { frameId, worldName: 'measure' })
  const inFrame = async (expression: string) => (await tab.call('Runtime.evaluate', { expression, contextId, awaitPromise: true, returnByValue: true })).result.value
  const m = await inFrame(MEASURE)
  return { m: { ...m, scriptErrors: [...tab.errors] } as Measured, inFrame }
}

/** What a mock that never finished loading measures: nothing, and `hangs`. */
export const HANGS: Measured = { scriptErrors: [], overflowX: 0, hangs: true, pageHeight: 0, cutOffText: 0, hasText: false, font: false }

/**
 * Measure, and on a failure `restart` Chrome and measure again; a retry that times out too is a mock that hangs at
 * load (HANGS), so it is broken like any other. Another error on the retry escapes.
 */
export async function measureTwice(run: () => Promise<Measured>, restart: () => Promise<void>): Promise<Measured> {
  try { return await run() } catch {
    await restart()
    try { return await run() } catch (e) {
      if (e instanceof Timeout) return HANGS
      throw e
    }
  }
}

/** One Chrome and one tab that check mocks one after another; `close` when done. A Chrome that stops answering is started again once. */
export async function checker() {
  const host = hostServer(), css = themeCss()
  let chrome = await Chrome.start(), tab = await chrome.tab(host.url)
  const measure = (html: string, device: Device): Promise<Measured> => measureTwice(
    async () => (await showMock(tab, html, device, css)).m,
    async () => { chrome.kill(); chrome = await Chrome.start(); tab = await chrome.tab(host.url) })
  return {
    measure,
    /** Why the mock is broken, or null. */
    check: async (html: string, device: Device) => brokenWhy(await measure(html, device)),
    close: () => { chrome.kill(); host.stop() },
  }
}

// ---- bun run starters:check ----

async function main() {
  // Imported here: recordings.ts reads the prompt and the starters, which a cache check does not need.
  const { RECORDINGS_DIR, recordedHtml } = await import('@uxwoz/core')
  const files = readdirSync(RECORDINGS_DIR).filter((f) => f.endsWith('.json')).sort()
  const c = await checker()
  let broken = 0, designs = 0
  try {
    for (const f of files) {
      const rec = JSON.parse(readFileSync(join(RECORDINGS_DIR, f), 'utf8'))
      for (const [screen, { designs: ds }] of Object.entries(rec.screens as Record<string, { designs: any[] }>)) {
        for (const [i, d] of ds.entries()) {
          designs++
          const why = await c.check(recordedHtml(d), rec.device)
          if (why) { broken++; console.log(`${f} ${screen} design ${i}: ${why}`) }
        }
      }
    }
  } finally { c.close() }
  console.log(`${designs} designs in ${files.length} files, ${broken} broken: ${broken ? 'FAIL' : 'PASS'}`)
  process.exit(broken ? 1 : 0)
}

/** `--caches <folder>`: every screen's newest design in the folder's cache files, at its own device. */
async function caches(dir: string) {
  const { ScreenCache } = await import('@uxwoz/core')
  const c = await checker()
  const n = { mocks: 0, broken: 0, script: 0, wide: 0, textOver: 0, cutText: 0 }
  try {
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
      const cache = new ScreenCache(join(dir, f))
      for (const { app } of cache.apps()) {
        const entries = cache.map(app).entries
        for (const e of entries) {
          const v = e.versions.at(-1)
          if (!v) continue
          n.mocks++
          const m = await c.measure(v.html, v.device ?? 'laptop')
          const why = brokenWhy(m)
          if (why) { n.broken++; if (m.scriptErrors.length) n.script++; else if (m.overflowX > WIDE_PX) n.wide++; else if (m.textOver) n.textOver++ }
          if (m.cutOffText) n.cutText++
          if (why || m.cutOffText) console.log(`${f} ${e.name ?? 'home'}: ${why ?? ''}${m.cutOffText ? `${why ? '; ' : ''}${m.cutOffText} texts cut off` : ''}`)
        }
      }
    }
  } finally { c.close() }
  console.log('CHECK ' + JSON.stringify({ dir, ...n }))
  process.exit(0)
}

if (import.meta.main) {
  const i = process.argv.indexOf('--caches')
  if (i >= 0) await caches(resolve(process.argv[i + 1] ?? '.'))
  else await main()
}
