// `bun --env-file=../.env scripts/time-model.ts [model id]` (live calls, about 15 cents): one screen model timed alone,
// one call at a time, through the real server: 3 made-up projects on a small phone and a laptop, Home and up to three
// follow-ups each, 24 mocks. Prints each mock's first stroke and total time, then the median, the slowest tenth and how
// many passed the 20 s limit. No model id: the default. Run it before a release that changes the default model.
// A benchmark setting's id (scripts/bench/settings.ts: haiku, sol62, sonnet, terra, ...) times that setting through
// OpenRouter with the setting's own deadline, so a mock slower than 20 s is timed, and counted as past the limit.
// A folder as the second argument keeps the six caches there, for `bun scripts/mock-check.ts --caches <folder>`.
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DEFAULT_MODEL, ScreenCache, linksIn, screenRef, setRecordings, type Device } from '@uxwoz/core'
import { createServer } from '@uxwoz/web/src/server.ts'
import { configFor, settingOf } from './bench/settings.ts'

delete process.env.UXWOZ_OWNER
setRecordings(new Map())
const model = process.argv[2] ?? DEFAULT_MODEL
const setting = settingOf(model)
const bench = setting && { models: { [setting.id]: configFor(setting) }, deadlineMs: setting.deadlineMs, maxTokens: setting.maxTokens }
const LIMIT_MS = 20_000
const APPS = [
  "A bike repair shop app: book a repair, follow its status, see the bill, the shop's opening hours",
  "A web app for a school library: the catalogue, a book's page with its copies, a pupil's loans, overdue reminders, a new loan",
  "A habit tracker for runners: this week's plan, a run's details with a pace chart, personal records, a training calendar",
]
const SIZES: Device[] = ['small-phone', 'laptop']
const dir = process.argv[3] ? resolve(process.argv[3]) : mkdtempSync(join(tmpdir(), 'uxwoz-time-'))
mkdirSync(dir, { recursive: true })
interface Row { app: number; size: string; name: string; first: number | null; total: number; ok: boolean; err?: string; usd?: number }
const rows: Row[] = []
// What the filings cost, read from the caches' files. Only Home is settled here (by the clicks from it), so only Home
// is filed and the fixer never visits: in the app every mock a person leaves is filed, and the fixer visits every 5th.
let behind = 0
const behindOf = (v: unknown, key = ''): number => !v || typeof v !== 'object' ? 0
  : ((key === 'filed' || key === 'visits') && typeof (v as { costUsd?: unknown }).costUsd === 'number' ? (v as { costUsd: number }).costUsd : 0)
    + Object.entries(v).reduce((n, [k, x]) => n + behindOf(x, Array.isArray(v) ? key : k), 0)
const usdOf = (rs: Row[]) => (rs.reduce((n, r) => n + (r.usd ?? 0), 0) / Math.max(1, rs.length)).toFixed(4)

for (const [i, app] of APPS.entries()) for (const size of SIZES) {
  const cache = new ScreenCache(join(dir, `${i}-${size}.json`))
  const server = createServer({ port: 0, cache, fileWaitMs: 60_000, log: () => {}, ...(bench && { bench }) })
  const draw = async (name: string, body: object) => {
    const t = Date.now()
    const res = await fetch(new URL('/api/screen', server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app, model, device: size, ...body }) })
    const evs = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
    const entry = evs.find((e) => e.type === 'done')?.entry
    const v = entry?.versions?.at(-1)
    const err = evs.find((e) => e.type === 'error')?.message
    rows.push({ app: i, size, name, first: v?.firstChunkMs ?? null, total: v?.totalMs ?? Date.now() - t, ok: !!v && !err, err, usd: v?.costUsd })
    console.log(new Date().toTimeString().slice(0, 8), i, size, name, v ? `first ${v.firstChunkMs} ms, total ${v.totalMs} ms, ${v.html.length} chars` : `FAILED after ${Date.now() - t} ms: ${err}`)
    return entry
  }
  try {
    const home = await draw('home', {})
    if (home) {
      const links = linksIn(home.versions.at(-1).html).filter((l) => screenRef(l.action)?.prompt && screenRef(l.action)!.name !== 'home')
      const seen = new Set<string>()
      for (const l of links) {
        const n = screenRef(l.action)!.name
        if (seen.has(n) || seen.size >= 3) continue
        seen.add(n)
        await draw(n, { action: l.action, from: home.key, label: l.label })
        await fetch(new URL(`/api/map?wait=1&app=${encodeURIComponent(app)}`, server.url))
      }
    }
  } finally { server.stop(true) }
  const file = join(dir, `${i}-${size}.json`)
  if (existsSync(file)) behind += behindOf(JSON.parse(readFileSync(file, 'utf8')))
}

const q = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0
const s = (ms: number) => (ms / 1000).toFixed(1)
const sum = (rs: Row[]) => {
  const x = rs.filter((r) => r.ok).map((r) => r.total).sort((a, b) => a - b)
  return `${rs.length} mocks, ${rs.length - x.length} failed, median ${s(q(x, 0.5))} s, max ${s(x.at(-1) ?? 0)} s`
}
const ok = rows.filter((r) => r.ok)
const t = ok.map((r) => r.total).sort((a, b) => a - b)
const f = ok.map((r) => r.first ?? 0).sort((a, b) => a - b)
console.log(`\n${model}: ${rows.length} mocks, ${rows.length - ok.length} failed or past the limit; median ${s(q(t, 0.5))} s, slowest tenth from ${s(q(t, 0.9))} s, max ${s(t.at(-1) ?? 0)} s; first stroke median ${s(q(f, 0.5))} s; $${(ok.reduce((n, r) => n + (r.usd ?? 0), 0) / Math.max(1, ok.length)).toFixed(4)} a mock`)
// One line a run for whoever collects runs: a mock past 20 s counts as past the limit whether it finished or not.
const past = rows.filter((r) => !r.ok || r.total > LIMIT_MS).length
console.log('RUN ' + JSON.stringify({ model, at: new Date().toISOString(), mocks: rows.length, failed: rows.length - ok.length, past20: past, medianS: +s(q(t, 0.5)), p90S: +s(q(t, 0.9)), firstS: +s(q(f, 0.5)), usd: +ok.reduce((n, r) => n + (r.usd ?? 0), 0).toFixed(4) }))
console.log(` a Home's filing: $${(behind / Math.max(1, ok.filter((r) => r.name === 'home').length)).toFixed(4)}`)
for (const size of SIZES) console.log(` ${size}: ${sum(rows.filter((r) => r.size === size))}, $${usdOf(ok.filter((r) => r.size === size))} a mock`)
console.log(` Home: ${sum(rows.filter((r) => r.name === 'home'))}`)
console.log(` follow-ups: ${sum(rows.filter((r) => r.name !== 'home'))}`)
process.exit(0)
