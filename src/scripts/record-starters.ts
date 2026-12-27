// `bun run starters:record [id…] [--device <id>] [--out <folder>]` (live calls): drives the real server on temporary
// caches and writes <id>.<device>.json into recordings/, or into the folder named (spec/public.md, Recordings). No ids:
// every starter; no --device: every size offered. One file is drawn one design after another, a few minutes; to make
// many, run one process a file (`plants --device laptop`), all at once: each has its own server, caches and Chrome.
//
// Two clicks deep. Home's first design, then (on a copy of the cache as it is now) Another on it: the first with design
// 0 showing, the copy with design 1. Then each @name a Home design links to, clicked from that design: its first design,
// the names that one links to, Another on it, the names that one links to; so each mock is clicked from a design that
// links to it, while that design shows. Each name is recorded once, two designs.
//
// Each design is checked in headless Chrome right after it is drawn (scripts/mock-check.ts): a broken one is taken out
// of the server's cache and drawn again, three tries; a call that fails is made again, three tries. Then the file fails
// with the mock's name, nothing is written, and the exit code is 1. Each file's last line says what it cost.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  DEFAULT_MODEL, OFFERED_DEVICES, RECORDINGS_DIR, STARTERS, ScreenCache, isDevice, linkedNames, linksIn, promptHash, recordedHtml,
  recordingFile, recordingProblems, screenKey, setRecordings, screenRef, type Device, type Recorded, type Recording, type Starter, type Version,
} from '@uxwoz/core'
import { createServer, type DrawEvent as ScreenEvent } from '@uxwoz/web/src/server.ts'
import { TRIES, checker, drawWhole, dropNewest, sleep } from './mock-check.ts'

// The script is the owner: no gate on its own temporary server. Every call is live: no old recording answers.
delete process.env.UXWOZ_OWNER
setRecordings(new Map())

const ids = process.argv.slice(2)
/** Take `--name value` out of the arguments; what is left are ids. */
const flag = (name: string) => {
  const at = ids.indexOf(name)
  if (at < 0) return null
  const [, value] = ids.splice(at, 2)
  if (!value) throw new Error(`${name} needs a value`)
  return value
}
const device = flag('--device'), out = resolve(flag('--out') ?? RECORDINGS_DIR)
if (device && !isDevice(device)) throw new Error(`no device ${device}; the sizes are ${OFFERED_DEVICES.join(', ')}`)
const devices: Device[] = device ? [device as Device] : OFFERED_DEVICES
const unknown = ids.filter((id) => !STARTERS.some((s) => s.id === id))
if (unknown.length) throw new Error(`no starter ${unknown.join(', ')}; the starters are ${STARTERS.map((s) => s.id).join(', ')}`)
const chosen = ids.length ? STARTERS.filter((s) => ids.includes(s.id)) : STARTERS

interface Call { r: Recorded; model: string; user: string }

/** What the file being made has cost so far, its designs thrown away too. */
let spent = 0

/** A server on its own cache file; every live call it makes lands in `calls`. */
function serve(file: string, size: Device) {
  const calls: Call[] = []
  const cache = new ScreenCache(file)
  const server = createServer({ port: 0, cache, log: (m) => console.log(`  server: ${m}`), record: (r, c) => { calls.push({ r, ...c }); spent += r.final.costUsd ?? 0 } })
  const post = (path: string, body: unknown) => fetch(new URL(path, server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  /** One design over HTTP: the live call that made it. */
  const drawOnce = async (path: string, body: unknown): Promise<Recorded> => {
    const res = await post(path, body)
    if (!res.ok) throw new Error(`${path} HTTP ${res.status}: ${await res.text()}`)
    const evs: ScreenEvent[] = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
    const bad = evs.find((e) => e.type === 'error')
    if (bad) throw new Error(`${path}: ${'message' in bad ? bad.message : ''}`)
    const v = evs.find((e): e is Extract<ScreenEvent, { type: 'version' }> => e.type === 'version')?.version
    if (!v) throw new Error(`${path} made no design`)
    return callFor(v)
  }
  /** The same, called again when the call fails (the model is busy, past 20 s): a failed call stores nothing. */
  const drawSure = async (name: string, path: string, body: unknown): Promise<Recorded> => {
    for (let i = 1; ; i++) {
      try { return await drawOnce(path, body) } catch (err) {
        console.log(`  ${name}: ${err instanceof Error ? err.message : err}, call ${i} of ${TRIES}`)
        if (i === TRIES) throw new Error(`${name}: ${err instanceof Error ? err.message : err}`)
        await sleep(i * 5000)
      }
    }
  }
  /** A whole design of the screen at `key` (`name` in the log): drawn again while broken, three tries. */
  const design = (name: string, key: string, path: string, body: unknown) =>
    drawWhole(name, () => drawSure(name, path, body), async (r) => (await chrome).check(recordedHtml(r), size), () => dropNewest(cache, key))
  const callFor = (v: Version): Recorded => {
    const c = calls.find((c) => recordedHtml(c.r) === v.html)
    if (!c) throw new Error('no recorded call made a design the server returned')
    return c.r
  }
  return { cache, server, design }
}

async function recordStarter(s: Starter, size: Device, dir: string): Promise<Recording> {
  const body = { app: s.prompt, model: DEFAULT_MODEL, device: size }
  const home = screenKey(s.prompt, null)
  const a = serve(join(dir, 'a.json'), size)
  let b: ReturnType<typeof serve> | null = null
  try {
    console.log(`${s.id} (${size}): Home`)
    const first = await a.design(`${s.id} (${size}) Home`, home, '/api/screen', body)
    // Another, on a copy of the cache as it is after Home's first design.
    const bFile = join(dir, 'b.json')
    writeFileSync(bFile, a.cache.serialize())
    b = serve(bFile, size)
    console.log(`${s.id} (${size}): Another on Home`)
    const second = await b.design(`${s.id} (${size}) Home, Another`, home, '/api/revise', { key: home, model: DEFAULT_MODEL })
    const screens: Recording['screens'] = { home: { action: null, designs: [first, second] } }

    const sides = [{ desk: a, html: recordedHtml(first) }, { desk: b, html: recordedHtml(second) }]
    /** What Home links to is clicked from Home, never from a later mock. */
    const near = new Set(sides.flatMap((x) => linkedNames(x.html)))
    /** Screen `name`, clicked from the design `from` shows; `showing` runs while each of its two designs shows. */
    const record = async (desk: typeof a, from: { key: string; html: string }, name: string, showing?: (now: { key: string; html: string }) => Promise<void>) => {
      console.log(`${s.id} (${size}): @${name}`)
      const link = linksIn(from.html).find((l) => screenRef(l.action)?.name === name)!
      const key = screenKey(s.prompt, `@${name}`), designs: Recorded[] = []
      const rec = screens[name] = { action: link.action, designs }
      designs.push(await desk.design(`${s.id} (${size}) @${name}`, key, '/api/screen', { ...body, action: link.action, from: from.key, label: link.label }))
      // A link by name alone was drawn from the planned screen's words: kept as the server stored them.
      rec.action = `@${name}: ${desk.cache.get(key)!.action}`
      await showing?.({ key, html: recordedHtml(designs[0]!) })
      designs.push(await desk.design(`${s.id} (${size}) @${name}, Another`, key, '/api/revise', { key, model: DEFAULT_MODEL }))
      await showing?.({ key, html: recordedHtml(designs[1]!) })
    }
    for (const { desk, html } of sides) for (const name of linkedNames(html)) {
      if (screens[name]) continue
      await record(desk, { key: home, html }, name, async (now) => {
        for (const next of linkedNames(now.html)) if (!near.has(next) && !screens[next]) await record(desk, now, next)
      })
    }
    return { starter: s.id, device: size, prompt: s.prompt, promptHash: promptHash(), recordedAt: new Date().toISOString(), screens }
  } finally {
    a.server.stop(true)
    b?.server.stop(true)
  }
}

mkdirSync(out, { recursive: true })
// One headless Chrome for the whole run, started while the first design is drawn.
const chrome = checker()
chrome.catch(() => {}) // no Chrome: each example fails at its first check, with the reason
let failed = 0
for (const s of chosen) for (const size of devices) {
  spent = 0
  const dir = mkdtempSync(join(tmpdir(), `uxwoz-starter-${s.id}-`))
  try {
    const rec = await recordStarter(s, size, dir)
    const problems = recordingProblems(rec, s)
    if (problems.length) throw new Error(`incomplete: ${problems.join('; ')}`)
    const file = join(out, recordingFile(s.id, size))
    writeFileSync(file, JSON.stringify(rec) + '\n')
    const designs = Object.values(rec.screens).reduce((n, x) => n + x.designs.length, 0)
    const cost = Object.values(rec.screens).flatMap((x) => x.designs).reduce((n, r) => n + (r.final.costUsd ?? 0), 0)
    console.log(`${s.id} (${size}): ${Object.keys(rec.screens).length} screens, ${designs} designs, $${cost.toFixed(4)} recorded, $${spent.toFixed(4)} spent → ${file}`)
  } catch (err) {
    failed++
    console.error(`${s.id} (${size}) failed, nothing written, $${spent.toFixed(4)} spent: ${err instanceof Error ? err.message : err}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
await chrome.then((c) => c.close(), () => {})
process.exit(failed ? 1 : 0)
