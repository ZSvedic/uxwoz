// `bun run starters:record [id…] [--device <id>] [--out <folder>] [--homes <folder>] [--only <names>]` (live calls): drives the real server on temporary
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
//
// `--homes <folder>`: Home's first design is not drawn but taken from <folder>/<id>.<device>.json, one recorded call (a
// `Recorded`), as a person approved it; everything else is drawn from it. It is not checked here: `starters:check` does.
//
// `--only <name[:from],…>`, with one id and one --device: draws only these mocks of a file that is there and keeps every
// other mock as it is. The kept ones are replayed into the server's cache, then each name is clicked in turn from `from`
// (else from the first mock that links to it) and drawn twice. A name may be new to the file: `cancel,cancelled:cancel`
// lets @cancel link to a new @cancelled and records it, in that order. A design is also drawn again when it says that the
// person's result is not known (`saysUnknown`) or its links do not fit the file (`redrawProblem`); nothing is written when
// a new link leads to no recording or a mock can no longer be reached (`redrawnProblems`).

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  DEFAULT_MODEL, OFFERED_DEVICES, RECORDINGS_DIR, STARTERS, ScreenCache, isDevice, linkedNames, linksIn, normalizePrompt, promptHash, recordedHtml,
  loadRecordings, recordingFile, recordingFor, recordingProblems, redrawProblem, redrawnProblems, screenKey, setRecordings, screenRef, type Device, type Recorded, type Recording, type Starter, type Version,
} from '@uxwoz/core'
import { createServer, type DrawEvent as ScreenEvent } from '@uxwoz/web/src/server.ts'
import { TRIES, checker, drawWhole, dropNewest, saysUnknown, sleep } from './mock-check.ts'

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
const homes = flag('--homes')
const only = flag('--only')?.split(',').map((x) => { const [name, from] = x.split(':'); return { name: name!, from } })
if (only && homes) throw new Error('--homes is for a whole file, --only for some mocks of one')
if (only?.some((o) => o.name === 'home')) throw new Error('--only cannot draw Home: every mock of the file is drawn from it')
if (device && !isDevice(device)) throw new Error(`no device ${device}; the sizes are ${OFFERED_DEVICES.join(', ')}`)
const devices: Device[] = device ? [device as Device] : OFFERED_DEVICES
const unknown = ids.filter((id) => !STARTERS.some((s) => s.id === id))
if (unknown.length) throw new Error(`no starter ${unknown.join(', ')}; the starters are ${STARTERS.map((s) => s.id).join(', ')}`)
if (only && (ids.length !== 1 || !device)) throw new Error('--only needs one starter and a --device')
const chosen = ids.length ? STARTERS.filter((s) => ids.includes(s.id)) : STARTERS

interface Call { r: Recorded; model: string; user: string }

/** What the file being made has cost so far, its designs thrown away too. */
let spent = 0

/** A server on its own cache file; every live call it makes lands in `calls`. */
function serve(file: string, size: Device) {
  const calls: Call[] = []
  const cache = new ScreenCache(file)
  const server = createServer({ port: 0, cache, sleep: async () => {}, log: (m) => console.log(`  server: ${m}`), record: (r, c) => { calls.push({ r, ...c }); spent += r.final.costUsd ?? 0 } })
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
  /** A whole design of the screen at `key` (`name` in the log): drawn again while broken or while `also` finds a fault, three tries. */
  const design = (name: string, key: string, path: string, body: unknown, also: (html: string) => string | null = () => null) =>
    drawWhole(name, () => drawSure(name, path, body), async (r) => also(recordedHtml(r)) ?? await (await chrome).check(recordedHtml(r), size), () => dropNewest(cache, key))
  /** A recorded design put in the cache as a visitor's click puts it: no call. */
  const replay = async (path: string, body: unknown) => {
    const said = await (await post(path, body)).text()
    if (!said.includes('"type":"done"')) throw new Error(`${path} replayed nothing: ${said.slice(0, 200)}`)
  }
  const callFor = (v: Version): Recorded => {
    const c = calls.find((c) => recordedHtml(c.r) === v.html)
    if (!c) throw new Error('no recorded call made a design the server returned')
    return c.r
  }
  return { cache, server, design, replay }
}

async function recordStarter(s: Starter, size: Device, dir: string): Promise<Recording> {
  const body = { app: s.prompt, model: DEFAULT_MODEL, device: size }
  const home = screenKey(s.prompt, null)
  const a = serve(join(dir, 'a.json'), size)
  let b: ReturnType<typeof serve> | null = null
  try {
    let first: Recorded
    if (homes) {
      first = JSON.parse(readFileSync(join(homes, recordingFile(s.id, size)), 'utf8'))
      console.log(`${s.id} (${size}): Home as approved`)
      const approved: Recording = { starter: s.id, device: size, prompt: s.prompt, promptHash: promptHash(), recordedAt: new Date().toISOString(), screens: { home: { action: null, designs: [first] } } }
      setRecordings(new Map([[`${normalizePrompt(s.prompt)}\n${size}`, approved]]))
      await a.replay('/api/screen', body)
      if (a.cache.get(home)?.versions.at(-1)?.html !== recordedHtml(first)) throw new Error('the approved Home was not replayed')
    } else {
      console.log(`${s.id} (${size}): Home`)
      first = await a.design(`${s.id} (${size}) Home`, home, '/api/screen', body)
    }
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

/** The file in `out` with only the mocks `names` drawn again (or drawn for the first time), all others as they are. */
async function redrawSome(s: Starter, size: Device, dir: string, names: { name: string; from?: string }[]): Promise<Recording> {
  const all = loadRecordings(out), old = recordingFor(s.prompt, size, all)
  if (!old) throw new Error(`no ${recordingFile(s.id, size)} in ${out}`)
  const slot = [...all].find(([, r]) => r === old)![0]
  const kept = Object.fromEntries(Object.entries(old.screens).filter(([n]) => !names.some((x) => x.name === n)))
  // A file's key order is kept: a mock drawn again stays in its place, a new one goes last.
  const rec: Recording = { ...old, screens: { ...old.screens } }
  setRecordings(new Map([[slot, { ...old, screens: kept }]]))
  const desk = serve(join(dir, 'a.json'), size), home = screenKey(s.prompt, null)
  const body = { app: s.prompt, model: DEFAULT_MODEL, device: size }
  try {
    for (const [name, x] of Object.entries(kept)) await desk.replay('/api/screen', name === 'home' ? body : { ...body, action: x.action, from: home, label: name })
    for (const [i, { name, from: asked }] of names.entries()) {
      const leads = (n: string) => rec.screens[n]?.designs.findIndex((d) => linkedNames(recordedHtml(d)).includes(name)) ?? -1
      const parent = asked ?? Object.keys(rec.screens).find((n) => leads(n) >= 0)
      // A new mock's name is the model's to choose, so several may be named: one that nothing links to is left out.
      if (!old.screens[name] && (!parent || leads(parent) < 0)) { console.log(`  nothing links to @${name}: left out`); continue }
      if (!parent || leads(parent) < 0) throw new Error(`${parent ? `@${parent}` : 'no mock'} links to @${name}`)
      // The design clicked in is the one the server draws from: it must show.
      const from = screenKey(s.prompt, parent === 'home' ? null : `@${parent}`), html = recordedHtml(rec.screens[parent]!.designs[leads(parent)]!)
      const entry = desk.cache.get(from)!
      if (entry.versions.at(-1)!.html !== html) {
        const other = entry.versions.find((v) => v.html === html)
        if (other) desk.cache.undo(from, other.createdAt)
        else await desk.replay('/api/revise', { key: from, model: DEFAULT_MODEL })
      }
      const link = linksIn(html).find((l) => screenRef(l.action)?.name === name)!, key = screenKey(s.prompt, `@${name}`)
      const label = `${s.id} (${size}) @${name}`, fault = (h: string) => saysUnknown(h) ?? redrawProblem(old, rec, name, h, names.slice(i + 1).map((x) => x.name))
      console.log(`${label}, clicked from ${parent}`)
      const first = await desk.design(label, key, '/api/screen', { ...body, action: link.action, from, label: link.label }, fault)
      const second = await desk.design(`${label}, Another`, key, '/api/revise', { key, model: DEFAULT_MODEL }, fault)
      rec.screens[name] = { action: `@${name}: ${desk.cache.get(key)!.action}`, designs: [first, second] }
    }
    const wrong = redrawnProblems(old, rec)
    if (wrong.length) throw new Error(wrong.join('; '))
    return rec
  } finally {
    desk.server.stop(true)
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
    const rec = only ? await redrawSome(s, size, dir, only) : await recordStarter(s, size, dir)
    const problems = recordingProblems(rec, s)
    if (problems.length) throw new Error(`incomplete: ${problems.join('; ')}`)
    const file = join(out, recordingFile(s.id, size))
    writeFileSync(file, JSON.stringify(rec) + '\n')
    const designs = Object.values(rec.screens).reduce((n, x) => n + x.designs.length, 0)
    const cost = Object.values(rec.screens).flatMap((x) => x.designs).reduce((n, r) => n + (r.final.costUsd ?? 0), 0)
    console.log(`${s.id} (${size}): ${Object.keys(rec.screens).length} screens, ${designs} designs, ${only ? 'only the named mocks drawn' : `$${cost.toFixed(4)} recorded`}, $${spent.toFixed(4)} spent → ${file}`)
  } catch (err) {
    failed++
    console.error(`${s.id} (${size}) failed, nothing written, $${spent.toFixed(4)} spent: ${err instanceof Error ? err.message : err}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
await chrome.then((c) => c.close(), () => {})
process.exit(failed ? 1 : 0)
