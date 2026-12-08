// Step 2 of the design benchmark (process/plans/2026-12-08-design-benchmark.md, "After the critics"): every record in
// <run>/mocks/<setting>/*.json and <run>/frozen/*.json (setting `frozen`) shown the way the app shows a mock (framePage
// with Pico and the Mockup theme, a frame with the app's sandbox flags, at the device's size), then two pictures and
// the checks by script in <run>/shots/<setting>/<project>.<device>.<slot>.{first.png,page.png,json}.
// `bun scripts/bench/shoot.ts --dir ../temp/bench/<run>`. One headless Chrome, 4 tabs; a .json that exists is skipped.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { DEVICES, FRAME_SANDBOX, framePage, isDevice, type Device } from '@uxwoz/core/frame'

export interface Job { src: string; setting: string; out: string } // out: the shot's path without .json, .first.png, .page.png
export interface Shot { scriptErrors: string[]; overflowX: number; cutOffText: number; pageHeight: number; cut: boolean; failed: boolean; why: string | null }

/** Every record to shoot, in name order: the settings' mocks, then the frozen Homes as setting `frozen`, slot `home`. */
export function listJobs(dir: string): Job[] {
  const json = (d: string) => (existsSync(d) ? readdirSync(d).filter((f) => f.endsWith('.json')).sort() : [])
  const mocks = join(dir, 'mocks')
  const settings = existsSync(mocks) ? readdirSync(mocks, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : []
  return [
    ...settings.flatMap((s) => json(join(mocks, s)).map((f) => ({ src: join(mocks, s, f), setting: s, out: join(dir, 'shots', s, basename(f, '.json')) }))),
    ...json(join(dir, 'frozen')).map((f) => ({ src: join(dir, 'frozen', f), setting: 'frozen', out: join(dir, 'shots', 'frozen', `${basename(f, '.json')}.home`) })),
  ]
}

/** The jobs whose .json is not written yet. */
export const todo = (jobs: Job[]) => jobs.filter((j) => !existsSync(`${j.out}.json`))

/** A device's pictures: a phone's first view at 2x and its page cut at 3 views, a laptop's at 1x and 2 views. */
export function sizes(device: Device) {
  const { width, height } = DEVICES[device]
  const phone = width < 600
  return { width, height, scale: phone ? 2 : 1, views: phone ? 3 : 2 }
}

/** The page picture's height in CSS pixels, and whether the page was cut there. */
export function pageCut(pageHeight: number, device: Device): { height: number; cut: boolean } {
  const { height, views } = sizes(device)
  const max = views * height
  return { height: Math.max(height, Math.min(pageHeight, max)), cut: pageHeight > max }
}

/** Why a mock fails as a visitor would see it, or null: a refused reply, a script error, no text. */
export function failure(rec: { ok?: boolean; error?: string }, scriptErrors: string[], hasText: boolean): string | null {
  if (rec.ok === false) return `refused: ${rec.error ?? 'no reason given'}`
  if (scriptErrors.length) return `script error: ${scriptErrors[0]!.split('\n')[0]!.slice(0, 200)}`
  if (!hasText) return 'shows no text'
  return null
}

// ---- Chrome over the DevTools protocol ----

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const CALL_MS = 15_000
const TABS = 4
const BAND = 32 // the strip under a cut page that says *continues*
class Timeout extends Error {}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

class Chrome {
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
    const profile = mkdtempSync(join(tmpdir(), 'uxwoz-bench-'))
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
type Tab = Awaited<ReturnType<Chrome['tab']>>

// The host page: the frame at the top left, as the app's card holds it; for the page picture a line where the first view
// ends and the word *continues* under a cut page. Fonts are served from /themes/ as the app serves them.
const HOST = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#fff}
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
const PAINTS = `Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), new Promise((r) => setTimeout(r, 200))])`

// Run in the frame's document (an isolated world: its DOM, not its script): wait for Comic Neue and two paints, then measure.
const MEASURE = `(async () => {
  const PAINTS = () => ${PAINTS}
  await Promise.all([document.fonts.load('400 16px "Comic Neue"'), document.fonts.load('700 16px "Comic Neue"')]).catch(() => {})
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
  return { pageHeight: de.scrollHeight, overflowX: Math.max(0, de.scrollWidth - W), cutOffText, hasText: document.body.innerText.trim() !== '',
    font: document.fonts.check('16px "Comic Neue"') }
})()`

async function shoot(tab: Tab, rec: any, device: Device, css: string) {
  const { width, height, scale } = sizes(device)
  tab.errors.length = 0
  await tab.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false })
  const srcdoc = framePage(rec.html, css, true)
  await tab.call('Runtime.evaluate', { expression: `show(${JSON.stringify(srcdoc)}, ${width}, ${height}, ${JSON.stringify(FRAME_SANDBOX)})`, awaitPromise: true })
  const frameId = (await tab.call('Page.getFrameTree')).frameTree.childFrames[0].frame.id
  const { executionContextId: contextId } = await tab.call('Page.createIsolatedWorld', { frameId, worldName: 'bench' })
  const inFrame = async (expression: string) => (await tab.call('Runtime.evaluate', { expression, contextId, awaitPromise: true, returnByValue: true })).result.value
  const m = await inFrame(MEASURE)
  if (!m.font) return null // Comic Neue did not load: a picture in another font would mislead the judge
  const first = (await tab.call('Page.captureScreenshot', { format: 'png' })).data
  const { height: shotH, cut } = pageCut(m.pageHeight, device)
  await tab.call('Emulation.setDeviceMetricsOverride', { width, height: shotH + (cut ? BAND : 0), deviceScaleFactor: 1, mobile: false })
  await tab.call('Runtime.evaluate', { expression: `stretch(${shotH}, ${height}, ${cut})` })
  await inFrame(PAINTS)
  const page = (await tab.call('Page.captureScreenshot', { format: 'png' })).data
  const scriptErrors = [...tab.errors]
  const why = failure(rec, scriptErrors, m.hasText)
  const shot: Shot = { scriptErrors, overflowX: m.overflowX, cutOffText: m.cutOffText, pageHeight: m.pageHeight, cut, failed: !!why, why }
  return { shot, first, page }
}

async function main() {
  const at = process.argv.indexOf('--dir')
  if (at < 0 || !process.argv[at + 1]) { console.error('usage: bun scripts/bench/shoot.ts --dir <run>'); process.exit(2) }
  const dir = resolve(process.argv[at + 1]!)
  const themes = resolve(import.meta.dir, '../../packages/web/themes')
  const css = readFileSync(join(themes, 'pico.css'), 'utf8') + '\n' + readFileSync(join(themes, 'mockup.css'), 'utf8')
  const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch(req) {
    const p = new URL(req.url).pathname
    const font = p.match(/^\/themes\/(comic-neue-[47]00\.woff2)$/)?.[1]
    if (font) return new Response(Bun.file(join(themes, font)), { headers: { 'Content-Type': 'font/woff2', 'Access-Control-Allow-Origin': '*' } })
    return new Response(HOST, { headers: { 'Content-Type': 'text/html' } })
  } })
  const host = `http://127.0.0.1:${server.port}/`
  const queue = todo(listJobs(dir))
  const total = queue.length
  console.log(`${total} to shoot in ${dir}`)
  let chrome: Promise<Chrome> = Chrome.start(), gen = 0
  const cleanup = () => { chrome.then((c) => c.kill()).catch(() => {}) }
  process.on('SIGINT', () => { cleanup(); process.exit(130) })
  const timeouts = new Map<Job, number>()
  const t0 = Date.now()
  let done = 0
  const noFont: string[] = []
  const worker = async () => {
    let tab: Tab | null = null, tabGen = -1
    for (let job = queue.shift(); job; job = queue.shift()) {
      const rec = JSON.parse(readFileSync(job.src, 'utf8'))
      const device = rec.device
      const write = (shot: Shot) => { mkdirSync(resolve(job!.out, '..'), { recursive: true }); writeFileSync(`${job!.out}.json`, JSON.stringify(shot, null, 2) + '\n') }
      const name = `${job.setting}/${basename(job.out)}`
      if (rec.ok === false || !isDevice(device)) {
        write({ scriptErrors: [], overflowX: 0, cutOffText: 0, pageHeight: 0, cut: false, failed: true, why: isDevice(device) ? failure(rec, [], true) : `unknown device ${device}` })
        console.log(`${++done}/${total} ${name}: failed, no pictures`)
        continue
      }
      const myGen = gen
      try {
        if (!tab || tabGen !== gen) { tab = await (await chrome).tab(host); tabGen = gen }
        const shotOnce = await shoot(tab, rec, device, css) ?? await shoot(tab, rec, device, css)
        if (!shotOnce) {
          // Still no Comic Neue: nothing is written, so a rerun shoots it again; the run ends non-zero.
          noFont.push(name)
          console.log(`${++done}/${total} ${name}: Comic Neue did not load twice, nothing written`)
          continue
        }
        const { shot, first, page } = shotOnce
        mkdirSync(resolve(job.out, '..'), { recursive: true })
        writeFileSync(`${job.out}.first.png`, Buffer.from(first, 'base64'))
        writeFileSync(`${job.out}.page.png`, Buffer.from(page, 'base64'))
        write(shot)
        console.log(`${++done}/${total} ${name}: ${shot.failed ? `FAILED (${shot.why})` : 'ok'} height ${shot.pageHeight}${shot.overflowX ? ` overflowX ${shot.overflowX}` : ''}${shot.cutOffText ? ` cut-off text ${shot.cutOffText}` : ''}`)
      } catch (e) {
        tab = null
        const own = e instanceof Timeout
        if (own) timeouts.set(job, (timeouts.get(job) ?? 0) + 1)
        if (myGen === gen) { // the first to fail restarts Chrome; the others only start over on the new one
          gen++
          const old = chrome
          chrome = old.then((c) => c.kill(), () => {}).then(() => Chrome.start())
          console.warn(`  ${name}: ${(e as Error).message}; Chrome restarted`)
        }
        if ((timeouts.get(job) ?? 0) >= 2) {
          write({ scriptErrors: [], overflowX: 0, cutOffText: 0, pageHeight: 0, cut: false, failed: true, why: 'the page hung: no answer twice' })
          console.log(`${++done}/${total} ${name}: hung, no pictures`)
        } else queue.push(job)
      }
    }
  }
  try { await Promise.all(Array.from({ length: TABS }, worker)) } finally { cleanup(); server.stop(true) }
  const s = (Date.now() - t0) / 1000
  console.log(`done: ${done} in ${s.toFixed(1)} s${done ? `, ${(s / done).toFixed(2)} s a mock` : ''}`)
  if (noFont.length) {
    console.error(`${noFont.length} without Comic Neue, nothing written; run again: ${noFont.join(', ')}`)
    process.exitCode = 1
  }
}

if (import.meta.main) await main()
