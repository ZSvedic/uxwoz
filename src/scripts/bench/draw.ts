// The design benchmark's step 1 (process/plans/2026-12-08-design-benchmark.md, After the critics):
//   bun --env-file=../.env scripts/bench/draw.ts --dir ../temp/bench/<run> [--settings a,b] [--projects a,b] [--devices a,b] [--probe]
//
// --probe: one tiny live call a setting, with its thinking value: accepted or the provider's refusal (<dir>/probe.json).
// Else: the frozen Homes first (a recording's design 0 replayed through the real server, settled, its filing 0
// replayed: frozen/<project>.<device>.json and the cache in frozen/caches/), then per setting, 6 draws at once:
// 14 Homes on fresh caches and 28 follow-ups (the first two names the recorded design 0 links to, in page order),
// each on a fresh copy of the frozen cache, through createServer as scripts/record-starters.ts does. One record a
// mock in mocks/<setting>/<project>.<device>.<slot>.json; a file that exists is skipped, a failed draw writes one too.
//
// Money: temp/bench/spend.jsonl. A call reserves its worst case right before it is sent (a line with `reserved`),
// and when its cost comes writes a line taking the reservation back with the cost (`reserved: -x, usd`); a call
// whose cost never came keeps it. Spent so far = the sum of `reserved` and `usd` over all lines. Nothing is sent
// past $115, nor once OpenRouter says the key spent $115 over temp/bench/baseline.json (asked every 100 calls).

import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import {
  DEFAULT_MODEL, HOME_NAME, OFFERED_DEVICES, STARTERS, ScreenCache, componentsOf, isDevice, linkedNames, linksIn, loadRecordings, markCurrent,
  pasteComponents, plannedScreens, promptFromLabel, recordedHtml, recordingFor, recordings, screenKey, screenRef, setRecordings, streamModel,
  type Bench, type CacheEntry, type Device, type Fetch, type ModelId, type Recording, type Version,
} from '@uxwoz/core'
import { createServer, type DrawEvent } from '@uxwoz/web/src/server.ts'
import { SETTINGS, configFor, worstUsd, type Setting } from './settings.ts'

export const CAP_USD = 115
export const SPEND_FILE = resolve(import.meta.dir, '../../../temp/bench/spend.jsonl')
export const BASELINE_FILE = resolve(import.meta.dir, '../../../temp/bench/baseline.json')
/** A mock slower than this is marked late: a visitor would have had an error. */
const LATE_MS = 20_000
const AT_ONCE = 6
const RETRY_S = [5, 20, 60]
const DEVICES: Device[] = ['small-phone', 'laptop']

export type Slot = 'home' | 'f1' | 'f2'
export interface Brief { name: string; line: string; label: string; action: string }
export interface MockRecord {
  setting: string; project: string; device: Device; slot: Slot; brief: Brief | null; ok: boolean; error?: string
  reply: string; html: string; chars: number; firstChunkMs: number | null; totalMs: number | null; late: boolean
  costUsd: number | null; servedModel: string | null; at: string
}

export interface RunOptions {
  dir: string
  settings?: Setting[]
  projects?: string[]
  devices?: Device[]
  /** The model calls' fetch and env (tests); else the real ones, with OPENROUTER_API_KEY only. */
  fetch?: Fetch
  env?: Record<string, string | undefined>
  /** The waits between retries (tests). */
  sleep?: (ms: number) => Promise<void>
  spendFile?: string
  baselineFile?: string
  log?: (m: string) => void
}

/** A file written whole or not at all. */
function writeAtomic(file: string, text: string) {
  mkdirSync(resolve(file, '..'), { recursive: true })
  writeFileSync(`${file}.part`, text)
  renameSync(`${file}.part`, file)
}

/** The ledger and the key's usage, shared by every draw of a run. */
function ledger(o: Required<Pick<RunOptions, 'spendFile' | 'baselineFile' | 'log'>> & { run: string; fetch: Fetch; env: RunOptions['env'] }) {
  let calls = 0, checkedAt = -1, stopped: string | null = null
  const spent = () => existsSync(o.spendFile)
    ? readFileSync(o.spendFile, 'utf8').split('\n').filter(Boolean).reduce((n, l) => { const x = JSON.parse(l); return n + (x.reserved ?? 0) + (x.usd ?? 0) }, 0)
    : 0
  const line = (x: object) => { mkdirSync(resolve(o.spendFile, '..'), { recursive: true }); appendFileSync(o.spendFile, JSON.stringify({ at: new Date().toISOString(), run: o.run, ...x }) + '\n') }
  return {
    get stopped() { return stopped },
    spent,
    /** Reserve a call's worst case; throws, and stops the run, past the cap. */
    reserve(what: 'draw' | 'probe', who: string, usd: number) {
      if (stopped) throw new Error(stopped)
      const now = spent()
      if (now + usd > CAP_USD) throw new Error((stopped = `spend cap: $${now.toFixed(2)} reserved and spent, $${CAP_USD} at most`))
      calls++
      line({ what, who, reserved: usd, usd: null })
    },
    /** A call's real cost: its reservation back. A cost that never came keeps the reservation. */
    paid(what: 'draw' | 'probe', who: string, reserved: number, usd: number | null) {
      if (usd != null) line({ what, who, reserved: -reserved, usd })
    },
    /** Every 100 calls (and at the start): the key's usage at OpenRouter against the baseline. */
    async check() {
      if (stopped || (checkedAt >= 0 && calls - checkedAt < 100)) return
      checkedAt = calls
      const key = (o.env ?? process.env).OPENROUTER_API_KEY
      if (!existsSync(o.baselineFile)) return o.log(`no ${o.baselineFile}: the key's usage is not checked`)
      const b = JSON.parse(readFileSync(o.baselineFile, 'utf8')), base = typeof b === 'number' ? b : b.usage
      const res = await o.fetch('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${key}` } })
      if (!res.ok) return o.log(`the key's usage: HTTP ${res.status}, not checked`)
      const usage = (await res.json() as { data?: { usage?: number } }).data?.usage
      if (typeof usage !== 'number' || typeof base !== 'number') return o.log('the key\'s usage or the baseline is not a number: not checked')
      if (usage - base >= CAP_USD) stopped = `the key spent $${(usage - base).toFixed(2)} since the baseline: $${CAP_USD} at most`
      else o.log(`the key spent $${(usage - base).toFixed(2)} since the baseline`)
    },
  }
}
type Ledger = ReturnType<typeof ledger>

/** A stored mock as the app puts it in the frame: its components pasted, links to itself marked current. */
const framed = (cache: ScreenCache, entry: CacheEntry) =>
  markCurrent(pasteComponents(entry.versions.at(-1)?.html ?? '', componentsOf(cache.map(entry.app).entries)), entry.name)

/** The follow-ups' briefs: the first two names design 0 links to, in page order, each with its recorded action and its link's label. */
export function briefsOf(rec: Recording, frozen: ScreenCache): Brief[] {
  const html = recordedHtml(rec.screens[HOME_NAME]!.designs[0]!)
  const planned = plannedScreens(frozen.map(rec.prompt).entries)
  return linkedNames(html).slice(0, 2).map((name) => {
    const label = linksIn(html).find((l) => screenRef(l.action)?.name === name)!.label
    const action = rec.screens[name]?.action ?? `@${name}`
    const line = screenRef(action)?.prompt || planned.find((p) => p.name === name)?.action || promptFromLabel(name, label)
    return { name, line, label, action }
  })
}

interface Drawn { version?: Version; entry?: CacheEntry; error?: string; chunks: number }

/** One design over HTTP from a server's NDJSON stream. */
async function post(url: URL, path: string, body: unknown): Promise<Drawn> {
  const res = await fetch(new URL(path, url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), timeout: false } as RequestInit)
  if (!res.ok) return { error: `${path} HTTP ${res.status}: ${await res.text()}`, chunks: 0 }
  const out: Drawn = { chunks: 0 }
  for (const l of (await res.text()).trim().split('\n')) {
    const ev = JSON.parse(l) as DrawEvent
    if (ev.type === 'chunk') out.chunks++
    else if (ev.type === 'version') out.version = ev.version
    else if (ev.type === 'done') out.entry = ev.entry
    else if (ev.type === 'error') out.error = ev.message
  }
  if (!out.error && !out.version) out.error = `${path} made no design`
  return out
}

const projectOf = (id: string) => { const s = STARTERS.find((s) => s.id === id); if (!s) throw new Error(`no project ${id}; the projects are ${STARTERS.map((s) => s.id).join(', ')}`); return s }

/** Frozen Home: the recording's design 0 and filing 0 replayed by the real server, with no model reachable. */
async function freeze(o: RunOptions, project: string, device: Device, recs: Map<string, Recording>, log: (m: string) => void) {
  const file = join(o.dir, 'frozen', `${project}.${device}.json`), cacheFile = join(o.dir, 'frozen', 'caches', `${project}.${device}.json`)
  if (existsSync(file) && existsSync(cacheFile)) return
  const s = projectOf(project), rec = recordingFor(s.prompt, device, recs)
  if (!rec) throw new Error(`${project} (${device}) has no recording`)
  const lines: string[] = []
  const cache = new ScreenCache()
  const nowhere: Fetch = async (u) => { throw new Error(`the frozen Home called ${u}`) }
  const server = createServer({ port: 0, cache, public: false, fetch: nowhere, env: {}, sleep: async () => {}, fileWaitMs: 60_000, log: (m) => lines.push(m) })
  try {
    setRecordings(recs)
    const d = await post(server.url, '/api/screen', { app: s.prompt, model: DEFAULT_MODEL, device })
    const design0 = rec.screens[HOME_NAME]!.designs[0]!
    if (d.error || d.version?.html !== recordedHtml(design0) || d.version?.costUsd !== 0) throw new Error(`Home was not the recording's design 0: ${d.error ?? 'another design'}`)
    const home = screenKey(s.prompt, null)
    const settled = await fetch(new URL('/api/settle', server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: home }) })
    if (!settled.ok) throw new Error(`settle: HTTP ${settled.status}`)
    await fetch(new URL(`/api/map?wait=1&app=${encodeURIComponent(s.prompt)}`, server.url))
    if (!lines.some((l) => l.startsWith('filed ')) || lines.some((l) => /fail/.test(l))) throw new Error(`filing 0 was not applied: ${lines.join(' | ')}`)
    const entry = cache.get(home)!, r = design0.final, ms = design0.events.map(([t]) => t)
    const record: MockRecord = {
      setting: 'frozen', project, device, slot: 'home', brief: null, ok: true, reply: recordedHtml(design0), html: framed(cache, entry),
      chars: recordedHtml(design0).length, firstChunkMs: ms[0] ?? null, totalMs: ms.at(-1) ?? null, late: (ms.at(-1) ?? 0) > LATE_MS,
      costUsd: r.costUsd, servedModel: r.servedModel, at: new Date().toISOString(),
    }
    writeAtomic(cacheFile, cache.serialize())
    writeAtomic(file, JSON.stringify(record, null, 1) + '\n')
    log(`frozen ${project} (${device}): ${briefsOf(rec, cache).map((b) => b.name).join(', ')}`)
  } finally {
    setRecordings(new Map())
    server.stop(true)
  }
}

interface Job { setting: Setting; project: string; device: Device; slot: Slot; brief: Brief | null; file: string }

/** One mock of a setting, on its own server and cache; its record. Throws only when the run must stop. */
async function drawOne(o: RunOptions, job: Job, money: Ledger, scratch: string, log: (m: string) => void): Promise<MockRecord | null> {
  const { setting: st, project, device, slot, brief } = job
  const s = projectOf(project), who = `${st.id} ${project}.${device}.${slot}`
  let cacheFile: string | null = null
  if (brief) {
    cacheFile = join(scratch, `${project}.${device}.${slot}.json`)
    copyFileSync(join(o.dir, 'frozen', 'caches', `${project}.${device}.json`), cacheFile)
  }
  const cache = new ScreenCache(cacheFile)
  const worst = worstUsd(st)
  const lines: string[] = []
  const bench: Bench = { models: { [st.id]: configFor(st) }, chars: st.chars, deadlineMs: st.deadlineMs, maxTokens: st.maxTokens }
  const env = o.env ?? { OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY }
  const server = createServer({
    port: 0, cache, public: false, bench, fetch: o.fetch, env: { OPENROUTER_API_KEY: env.OPENROUTER_API_KEY }, fileWaitMs: 0, log: (m) => lines.push(m),
    allow: () => money.reserve('draw', who, worst), spent: (usd) => money.paid('draw', who, worst, usd),
  })
  const fail = (error: string): MockRecord => ({
    setting: st.id, project, device, slot, brief, ok: false, error, reply: '', html: '', chars: 0, firstChunkMs: null, totalMs: null, late: false,
    costUsd: null, servedModel: null, at: new Date().toISOString(),
  })
  try {
    const body = { app: s.prompt, model: st.id, device, ...(brief && { action: brief.action, from: screenKey(s.prompt, null), label: brief.label }) }
    let d: Drawn
    for (let i = 0; ; i++) {
      d = await post(server.url, '/api/screen', body)
      // Throttled or the provider down before its first byte: again after 5, 20 and 60 s.
      if (!d.error || d.chunks || !/HTTP (429|5\d\d)\b/.test(d.error) || i >= RETRY_S.length || money.stopped) break
      log(`${who}: ${d.error.slice(0, 80)}; again in ${RETRY_S[i]} s`)
      await (o.sleep ?? Bun.sleep)(RETRY_S[i]! * 1000)
    }
    // A filing or a visit means the frozen cache is not what the follow-up needs: the whole run is wrong.
    const filing = lines.find((l) => /^fil|^visit/.test(l))
    if (filing) throw new Error(`${who}: a filing or visit started (${filing}); the frozen cache is wrong`)
    if (money.stopped && d.error) return null
    if (d.error || !d.version || !d.entry) return fail(d.error ?? 'no design')
    const v = d.version
    if (v.costUsd === 0) throw new Error(`${who}: a recording answered (cost 0)`)
    if (v.costUsd == null) return fail('the cost did not come back')
    return {
      setting: st.id, project, device, slot, brief, ok: true, reply: v.html, html: framed(cache, cache.get(d.entry.key) ?? d.entry), chars: v.html.length,
      firstChunkMs: v.firstChunkMs, totalMs: v.totalMs, late: v.totalMs > LATE_MS, costUsd: v.costUsd, servedModel: v.servedModel, at: new Date().toISOString(),
    }
  } finally {
    server.stop(true)
  }
}

/** A setting's 42 mocks (fewer with fewer projects or devices), 6 at once; it stops after 3 failures in its first 10. */
async function runSetting(o: RunOptions, st: Setting, projects: string[], devices: Device[], recs: Map<string, Recording>, money: Ledger, log: (m: string) => void) {
  const jobs: Job[] = []
  for (const project of projects) for (const device of devices) {
    jobs.push({ setting: st, project, device, slot: 'home', brief: null, file: '' })
    const cacheFile = join(o.dir, 'frozen', 'caches', `${project}.${device}.json`)
    if (!existsSync(cacheFile)) { log(`${st.id}: ${project} (${device}) has no frozen Home: no follow-ups`); continue }
    const rec = recordingFor(projectOf(project).prompt, device, recs)!
    briefsOf(rec, new ScreenCache(cacheFile)).forEach((brief, i) => jobs.push({ setting: st, project, device, slot: i ? 'f2' : 'f1', brief, file: '' }))
  }
  for (const j of jobs) j.file = join(o.dir, 'mocks', st.id, `${j.project}.${j.device}.${j.slot}.json`)
  const todo = jobs.filter((j) => !existsSync(j.file))
  const scratch = mkdtempSync(join(tmpdir(), `uxwoz-bench-${st.id}-`))
  let finished = 0, failedEarly = 0, stopped = false
  const worker = async () => {
    for (let j = todo.shift(); j; j = todo.shift()) {
      if (stopped || money.stopped) return
      await money.check()
      const r = await drawOne(o, j, money, scratch, log)
      if (!r) return
      writeAtomic(j.file, JSON.stringify(r, null, 1) + '\n')
      if (++finished <= 10 && !r.ok && ++failedEarly >= 3 && !stopped) { stopped = true; log(`${st.id} STOPPED: 3 failed draws in its first 10`) }
      log(`${st.id} ${j.project}.${j.device}.${j.slot}: ${r.ok ? `${r.chars} chars, ${((r.totalMs ?? 0) / 1000).toFixed(1)} s, $${r.costUsd?.toFixed(4)}${r.late ? ', late' : ''}` : `FAILED: ${r.error}`}`)
    }
  }
  try {
    await Promise.all(Array.from({ length: AT_ONCE }, worker))
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
  return { setting: st.id, stopped }
}

/** One tiny live call a setting, with its thinking value: accepted, or the provider's refusal. */
async function probe(o: RunOptions, settings: Setting[], money: Ledger, log: (m: string) => void) {
  const out: Record<string, object> = {}
  await Promise.all(settings.map(async (st) => {
    const t0 = performance.now(), maxTokens = 4096, worst = worstUsd(st, maxTokens), who = `probe ${st.id}`
    let served: string | null = null, cost: number | null = null, text = ''
    try {
      for await (const ev of streamModel({
        model: st.id as ModelId, system: 'Reply with OK.', user: 'OK?', maxTokens, signal: AbortSignal.timeout(st.deadlineMs),
        fetch: o.fetch, env: { OPENROUTER_API_KEY: (o.env ?? process.env).OPENROUTER_API_KEY }, bench: { models: { [st.id]: configFor(st) } },
        allow: () => money.reserve('probe', who, worst), spent: (usd) => money.paid('probe', who, worst, usd),
      })) {
        if (ev.type === 'text') text += ev.text
        else { served = ev.servedModel; cost = ev.costUsd }
      }
      out[st.id] = { accepted: true, model: st.model, reasoning: st.reasoning, servedModel: served, costUsd: cost, ms: Math.round(performance.now() - t0), reply: text.slice(0, 40) }
      log(`${st.id}: accepted ${JSON.stringify(st.reasoning)} (${served}, $${cost ?? '?'}, ${Math.round(performance.now() - t0)} ms)`)
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err)
      out[st.id] = { accepted: false, model: st.model, reasoning: st.reasoning, error }
      log(`${st.id}: REFUSED ${JSON.stringify(st.reasoning)}: ${error}`)
    }
  }))
  writeAtomic(join(o.dir, 'probe.json'), JSON.stringify(out, null, 1) + '\n')
  return out
}

/** The whole step: the probe, or the frozen Homes then every setting's draws. */
export async function run(o: RunOptions & { probe?: boolean }) {
  const log = o.log ?? ((m: string) => console.log(m))
  const settings = o.settings ?? SETTINGS, projects = o.projects ?? STARTERS.map((s) => s.id), devices = o.devices ?? DEVICES
  projects.forEach(projectOf)
  const money = ledger({ run: basename(resolve(o.dir)), spendFile: o.spendFile ?? SPEND_FILE, baselineFile: o.baselineFile ?? BASELINE_FILE, log, fetch: o.fetch ?? fetch, env: o.env })
  if (o.probe) return { probe: await probe(o, settings, money, log) }
  // No recording answers a setting's draw; the recordings the process had come back at the end.
  const before = recordings(), recs = loadRecordings(undefined, log)
  setRecordings(new Map())
  try {
    for (const p of projects) for (const d of devices) {
      try { await freeze(o, p, d, recs, log) } catch (err) { log(`frozen ${p} (${d}) FAILED: ${err instanceof Error ? err.message : err}`) }
    }
    const results = await Promise.all(settings.map((st) => runSetting(o, st, projects, devices, recs, money, log)))
    log(`spent so far (reserved and paid, all runs): $${money.spent().toFixed(4)}${money.stopped ? `; STOPPED: ${money.stopped}` : ''}`)
    return { results, stopped: money.stopped }
  } finally {
    setRecordings(before)
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const flag = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] ?? '' : null }
  const list = (name: string) => flag(name)?.split(',').map((x) => x.trim()).filter(Boolean) ?? null
  const dir = flag('--dir')
  if (!dir) throw new Error('--dir <run folder> is required, e.g. --dir ../temp/bench/pilot')
  const ids = list('--settings'), devices = list('--devices')
  const unknown = ids?.filter((id) => !SETTINGS.some((s) => s.id === id)) ?? []
  if (unknown.length) throw new Error(`no setting ${unknown.join(', ')}; the settings are ${SETTINGS.map((s) => s.id).join(', ')}`)
  if (devices?.some((d) => !isDevice(d) || !OFFERED_DEVICES.includes(d))) throw new Error(`devices are ${OFFERED_DEVICES.join(', ')}`)
  if (!process.env.OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY is not set: run with bun --env-file=../.env')
  // The script is the owner of its own servers: no owner's gate.
  delete process.env.UXWOZ_OWNER
  const out = await run({
    dir: resolve(dir), probe: args.includes('--probe'), settings: ids ? SETTINGS.filter((s) => ids.includes(s.id)) : undefined,
    projects: list('--projects') ?? undefined, devices: (devices as Device[] | null) ?? undefined,
  })
  process.exit('stopped' in out && out.stopped ? 1 : 0)
}
