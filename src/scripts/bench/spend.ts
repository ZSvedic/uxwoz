// The design benchmark's money (process/plans/2026-12-08-design-benchmark.md, After the critics: Money).
// A ledger, temp/bench/spend.jsonl: a call reserves its worst case before it is sent and writes its real cost
// after; a call whose cost never came keeps its reservation. Two stops: reserved plus spent reaches the cap
// ($115), or the key's usage at OpenRouter (asked every 100 calls) is the cap over temp/bench/baseline.json.
// A pid lock keeps two spending scripts from running at once.

import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

/** temp/bench at the repo's root. */
export const BENCH_ROOT = resolve(import.meta.dir, '../../../temp/bench')
export const CAP_USD = 115
/** The key's usage before the run, when baseline.json is missing (the plan's figure). */
export const BASELINE_USAGE = 201.45
/** How many calls between two asks for the key's usage. */
export const KEY_EVERY = 100

export type What = 'draw' | 'vote' | 'probe'

/**
 * One ledger line. With an id (this file's lines): a line with `pending` is a reservation, a later line with the
 * same id settles it. Without an id (draw.ts's lines): each line adds `reserved + usd`.
 */
export interface SpendLine {
  at: string
  run: string
  what: What
  who: string
  reserved: number
  usd: number | null
  id?: string
  pending?: true
}

export class SpendStop extends Error {}

/** What the lines add up to: each call counts its real cost, or its reservation while the cost is unknown. */
export function ledgerTotal(lines: SpendLine[]): number {
  const byId = new Map<string, SpendLine>()
  let total = 0
  for (const l of lines) {
    // A line of draw.ts: a reservation (`reserved: x`), then its settlement (`reserved: -x, usd`).
    if (!l.id) { total += (l.reserved ?? 0) + (l.usd ?? 0); continue }
    const had = byId.get(l.id)
    // A settled line wins over the reservation, whatever order they were written in.
    if (!had || had.pending || !l.pending) byId.set(l.id, l)
  }
  for (const l of byId.values()) total += l.pending ? l.reserved : (l.usd ?? l.reserved)
  return total
}

export function readLedger(file: string): SpendLine[] {
  if (!existsSync(file)) return []
  const out: SpendLine[] = []
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue
    try { out.push(JSON.parse(line)) } catch { /* a torn last line from a killed run: its call was never settled */ }
  }
  return out
}

/** Asks OpenRouter what the key has spent in all: `data.usage` in dollars. */
export async function keyUsage(fetcher: typeof fetch = fetch, apiKey = process.env.OPENROUTER_API_KEY): Promise<number> {
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set')
  const res = await fetcher('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${apiKey}` } })
  if (!res.ok) throw new Error(`OpenRouter /key: HTTP ${res.status}`)
  const body = (await res.json()) as { data?: { usage?: number } }
  if (typeof body.data?.usage !== 'number') throw new Error('OpenRouter /key: no data.usage')
  return body.data.usage
}

export interface LedgerOptions {
  root?: string
  run: string
  cap?: number
  every?: number
  /** The key's usage in all; tests pass a fake. */
  usage?: () => Promise<number>
  log?: (m: string) => void
}

export class Ledger {
  readonly file: string
  readonly baselineFile: string
  readonly cap: number
  private total: number
  private calls = 0
  private seq = 0
  private stopped: string | null = null
  private readonly usage: () => Promise<number>
  private readonly log: (m: string) => void

  constructor(private readonly o: LedgerOptions) {
    const root = o.root ?? BENCH_ROOT
    mkdirSync(root, { recursive: true })
    this.file = join(root, 'spend.jsonl')
    this.baselineFile = join(root, 'baseline.json')
    this.cap = o.cap ?? CAP_USD
    this.total = ledgerTotal(readLedger(this.file))
    this.usage = o.usage ?? (() => keyUsage())
    this.log = o.log ?? console.log
  }

  /** Reserved plus spent, this run and every run before it. */
  get spent() { return this.total }
  /** Why spending stopped, or null. */
  get stop() { return this.stopped }

  private write(l: SpendLine) { appendFileSync(this.file, JSON.stringify(l) + '\n') }

  private baseline(): number {
    if (!existsSync(this.baselineFile)) {
      writeFileSync(this.baselineFile, JSON.stringify({ usage: BASELINE_USAGE, note: 'written by spend.ts: the plan\'s figure' }) + '\n')
      this.log(`spend: no baseline.json, wrote the plan's ${BASELINE_USAGE}`)
    }
    const b = JSON.parse(readFileSync(this.baselineFile, 'utf8')) as { usage?: number }
    if (typeof b.usage !== 'number') throw new SpendStop(`${this.baselineFile} has no usage`)
    return b.usage
  }

  /** Ask the key's usage now; stops spending when it is the cap over the baseline. */
  async checkKey(): Promise<number> {
    const base = this.baseline()
    const now = await this.usage()
    if (now - base >= this.cap) this.stopped = `the key has spent $${(now - base).toFixed(2)} since the baseline, the cap is $${this.cap}`
    return now - base
  }

  /** Before a call is sent: throws SpendStop when it would pass the cap, else writes its reservation and returns its id. */
  async reserve(what: What, who: string, worstUsd: number): Promise<string> {
    if (this.stopped) throw new SpendStop(this.stopped)
    if (this.calls++ % (this.o.every ?? KEY_EVERY) === 0) {
      try { await this.checkKey() } catch (err) {
        if (err instanceof SpendStop) throw err
        this.stopped = `could not ask OpenRouter for the key's usage: ${(err as Error).message}`
      }
      if (this.stopped) throw new SpendStop(this.stopped)
    }
    if (this.total + worstUsd > this.cap) {
      this.stopped = `reserved plus spent would pass $${this.cap} (now $${this.total.toFixed(2)})`
      throw new SpendStop(this.stopped)
    }
    const id = `${process.pid}-${Date.now().toString(36)}-${++this.seq}`
    this.total += worstUsd
    this.write({ at: new Date().toISOString(), run: this.o.run, what, who, reserved: worstUsd, usd: null, id, pending: true })
    return id
  }

  /** After the call: its real cost, or null when it never came (the reservation stays counted). */
  settle(id: string, what: What, who: string, worstUsd: number, usd: number | null) {
    if (usd != null) this.total += usd - worstUsd
    this.write({ at: new Date().toISOString(), run: this.o.run, what, who, reserved: worstUsd, usd, id })
  }
}

/** One spending script at a time: a pid file in temp/bench; a lock whose process is gone is taken over. */
export function takeLock(root = BENCH_ROOT, pid = process.pid): () => void {
  mkdirSync(root, { recursive: true })
  const file = join(root, 'spend.lock')
  if (existsSync(file)) {
    const other = Number(readFileSync(file, 'utf8').trim())
    let alive = false
    if (other && other !== pid) try { process.kill(other, 0); alive = true } catch { alive = false }
    if (alive) throw new Error(`another bench script (pid ${other}) is spending; ${file}`)
  }
  writeFileSync(file, String(pid))
  let held = true
  const release = () => {
    if (!held) return
    held = false
    try { if (readFileSync(file, 'utf8').trim() === String(pid)) rmSync(file) } catch { /* gone already */ }
  }
  process.once('exit', release)
  return release
}
