// Step 2 of the design benchmark (process/plans/2026-12-08-design-benchmark.md, "After the critics"): every record in
// <run>/mocks/<setting>/*.json and <run>/frozen/*.json (setting `frozen`) shown the way the app shows a mock (framePage
// with Pico and the Mockup theme, a frame with the app's sandbox flags, at the device's size; ../mock-check.ts), then
// two pictures and the checks by script in <run>/shots/<setting>/<project>.<device>.<slot>.{first.png,page.png,json}.
// `bun scripts/bench/shoot.ts --dir ../temp/bench/<run>`. One headless Chrome, 4 tabs; a .json that exists is skipped.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { DEVICES, isDevice, type Device } from '@uxwoz/core/frame'
import { BAND, Chrome, PAINTS, Timeout, hostServer, showMock, themeCss, type Tab } from '../mock-check.ts'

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

const TABS = 4

// The mock shown and measured by mock-check.ts, then its two pictures.
async function shoot(tab: Tab, rec: any, device: Device, css: string) {
  const { width, height, scale } = sizes(device)
  const { m, inFrame } = await showMock(tab, rec.html, device, css, scale)
  if (!m.font) return null // Comic Neue did not load: a picture in another font would mislead the judge
  const first = (await tab.call('Page.captureScreenshot', { format: 'png' })).data
  const { height: shotH, cut } = pageCut(m.pageHeight, device)
  await tab.call('Emulation.setDeviceMetricsOverride', { width, height: shotH + (cut ? BAND : 0), deviceScaleFactor: 1, mobile: false })
  await tab.call('Runtime.evaluate', { expression: `stretch(${shotH}, ${height}, ${cut})` })
  await inFrame(PAINTS)
  const page = (await tab.call('Page.captureScreenshot', { format: 'png' })).data
  const scriptErrors = [...tab.errors] // errors until the last picture, not only at load
  const why = failure(rec, scriptErrors, m.hasText)
  const shot: Shot = { scriptErrors, overflowX: m.overflowX, cutOffText: m.cutOffText, pageHeight: m.pageHeight, cut, failed: !!why, why }
  return { shot, first, page }
}

async function main() {
  const at = process.argv.indexOf('--dir')
  if (at < 0 || !process.argv[at + 1]) { console.error('usage: bun scripts/bench/shoot.ts --dir <run>'); process.exit(2) }
  const dir = resolve(process.argv[at + 1]!)
  const css = themeCss()
  const server = hostServer(), host = server.url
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
  try { await Promise.all(Array.from({ length: TABS }, worker)) } finally { cleanup(); server.stop() }
  const s = (Date.now() - t0) / 1000
  console.log(`done: ${done} in ${s.toFixed(1)} s${done ? `, ${(s / done).toFixed(2)} s a mock` : ''}`)
  if (noFont.length) {
    console.error(`${noFont.length} without Comic Neue, nothing written; run again: ${noFont.join(', ')}`)
    process.exitCode = 1
  }
}

if (import.meta.main) await main()
