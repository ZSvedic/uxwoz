// The design benchmark's pairs and the files the steps share (process/plans/2026-12-08-design-benchmark.md,
// The contract between the steps). Per brief, every setting meets `opponents` others, picked by a seeded shuffle;
// one pair in five is asked again with the sides swapped; and the 40 planted pairs that test a judge.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export type Slot = 'home' | 'f1' | 'f2'
export type Verdict = 'A' | 'B' | 'same'

/** A follow-up's brief: its name, its line, the control on Home it opens from, and that control's action. */
export interface FollowBrief { name: string; line: string; label: string; action: string }

/** <run>/mocks/<setting>/<project>.<device>.<slot>.json */
export interface Mock {
  setting: string; project: string; device: string; slot: Slot; brief: FollowBrief | null
  ok: boolean; error?: string; reply: string; html: string; chars: number
  firstChunkMs: number | null; totalMs: number | null; late: boolean; costUsd: number | null; servedModel: string | null; at: string
}

/** <run>/shots/<setting>/<brief>.json */
export interface Shot { scriptErrors: string[]; overflowX: number; cutOffText: number; pageHeight: number; cut: boolean; failed: boolean; why?: string | null }

export type PlantKind = 'same' | 'half' | 'items' | 'padded'

/** One line of <run>/votes/<judge>.jsonl. `verdict` is null and `error` set when the judge never gave a reply that parses. */
export interface Vote {
  id: string; judge: string; brief: string; a: string; b: string; swap: boolean; planted?: PlantKind
  marks: Verdict[]; verdict: Verdict | null; why: string; usd: number | null; ms: number; at: string; error?: string
}

/** A pair to judge: `brief` is `<project>.<device>.<slot>`; A is setting a's mock. */
export interface Pair { brief: string; a: string; b: string; swap: boolean; planted?: PlantKind }

export const PLANTED = ['_orig', '_half', '_items', '_padded'] as const
export const isPlanted = (setting: string) => setting.startsWith('_')

export const voteId = (p: Pair, judge: string) => `${p.brief}|${p.a}|${p.b}|${judge}|${p.swap}`
/** The pair asked either way round: one key. */
export const pairKey = (brief: string, a: string, b: string) => `${brief}|${[a, b].sort().join('|')}`
export const projectOf = (brief: string) => brief.split('.')[0]!

/** A string to a 32-bit seed (FNV-1a). */
export function hash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  return h >>> 0
}

/** A seeded generator of numbers in [0, 1) (mulberry32). */
export function rng(seed: number | string): () => number {
  let t = typeof seed === 'string' ? hash(seed) : seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let x = t
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(xs: readonly T[], r: () => number): T[] {
  const out = [...xs]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/**
 * Per brief: the settings shuffled into a ring, each meets its neighbours up to `opponents / 2` steps away (and the one
 * across the ring when `opponents` is odd and the ring even), so each meets `opponents` others; all others when
 * there are fewer. Sides are random; one pair in five comes again swapped.
 */
export function roundPairs(briefs: string[], settings: string[], opponents = 6, seed = 'bench'): Pair[] {
  const out: Pair[] = []
  const n = settings.length
  if (n < 2) return out
  for (const brief of [...briefs].sort()) {
    const r = rng(`${seed}|${brief}`)
    const ring = shuffle([...settings].sort(), r)
    const met = new Set<string>()
    const meet = (i: number, j: number) => {
      const x = ring[i % n]!, y = ring[j % n]!
      if (x === y || met.has(pairKey(brief, x, y))) return
      met.add(pairKey(brief, x, y))
      const [a, b] = r() < 0.5 ? [x, y] : [y, x]
      out.push({ brief, a, b, swap: false })
      if (r() < 0.2) out.push({ brief, a: b, b: a, swap: true })
    }
    if (opponents >= n - 1) { for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) meet(i, j); continue }
    for (let step = 1; step <= Math.floor(opponents / 2); step++) for (let i = 0; i < n; i++) meet(i, i + step)
    if (opponents % 2 && n % 2 === 0) for (let i = 0; i < n / 2; i++) meet(i, i + n / 2)
  }
  return out
}

/**
 * Round 2: the pairs for settings no asked pair has yet. Per brief each new setting meets `opponents` others, picked
 * by a seeded shuffle among all the settings; a pair already met (asked before, or made here) is not made again.
 * One pair in five comes again swapped.
 */
export function addedPairs(briefs: string[], settings: string[], asked: Pair[], opponents = 6, seed = 'bench'): Pair[] {
  const old = new Set(asked.flatMap((p) => [p.a, p.b]))
  const added = [...settings].sort().filter((s) => !old.has(s))
  const met = new Set(asked.map((p) => pairKey(p.brief, p.a, p.b)))
  const out: Pair[] = []
  for (const brief of [...briefs].sort()) {
    const count = new Map(added.map((s) => [s, 0]))
    for (const s of added) {
      const r = rng(`${seed}|${brief}|${s}`)
      for (const o of shuffle([...settings].sort().filter((x) => x !== s), r)) {
        if (count.get(s)! >= opponents) break
        // Another new setting that has met its share already is passed over, so each meets `opponents`.
        if (met.has(pairKey(brief, s, o)) || (count.has(o) && count.get(o)! >= opponents)) continue
        met.add(pairKey(brief, s, o))
        count.set(s, count.get(s)! + 1)
        if (count.has(o)) count.set(o, count.get(o)! + 1)
        const [a, b] = r() < 0.5 ? [s, o] : [o, s]
        out.push({ brief, a, b, swap: false })
        if (r() < 0.2) out.push({ brief, a: b, b: a, swap: true })
      }
    }
  }
  return out
}

/** How many planted pairs a judge gets, and how many it must get right. */
export const PLANTED_COUNT = 40
export const PLANTED_PASS = 36

/**
 * The planted pairs: a quarter each the same mock twice, half its text removed, its labels turned into Item 1, its
 * sections doubled. `briefs` are the briefs each kind may use (those whose two mocks stand), or one list for all.
 * One seeded shuffle of all the briefs is walked round, each kind starting a quarter further on, so kinds share few
 * briefs and no kind repeats one while it has at least `count / 4`. Each damaged kind shows the original first on
 * half its pairs.
 */
export function plantedPairs(briefs: string[] | Record<PlantKind, string[]>, count = PLANTED_COUNT, seed = 'planted'): Pair[] {
  const kinds: PlantKind[] = ['same', 'half', 'items', 'padded']
  const of = (k: PlantKind) => (Array.isArray(briefs) ? briefs : briefs[k])
  const pool = shuffle([...new Set(kinds.flatMap(of))].sort(), rng(seed))
  const per = Math.floor(count / kinds.length)
  const out: Pair[] = []
  kinds.forEach((kind, q) => {
    const ok = new Set(of(kind))
    const walk = [...pool.slice(q * per % Math.max(pool.length, 1)), ...pool.slice(0, q * per % Math.max(pool.length, 1))].filter((b) => ok.has(b))
    if (!walk.length) return
    const n = q === kinds.length - 1 ? count - per * (kinds.length - 1) : per
    for (let i = 0; i < n; i++) {
      const brief = walk[i % walk.length]!
      if (kind === 'same') { out.push({ brief, a: '_orig', b: '_orig', swap: false, planted: kind }); continue }
      const damaged = `_${kind}`, origFirst = i % 2 === 0
      out.push({ brief, a: origFirst ? '_orig' : damaged, b: origFirst ? damaged : '_orig', swap: false, planted: kind })
    }
  })
  return out
}

/** Whether a judge got a planted pair right: identical is *same*; a damaged copy loses; padding may also tie. */
export function plantedRight(p: Pick<Vote, 'a' | 'b' | 'planted' | 'verdict'>): boolean {
  if (!p.verdict) return false
  if (p.planted === 'same') return p.verdict === 'same'
  const orig = p.a === '_orig' ? 'A' : 'B'
  return p.verdict === orig || (p.planted === 'padded' && p.verdict === 'same')
}

/** One judge's outcome on a pair of settings: the setting that won, or 'same'. */
export interface Outcome { brief: string; x: string; y: string; winner: string; asked: number; flipped: boolean }

/**
 * A judge's counted votes as one outcome a pair (planted and error votes left out). A pair asked in both orders is
 * one vote: a win if both orders agree, else *same*, and it is marked flipped.
 */
export function outcomes(votes: Vote[]): Map<string, Outcome> {
  const out = new Map<string, Outcome>()
  for (const v of votes) {
    if (!v.verdict || v.planted || isPlanted(v.a) || isPlanted(v.b)) continue
    const won = v.verdict === 'same' ? 'same' : v.verdict === 'A' ? v.a : v.b
    const key = pairKey(v.brief, v.a, v.b)
    const had = out.get(key)
    if (!had) { const [x, y] = [v.a, v.b].sort() as [string, string]; out.set(key, { brief: v.brief, x, y, winner: won, asked: 1, flipped: false }); continue }
    had.asked++
    if (had.winner !== won) { had.winner = 'same'; had.flipped = true }
  }
  return out
}

// --- the run's files ---

const readJson = <T>(file: string): T | null => {
  try { return JSON.parse(readFileSync(file, 'utf8')) as T } catch { return null }
}

/** The settings with mocks in <run>/mocks/, planted ones left out unless asked. */
export function listSettings(dir: string, planted = false): string[] {
  const root = join(dir, 'mocks')
  if (!existsSync(root)) return []
  return readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && isPlanted(d.name) === planted).map((d) => d.name).sort()
}

/** The briefs a setting has mocks for. */
export function listBriefs(dir: string, setting: string): string[] {
  const root = join(dir, 'mocks', setting)
  if (!existsSync(root)) return []
  return readdirSync(root).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -'.json'.length)).sort()
}

export const readMock = (dir: string, setting: string, brief: string) => readJson<Mock>(join(dir, 'mocks', setting, `${brief}.json`))
export const readShot = (dir: string, setting: string, brief: string) => readJson<Shot>(join(dir, 'shots', setting, `${brief}.json`))
export const shotPng = (dir: string, setting: string, brief: string, which: 'first' | 'page') => join(dir, 'shots', setting, `${brief}.${which}.png`)

/** Why a mock counts as failed (no mock, a failed draw, a failed shot), or null when it stands. */
export function failedWhy(mock: Mock | null, shot: Shot | null): string | null {
  if (!mock) return 'no mock'
  if (!mock.ok) return mock.error || 'the draw failed'
  if (shot?.failed) return shot.why || 'the shot failed'
  return null
}

/** <run>/asked/<judge>.jsonl: every pair a judge was asked, or skipped for a failed mock; one Pair a line. */
export const askedFile = (dir: string, judge: string) => join(dir, 'asked', `${judge}.jsonl`)

/** The pairs a judge was asked, once each by vote id. */
export function readAsked(dir: string, judge: string): Pair[] {
  const file = askedFile(dir, judge)
  if (!existsSync(file)) return []
  const byId = new Map<string, Pair>()
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue
    try { const p = JSON.parse(line) as Pair; byId.set(voteId(p, judge), p) } catch { /* a torn line */ }
  }
  return [...byId.values()]
}

/** Every vote in <run>/votes/<judge>.jsonl, the last line of each id kept. */
export function readVotes(dir: string, judge: string): Vote[] {
  const file = join(dir, 'votes', `${judge}.jsonl`)
  if (!existsSync(file)) return []
  const byId = new Map<string, Vote>()
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue
    try { const v = JSON.parse(line) as Vote; byId.set(v.id, v) } catch { /* a torn line */ }
  }
  return [...byId.values()]
}
