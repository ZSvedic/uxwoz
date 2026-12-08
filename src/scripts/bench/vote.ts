// The judges' votes (process/plans/2026-12-08-design-benchmark.md, The judges and After the critics). Votes go to
// <run>/votes/<judge>.jsonl; a vote that exists is skipped, so a run resumes. A pair with a failed mock gets no
// judge call (rate.ts counts it as lost). Every pair asked, or decided by a failed mock, is written to
// <run>/asked/<judge>.jsonl; rate.ts reads only that. 10 calls at once a judge, the judges side by side.
//
//   bun --env-file=../.env scripts/bench/vote.ts --dir ../temp/bench/<run> --planted [--judges sonnet,hydrogen,sol]
//   bun --env-file=../.env scripts/bench/vote.ts --dir ../temp/bench/<run> --round [--settings a,b] [--opponents 6]
//   bun --env-file=../.env scripts/bench/vote.ts --dir ../temp/bench/<run> --referee 300 [--judges sol]
//   any of them: --at-once 10, or per judge --at-once sonnet=10,hydrogen=24

import { appendFileSync, mkdirSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { judgePair, JUDGES, Throttled, type CallIo, type Judge } from './judge.ts'
import {
  addedPairs, askedFile, failedWhy, isPlanted, listBriefs, listSettings, outcomes, pairKey, PLANTED, PLANTED_COUNT, PLANTED_PASS,
  plantedPairs, plantedRight, readAsked, readMock, readShot, readVotes, rng, roundPairs, shuffle, voteId,
  type Pair, type PlantKind, type Vote,
} from './pairs.ts'
import { Ledger, SpendStop, takeLock } from './spend.ts'

export const AT_ONCE = 10
/** A judge that is throttled this many times in a row is stopped and named. */
export const THROTTLE_STOP = 5

/** The briefs any of these settings has a mock for. */
export const briefsOf = (dir: string, settings: string[]) => [...new Set(settings.flatMap((s) => listBriefs(dir, s)))].sort()

/** The referee's pairs: first those the two judges disagree on, then the rest in a seeded order; no swapped repeats. */
export function refereePairs(pairs: Pair[], one: Vote[], two: Vote[], n: number, seed = 'referee'): Pair[] {
  const x = outcomes(one), y = outcomes(two)
  const plain = shuffle(pairs.filter((p) => !p.swap), rng(seed))
  const split = (p: Pair) => {
    const k = pairKey(p.brief, p.a, p.b), u = x.get(k), v = y.get(k)
    return !!u && !!v && u.winner !== v.winner
  }
  return [...plain.filter(split), ...plain.filter((p) => !split(p))].slice(0, n)
}

/**
 * The briefs each planted kind may use: those whose four planted mocks all stand (written, shot, none failed). A
 * brief whose `_half` was never written (too little text could go) still serves the three other kinds.
 */
export function plantableBriefs(dir: string): Record<PlantKind, string[]> {
  const stands = (s: string, b: string) => { const shot = readShot(dir, s, b); return !!shot && !failedWhy(readMock(dir, s, b), shot) }
  const written = (s: string, b: string) => !!readMock(dir, s, b)
  const ok = listBriefs(dir, '_orig').filter((b) => PLANTED.every((s) => (written(s, b) ? stands(s, b) : s === '_half')))
  return { same: ok, half: ok.filter((b) => written('_half', b)), items: ok, padded: ok }
}

/** Each judge's planted score: right answers of the full 40; an error or a pair never asked counts as wrong. */
export function plantedScore(votes: Vote[], ids?: Set<string>, of = PLANTED_COUNT) {
  const asked = votes.filter((v) => v.planted && (!ids || ids.has(v.id)))
  const right = asked.filter((v) => plantedRight(v)).length
  const byKind: Partial<Record<PlantKind, string>> = {}
  for (const k of ['same', 'half', 'items', 'padded'] as PlantKind[]) {
    const it = asked.filter((v) => v.planted === k)
    if (it.length) byKind[k] = `${it.filter((v) => plantedRight(v)).length}/${it.length}`
  }
  const errors = asked.filter((v) => !v.verdict).length
  return { right, of, asked: asked.length, errors, pass: right >= Math.ceil((of * PLANTED_PASS) / PLANTED_COUNT), byKind }
}

/**
 * The pairs of `--round`. The first time, or to finish a round, the seeded pairing of the settings. When some
 * settings have no asked pair yet: every pair asked before, plus only the pairs of the new settings.
 */
export function roundPairsFor(dir: string, settings: string[], judges: string[], opponents = 6, seed = 'bench'): Pair[] {
  const keys = new Set<string>(), asked: Pair[] = []
  for (const j of judges) for (const p of readAsked(dir, j)) {
    if (p.planted || isPlanted(p.a) || isPlanted(p.b) || !settings.includes(p.a) || !settings.includes(p.b)) continue
    const k = `${p.brief}|${p.a}|${p.b}|${p.swap}`
    if (!keys.has(k)) { keys.add(k); asked.push({ brief: p.brief, a: p.a, b: p.b, swap: p.swap }) }
  }
  const before = new Set(asked.flatMap((p) => [p.a, p.b]))
  const briefs = briefsOf(dir, settings)
  if (!asked.length || settings.every((s) => before.has(s))) return roundPairs(briefs, settings, opponents, seed)
  return [...asked, ...addedPairs(briefs, settings, asked, opponents, seed)]
}

/** `--at-once 10` or `--at-once sonnet=10,hydrogen=24`: how many calls at once for a judge. */
export function atOnceFor(arg: string | undefined, judge: string): number {
  if (!arg) return AT_ONCE
  let all = AT_ONCE
  for (const part of arg.split(',')) {
    const eq = part.indexOf('=')
    const k = eq < 0 ? null : part.slice(0, eq).trim(), n = Number(eq < 0 ? part : part.slice(eq + 1))
    if (!Number.isInteger(n) || n < 1) throw new Error(`--at-once: "${part}" is not a count`)
    if (k === null) all = n
    else if (k === judge) return n
  }
  return all
}

export interface VoteRun { done: number; errors: number; failedMock: number; noPicture: number; throttled: number; usd: number; stopped: string | null }

/** Asks one judge every pair it has not voted on yet, `atOnce` at a time; returns what happened. */
export async function voteAll(dir: string, judge: Judge, pairs: Pair[], io: CallIo & { atOnce?: number; halt?: { why: string | null } } = {}): Promise<VoteRun> {
  const log = io.log ?? console.log
  // A vote stored as an error is asked again; its new line supersedes the old one.
  const have = new Set(readVotes(dir, judge.id).filter((v) => v.verdict).map((v) => v.id))
  const r: VoteRun = { done: 0, errors: 0, failedMock: 0, noPicture: 0, throttled: 0, usd: 0, stopped: null }
  mkdirSync(join(dir, 'votes'), { recursive: true })
  mkdirSync(join(dir, 'asked'), { recursive: true })
  const asked = new Set(readAsked(dir, judge.id).map((p) => voteId(p, judge.id)))
  // A pair is asked when its vote is written, or when a failed mock decides it without a call.
  const ask = (p: Pair) => {
    const id = voteId(p, judge.id)
    if (asked.has(id)) return
    asked.add(id)
    appendFileSync(askedFile(dir, judge.id), JSON.stringify({ brief: p.brief, a: p.a, b: p.b, swap: p.swap, ...(p.planted ? { planted: p.planted } : {}) }) + '\n')
  }
  const todo = pairs.filter((p) => {
    if (have.has(voteId(p, judge.id))) { ask(p); return false }
    if (failedWhy(readMock(dir, p.a, p.brief), readShot(dir, p.a, p.brief)) || failedWhy(readMock(dir, p.b, p.brief), readShot(dir, p.b, p.brief))) { r.failedMock++; ask(p); return false }
    return true
  })
  const file = join(dir, 'votes', `${judge.id}.jsonl`)
  const halt = io.halt ?? { why: null }
  let next = 0, inARow = 0
  const worker = async () => {
    while (!halt.why && !r.stopped && next < todo.length) {
      const p = todo[next++]!
      try {
        const v = await judgePair(dir, judge, p, io)
        appendFileSync(file, JSON.stringify(v) + '\n')
        ask(p)
        inARow = 0
        r.usd += v.usd ?? 0
        if (v.verdict) r.done++
        else { r.errors++; log(`${judge.id} ${v.id}: ${v.error}`) }
      } catch (err) {
        if (err instanceof SpendStop) { halt.why = err.message; break }
        if (err instanceof Throttled) {
          r.throttled++
          log(`${err.message}: ${voteId(p, judge.id)} skipped`)
          if (++inARow >= THROTTLE_STOP) r.stopped = `${judge.id} throttled ${inARow} times in a row`
          continue
        }
        if (/^no picture /.test((err as Error).message)) { r.noPicture++; continue }
        r.errors++
        log(`${judge.id} ${voteId(p, judge.id)}: ${(err as Error).message}`)
      }
      const total = r.done + r.errors
      if (total && total % 50 === 0) log(`${judge.id}: ${total} of ${todo.length}, $${r.usd.toFixed(2)}`)
    }
  }
  await Promise.all(Array.from({ length: Math.min(io.atOnce ?? AT_ONCE, todo.length) }, worker))
  if (!r.stopped && halt.why) r.stopped = halt.why
  return r
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      dir: { type: 'string' }, planted: { type: 'boolean' }, round: { type: 'boolean' }, referee: { type: 'string' },
      judges: { type: 'string' }, settings: { type: 'string' }, opponents: { type: 'string' }, seed: { type: 'string' },
      'at-once': { type: 'string' },
    },
  })
  if (!values.dir) throw new Error('--dir <run> is required')
  const modes = [values.planted, values.round, values.referee].filter(Boolean).length
  if (modes !== 1) throw new Error('give one of --planted, --round, --referee <n>')
  const dir = resolve(values.dir)
  const list = (s: string | undefined) => s?.split(',').map((x) => x.trim()).filter(Boolean)
  const judgeIds = list(values.judges) ?? (values.referee ? ['sol'] : ['sonnet', 'hydrogen'])
  const judges = judgeIds.map((id) => JUDGES[id] ?? (() => { throw new Error(`no judge ${id}; there are ${Object.keys(JUDGES).join(', ')}`) })())
  const opponents = Number(values.opponents ?? 6), seed = values.seed ?? 'bench'
  for (const j of judges) atOnceFor(values['at-once'], j.id)

  let pairs: Pair[]
  if (values.planted) {
    const briefs = plantableBriefs(dir)
    if (!briefs.same.length) throw new Error('no brief has its planted mocks shot and standing: run plant.ts, then shoot.ts')
    pairs = plantedPairs(briefs)
    console.log(`planted: ${briefs.same.length} of ${listBriefs(dir, '_orig').length} briefs stand (${briefs.half.length} with a _half); ${pairs.length} pairs`)
  } else {
    const settings = list(values.settings) ?? listSettings(dir)
    if (settings.length < 2) throw new Error(`need two settings or more in ${join(dir, 'mocks')}`)
    if (values.round) pairs = roundPairsFor(dir, settings, judgeIds, opponents, seed)
    else {
      // The referee's pool is what the two judges were really asked.
      const pool = new Map<string, Pair>()
      for (const j of ['sonnet', 'hydrogen']) for (const p of readAsked(dir, j))
        if (!p.planted && settings.includes(p.a) && settings.includes(p.b)) pool.set(`${p.brief}|${p.a}|${p.b}|${p.swap}`, p)
      pairs = refereePairs([...pool.values()], readVotes(dir, 'sonnet'), readVotes(dir, 'hydrogen'), Number(values.referee))
    }
  }

  const release = takeLock()
  const ledger = new Ledger({ run: basename(dir) })
  console.log(`vote: spent so far $${ledger.spent.toFixed(2)} of $${ledger.cap}`)
  const halt = { why: null as string | null }
  const results = await Promise.all(judges.map(async (j) => {
    const atOnce = atOnceFor(values['at-once'], j.id)
    console.log(`${j.id}: ${pairs.length} pairs, ${atOnce} at once`)
    return [j.id, await voteAll(dir, j, pairs, { ledger, run: basename(dir), halt, atOnce })] as const
  }))
  for (const [id, r] of results)
    console.log(`${id}: ${r.done} votes, ${r.errors} errors, ${r.failedMock} with a failed mock, ${r.noPicture} without pictures, ${r.throttled} throttled, $${r.usd.toFixed(2)}${r.stopped ? `; stopped: ${r.stopped}` : ''}`)
  if (values.planted) for (const j of judges) {
    const s = plantedScore(readVotes(dir, j.id), new Set(pairs.map((p) => voteId(p, j.id))))
    console.log(`${j.id}: planted ${s.right} right of ${s.of}: ${s.asked} asked, ${s.asked - s.right - s.errors} wrong verdicts, ${s.errors} format failures, ${s.of - s.asked} never asked (${Object.entries(s.byKind).map(([k, v]) => `${k} ${v}`).join(', ')}): ${s.pass ? 'PASS' : 'FAIL'}`)
  }
  console.log(`spent in all: $${ledger.spent.toFixed(2)} of $${ledger.cap}`)
  release()
  if (halt.why) { console.error(`stopped spending: ${halt.why}`); process.exit(2) }
}
