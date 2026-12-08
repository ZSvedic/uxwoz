// The judges' votes (process/plans/2026-12-08-design-benchmark.md, The judges and After the critics). Votes go to
// <run>/votes/<judge>.jsonl; a vote that exists is skipped, so a run resumes. A pair with a failed mock gets no
// judge call (rate.ts counts it as lost). 10 calls at once a judge, the judges side by side.
//
//   bun --env-file=../.env scripts/bench/vote.ts --dir ../temp/bench/<run> --planted [--judges sonnet,hydrogen,sol]
//   bun --env-file=../.env scripts/bench/vote.ts --dir ../temp/bench/<run> --round [--settings a,b] [--opponents 6]
//   bun --env-file=../.env scripts/bench/vote.ts --dir ../temp/bench/<run> --referee 300 [--judges sol]

import { appendFileSync, mkdirSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { judgePair, JUDGES, Throttled, type CallIo, type Judge } from './judge.ts'
import {
  failedWhy, listBriefs, listSettings, outcomes, pairKey, plantedPairs, plantedRight, readMock, readShot, readVotes,
  rng, roundPairs, shuffle, voteId, type Pair, type PlantKind, type Vote,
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

/** Each judge's planted score: right answers of those asked, per kind too. */
export function plantedScore(votes: Vote[]) {
  const asked = votes.filter((v) => v.planted)
  const right = asked.filter((v) => plantedRight(v)).length
  const byKind: Partial<Record<PlantKind, string>> = {}
  for (const k of ['same', 'half', 'items', 'padded'] as PlantKind[]) {
    const of = asked.filter((v) => v.planted === k)
    if (of.length) byKind[k] = `${of.filter((v) => plantedRight(v)).length}/${of.length}`
  }
  const errors = asked.filter((v) => !v.verdict).length
  return { right, asked: asked.length, errors, pass: asked.length > 0 && right >= Math.ceil(asked.length * 0.9), byKind }
}

export interface VoteRun { done: number; errors: number; failedMock: number; noPicture: number; throttled: number; usd: number; stopped: string | null }

/** Asks one judge every pair it has not voted on yet, AT_ONCE at a time; returns what happened. */
export async function voteAll(dir: string, judge: Judge, pairs: Pair[], io: CallIo & { atOnce?: number; halt?: { why: string | null } } = {}): Promise<VoteRun> {
  const log = io.log ?? console.log
  const have = new Set(readVotes(dir, judge.id).map((v) => v.id))
  const r: VoteRun = { done: 0, errors: 0, failedMock: 0, noPicture: 0, throttled: 0, usd: 0, stopped: null }
  const todo = pairs.filter((p) => {
    if (have.has(voteId(p, judge.id))) return false
    if (failedWhy(readMock(dir, p.a, p.brief), readShot(dir, p.a, p.brief)) || failedWhy(readMock(dir, p.b, p.brief), readShot(dir, p.b, p.brief))) { r.failedMock++; return false }
    return true
  })
  mkdirSync(join(dir, 'votes'), { recursive: true })
  const file = join(dir, 'votes', `${judge.id}.jsonl`)
  const halt = io.halt ?? { why: null }
  let next = 0, inARow = 0
  const worker = async () => {
    while (!halt.why && !r.stopped && next < todo.length) {
      const p = todo[next++]!
      try {
        const v = await judgePair(dir, judge, p, io)
        appendFileSync(file, JSON.stringify(v) + '\n')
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

  let pairsFor: (j: Judge) => Pair[]
  if (values.planted) {
    const briefs = listBriefs(dir, '_orig')
    if (!briefs.length) throw new Error('no planted mocks: run plant.ts, then shoot.ts')
    const pairs = plantedPairs(briefs)
    pairsFor = () => pairs
  } else {
    const settings = list(values.settings) ?? listSettings(dir)
    if (settings.length < 2) throw new Error(`need two settings or more in ${join(dir, 'mocks')}`)
    const pairs = roundPairs(briefsOf(dir, settings), settings, opponents, seed)
    if (values.round) pairsFor = () => pairs
    else {
      const n = Number(values.referee)
      const ref = refereePairs(pairs, readVotes(dir, 'sonnet'), readVotes(dir, 'hydrogen'), n)
      pairsFor = () => ref
    }
  }

  const release = takeLock()
  const ledger = new Ledger({ run: basename(dir) })
  console.log(`vote: spent so far $${ledger.spent.toFixed(2)} of $${ledger.cap}`)
  const halt = { why: null as string | null }
  const results = await Promise.all(judges.map(async (j) => {
    const pairs = pairsFor(j)
    console.log(`${j.id}: ${pairs.length} pairs`)
    return [j.id, await voteAll(dir, j, pairs, { ledger, run: basename(dir), halt })] as const
  }))
  for (const [id, r] of results)
    console.log(`${id}: ${r.done} votes, ${r.errors} errors, ${r.failedMock} with a failed mock, ${r.noPicture} without pictures, ${r.throttled} throttled, $${r.usd.toFixed(2)}${r.stopped ? `; stopped: ${r.stopped}` : ''}`)
  if (values.planted) for (const j of judges) {
    const s = plantedScore(readVotes(dir, j.id))
    console.log(`${j.id}: planted ${s.right} of ${s.asked} (${Object.entries(s.byKind).map(([k, v]) => `${k} ${v}`).join(', ')}; ${s.errors} errors): ${s.pass ? 'PASS' : 'FAIL'}`)
  }
  console.log(`spent in all: $${ledger.spent.toFixed(2)} of $${ledger.cap}`)
  release()
  if (halt.why) { console.error(`stopped spending: ${halt.why}`); process.exit(2) }
}
