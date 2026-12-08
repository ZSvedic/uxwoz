// The ratings (process/plans/2026-12-08-design-benchmark.md, Rating and result, After the critics): Bradley-Terry
// with *same* as half a win, three ratings (Design, Design only, In 20 s) per judge and pooled, the spread from
// refits on projects drawn with replacement, the better-than rule, the judges' agreement, flips on swapped pairs,
// how often the longer reply wins, each judge's rating by family, and time, cost and failures per setting.
// *Outside*: the Design rating fitted only on votes where the judge's family is neither side's (pooled, and per judge);
// `ownFamily`: how far each judge rates and votes its own family above what the other judges do.
// A judge's games come only from the pairs it was asked (<run>/asked/<judge>.jsonl, written by vote.ts): the pairing
// is never rebuilt here. Writes <run>/ratings.json and prints a table. Makes no call.
//
//   bun scripts/bench/rate.ts --dir ../temp/bench/<run> [--settings a,b] [--judges sonnet,hydrogen,sol] [--refits 1000]

import { existsSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { JUDGES } from './judge.ts'
import {
  failedWhy, listSettings, outcomes, pairKey, projectOf, readAsked, readMock, readShot, readVotes, rng, voteId, type Mock, type Outcome, type Pair,
} from './pairs.ts'
import { briefsOf, plantedScore } from './vote.ts'

/** A game between two settings: the winner's name, or 'same' (half a win each). */
export interface Game { brief: string; x: string; y: string; winner: string }

/** Rating points: 400 to a tenfold strength, as in chess; the settings' mean is 1000. */
const SCALE = 400 / Math.LN10
export const MEAN = 1000
/** A gap of a rating point or less is no gap: the better-than rule needs more, in the spread and on each project. */
export const MARGIN = 1

/** Wins (ties as halves) and games, setting by setting. */
export interface Tally { w: number[][]; n: number[][] }
export const emptyTally = (k: number): Tally => ({ w: Array.from({ length: k }, () => new Array(k).fill(0)), n: Array.from({ length: k }, () => new Array(k).fill(0)) })

export function tally(names: string[], games: Game[], into = emptyTally(names.length)): Tally {
  const at = new Map(names.map((s, i) => [s, i]))
  for (const g of games) {
    const i = at.get(g.x), j = at.get(g.y)
    if (i == null || j == null || i === j) continue
    const wi = g.winner === g.x ? 1 : g.winner === g.y ? 0 : 0.5
    into.w[i]![j]! += wi; into.w[j]![i]! += 1 - wi
    into.n[i]![j]! += 1; into.n[j]![i]! += 1
  }
  return into
}

const addTally = (into: Tally, t: Tally) => { for (let i = 0; i < t.w.length; i++) for (let j = 0; j < t.w.length; j++) { into.w[i]![j]! += t.w[i]![j]!; into.n[i]![j]! += t.n[i]![j]! } }

/**
 * Bradley-Terry by Hunter's MM steps. Each setting also ties once with a fixed average player, so a setting that
 * never won still gets a finite rating. Every setting steps from the same old strengths (no order effect), until no
 * strength moves by a millionth of a rating point. Returns ratings with mean 1000.
 */
export function fitTally(t: Tally): number[] {
  const k = t.w.length
  let p = new Array<number>(k).fill(1)
  const wins = t.w.map((row) => row.reduce((a, b) => a + b, 0) + 0.5)
  for (let it = 0; it < 1_000_000; it++) {
    let moved = 0
    const next = p.map((pi, i) => {
      let den = 1 / (pi + 1)
      for (let j = 0; j < k; j++) if (t.n[i]![j]) den += t.n[i]![j]! / (pi + p[j]!)
      const x = wins[i]! / den
      moved = Math.max(moved, Math.abs(Math.log(x / pi)))
      return x
    })
    p = next
    if (moved * SCALE < 1e-6) break
  }
  const logs = p.map((x) => Math.log(x))
  const mean = logs.reduce((a, b) => a + b, 0) / k
  return logs.map((l) => MEAN + SCALE * (l - mean))
}

export const fit = (names: string[], games: Game[]) => Object.fromEntries(fitTally(tally(names, games)).map((r, i) => [names[i]!, r]))

const quantile = (xs: number[], q: number) => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const at = (s.length - 1) * q, lo = Math.floor(at), hi = Math.ceil(at)
  return s[lo]! + (s[hi]! - s[lo]!) * (at - lo)
}
const round = (x: number | null, d = 0) => (x == null ? null : Number(x.toFixed(d)))

export interface Rated {
  ratings: Record<string, { rating: number; lo: number; hi: number; games: number }>
  /** [better, worse]: the 95% range of the gap excludes zero and the better wins on 5 of 7 projects. */
  better: [string, string][]
}

/** A fit with its spread: `refits` refits on projects drawn with replacement, each project's games kept together. */
export function rateWithSpread(names: string[], games: Game[], refits = 1000, seed = 'spread'): Rated {
  const projects = [...new Set(games.map((g) => projectOf(g.brief)))].sort()
  const per = new Map(projects.map((p) => [p, tally(names, games.filter((g) => projectOf(g.brief) === p))]))
  const whole = fitTally(tally(names, games))
  const r = rng(seed)
  const draws: number[][] = []
  for (let b = 0; b < refits && projects.length; b++) {
    const t = emptyTally(names.length)
    for (let i = 0; i < projects.length; i++) addTally(t, per.get(projects[Math.floor(r() * projects.length)]!)!)
    draws.push(fitTally(t))
  }
  const byProject = projects.map((p) => fitTally(per.get(p)!))
  const played = (i: number) => games.filter((g) => g.x === names[i] || g.y === names[i]).length
  const ratings: Rated['ratings'] = {}
  names.forEach((s, i) => {
    const col = draws.map((d) => d[i]!)
    ratings[s] = { rating: round(whole[i]!)!, lo: round(quantile(col, 0.025) ?? whole[i]!)!, hi: round(quantile(col, 0.975) ?? whole[i]!)!, games: played(i) }
  })
  const better: [string, string][] = []
  const need = Math.ceil((5 / 7) * projects.length)
  for (let i = 0; i < names.length; i++) for (let j = 0; j < names.length; j++) {
    if (i === j || !draws.length) continue
    const lo = quantile(draws.map((d) => d[i]! - d[j]!), 0.025)!
    const winsOn = byProject.filter((f) => f[i]! - f[j]! > MARGIN).length
    if (lo > MARGIN && winsOn >= need) better.push([names[i]!, names[j]!])
  }
  return { ratings, better }
}

export type Kind = 'design' | 'designOnly' | 'in20s'
export const KINDS: Kind[] = ['design', 'designOnly', 'in20s']

/** Whether a setting's mock of a brief failed, and whether it was late. */
export interface MockState { failed: string | null; late: boolean }

/**
 * A judge's games for one kind of rating. Design: a failed mock loses, two failed tie. Design only: pairs with a
 * failed mock are left out. In 20 s: a late mock loses as a failed one does. Pairs neither judged nor decided by a
 * failure are left out.
 */
export function gamesFor(kind: Kind, pairs: { brief: string; x: string; y: string }[], judged: Map<string, Outcome>, state: (setting: string, brief: string) => MockState): Game[] {
  const out: Game[] = []
  for (const p of pairs) {
    const sx = state(p.x, p.brief), sy = state(p.y, p.brief)
    const badX = !!sx.failed || (kind === 'in20s' && sx.late), badY = !!sy.failed || (kind === 'in20s' && sy.late)
    if (badX || badY) {
      if (kind === 'designOnly') continue
      out.push({ ...p, winner: badX && badY ? 'same' : badX ? p.y : p.x })
      continue
    }
    const o = judged.get(pairKey(p.brief, p.x, p.y))
    if (o) out.push({ ...p, winner: o.winner })
  }
  return out
}

/** A judge's pairs of settings, once each: those asked (planted and other settings left out) and those it voted on. */
export function askedPairs(asked: Pair[], judged: Map<string, Outcome>, settings: string[]) {
  const out = new Map<string, { brief: string; x: string; y: string }>()
  for (const p of asked) {
    if (p.planted || !settings.includes(p.a) || !settings.includes(p.b) || p.a === p.b) continue
    const [x, y] = [p.a, p.b].sort() as [string, string]
    out.set(pairKey(p.brief, x, y), { brief: p.brief, x, y })
  }
  for (const [k, v] of judged) out.set(k, { brief: v.brief, x: v.x, y: v.y })
  return [...out.values()]
}

/** A setting's family: the first word of its model. */
export const FAMILY: Record<string, string> = {
  haiku: 'claude', 'haiku-6k': 'claude', 'haiku-think': 'claude', sonnet: 'claude', ceiling: 'claude',
  luna: 'gpt', sol61: 'gpt', sol62: 'gpt', hydrogen: 'gemini', flash: 'gemini',
  'sol62-min': 'gpt', 'sol62-med': 'gpt', 'haiku-high': 'claude', terra: 'gpt',
  'haiku-hints': 'claude', 'sol62-hints': 'gpt',
}
export const familyOf = (setting: string, servedModel?: string | null) =>
  FAMILY[setting] ?? (servedModel ? servedModel.split('/').at(-1)!.split('-')[0]!.toLowerCase() : 'other')

const median = (xs: number[]) => round(quantile(xs, 0.5))
const p90 = (xs: number[]) => round(quantile(xs, 0.9))

export function settingStats(dir: string, setting: string, briefs: string[]) {
  const mocks = briefs.map((b) => [b, readMock(dir, setting, b)] as const)
  const there = mocks.filter((m): m is readonly [string, Mock] => !!m[1])
  const ok = there.filter(([, m]) => m.ok)
  const nums = (f: (m: Mock) => number | null) => ok.map(([, m]) => f(m)).filter((x): x is number => typeof x === 'number')
  const costs = there.map(([, m]) => m.costUsd).filter((x): x is number => typeof x === 'number')
  const failures = mocks.map(([b, m]) => ({ brief: b, why: failedWhy(m, readShot(dir, setting, b)) })).filter((f) => f.why)
  return {
    family: familyOf(setting, there.find(([, m]) => m.servedModel)?.[1].servedModel),
    servedModel: there.find(([, m]) => m.servedModel)?.[1].servedModel ?? null,
    mocks: there.length, failed: failures.length, late: ok.filter(([, m]) => m.late || (m.totalMs ?? 0) > 20_000).length,
    firstMs: { median: median(nums((m) => m.firstChunkMs)), p90: p90(nums((m) => m.firstChunkMs)) },
    doneMs: { median: median(nums((m) => m.totalMs)), p90: p90(nums((m) => m.totalMs)) },
    chars: median(nums((m) => m.chars)),
    costPerMock: costs.length ? round(costs.reduce((a, b) => a + b, 0) / costs.length, 5) : null,
    costTotal: round(costs.reduce((a, b) => a + b, 0), 4),
    failures,
  }
}

export function rate(dir: string, o: { settings?: string[]; judges?: string[]; refits?: number } = {}) {
  const settings = o.settings ?? listSettings(dir)
  const judges = o.judges ?? Object.keys(JUDGES).filter((j) => existsSync(join(dir, 'votes', `${j}.jsonl`)))
  const briefs = briefsOf(dir, settings)
  const states = new Map<string, MockState>()
  const state = (s: string, b: string) => {
    const k = `${s}|${b}`
    if (!states.has(k)) {
      const m = readMock(dir, s, b)
      states.set(k, { failed: failedWhy(m, readShot(dir, s, b)), late: !!m && (m.late || (m.totalMs ?? 0) > 20_000) })
    }
    return states.get(k)!
  }
  const votes = Object.fromEntries(judges.map((j) => [j, readVotes(dir, j)]))
  const judged = Object.fromEntries(judges.map((j) => [j, outcomes(votes[j]!.filter((v) => settings.includes(v.a) && settings.includes(v.b)))]))
  // Each judge's pairs are the ones it was really asked (<run>/asked/), and any it has a vote on; one a pair of settings.
  const pairsOf = Object.fromEntries(judges.map((j) => [j, askedPairs(readAsked(dir, j), judged[j]!, settings)]))

  const stats = Object.fromEntries(settings.map((s) => [s, settingStats(dir, s, briefs)]))
  const familyOfSetting = (s: string) => stats[s]?.family ?? familyOf(s)
  const judgeFamily = (j: string) => JUDGES[j]?.family ?? 'other'

  const refits = o.refits ?? 1000
  const ratings = {} as Record<Kind, Record<string, Rated>> & { outside: Record<string, Rated> }
  const outsideAll: Game[] = []
  ratings.outside = {}
  for (const kind of KINDS) {
    ratings[kind] = {}
    const all: Game[] = []
    for (const j of judges) {
      const games = gamesFor(kind, pairsOf[j]!, judged[j]!, state)
      all.push(...games)
      ratings[kind][j] = rateWithSpread(settings, games, refits, `${kind}|${j}`)
      if (kind === 'design') {
        const outside = outsideGames(games, judgeFamily(j), familyOfSetting)
        outsideAll.push(...outside)
        ratings.outside[j] = rateWithSpread(settings, outside, refits, `outside|${j}`)
      }
    }
    ratings[kind].pooled = rateWithSpread(settings, all, refits, `${kind}|pooled`)
  }
  ratings.outside.pooled = rateWithSpread(settings, outsideAll, refits, 'outside|pooled')
  const ownFamily = Object.fromEntries(judges.map((j) => [j, ownFamilyBias(j, judges, judgeFamily, familyOfSetting, settings, ratings.design, judged)]))

  const agreement: Record<string, { pairs: number; agree: number; rate: number | null }> = {}
  for (let i = 0; i < judges.length; i++) for (let j = i + 1; j < judges.length; j++) {
    const a = judged[judges[i]!]!, b = judged[judges[j]!]!
    const both = [...a.keys()].filter((k) => b.has(k))
    const agree = both.filter((k) => a.get(k)!.winner === b.get(k)!.winner).length
    agreement[`${judges[i]}|${judges[j]}`] = { pairs: both.length, agree, rate: both.length ? round(agree / both.length, 3) : null }
  }

  const chars = (s: string, b: string) => readMock(dir, s, b)?.chars ?? 0
  const flips: Record<string, { swapped: number; flipped: number; rate: number | null; flagged: boolean }> = {}
  const longerWins: Record<string, { decisive: number; longer: number; rate: number | null }> = {}
  const families: Record<string, Record<string, number>> = {}
  const planted: Record<string, ReturnType<typeof plantedScore>> = {}
  const voteCounts: Record<string, { counted: number; errors: number; planted: number; usd: number }> = {}
  for (const j of judges) {
    const out = [...judged[j]!.values()]
    const swapped = out.filter((x) => x.asked > 1), flipped = swapped.filter((x) => x.flipped).length
    flips[j] = { swapped: swapped.length, flipped, rate: swapped.length ? round(flipped / swapped.length, 3) : null, flagged: swapped.length > 0 && flipped / swapped.length > 0.3 }
    const decisive = out.filter((x) => x.winner !== 'same' && chars(x.x, x.brief) !== chars(x.y, x.brief))
    const longer = decisive.filter((x) => chars(x.winner, x.brief) > chars(x.winner === x.x ? x.y : x.x, x.brief)).length
    longerWins[j] = { decisive: decisive.length, longer, rate: decisive.length ? round(longer / decisive.length, 3) : null }
    const byFam: Record<string, number[]> = {}
    for (const s of settings) (byFam[stats[s]!.family] ??= []).push(ratings.design[j]!.ratings[s]!.rating)
    families[j] = Object.fromEntries(Object.entries(byFam).map(([f, xs]) => [f, round(xs.reduce((a, b) => a + b, 0) / xs.length)!]))
    const vs = votes[j]!
    planted[j] = plantedScore(vs, new Set(readAsked(dir, j).filter((p) => p.planted).map((p) => voteId(p, j))))
    voteCounts[j] = { counted: vs.filter((v) => v.verdict && !v.planted).length, errors: vs.filter((v) => !v.verdict).length, planted: vs.filter((v) => v.planted).length, usd: round(vs.reduce((a, v) => a + (v.usd ?? 0), 0), 4)! }
  }

  return {
    at: new Date().toISOString(), dir, settings, judges, judgeFamilies: Object.fromEntries(judges.map((j) => [j, JUDGES[j]?.family ?? 'other'])),
    projects: [...new Set(briefs.map(projectOf))], briefs: briefs.length, pairs: Object.fromEntries(judges.map((j) => [j, pairsOf[j]!.length])), refits,
    ratings, agreement, flips, longerWins, families, ownFamily, planted, votes: voteCounts, stats,
  }
}

/** A judge's games on pairs where neither side is of its own family: the *Outside* rating's games. */
export const outsideGames = (games: Game[], judgeFamily: string, familyOfSetting: (s: string) => string) =>
  games.filter((g) => familyOfSetting(g.x) !== judgeFamily && familyOfSetting(g.y) !== judgeFamily)

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

/**
 * How much a judge favours its own family. `ratingGap`: the mean Design rating it gives its family's settings minus
 * the mean the other judges give them. `votesOwn`: on pairs of its family against another, how often it votes for
 * its family's side; `othersVoteOwn`: how often the other judges do, on the same pairs. *Same* counts as no vote for it.
 */
export function ownFamilyBias(j: string, judges: string[], judgeFamily: (j: string) => string, familyOfSetting: (s: string) => string,
  settings: string[], design: Record<string, Rated>, judged: Record<string, Map<string, Outcome>>) {
  const family = judgeFamily(j)
  const own = settings.filter((s) => familyOfSetting(s) === family)
  const others = judges.filter((o) => o !== j)
  const ownMean = mean(own.map((s) => design[j]!.ratings[s]!.rating))
  const othersMean = mean(others.flatMap((o) => own.map((s) => design[o]!.ratings[s]!.rating)))
  const mixed = [...judged[j]!.entries()].filter(([, v]) => (familyOfSetting(v.x) === family) !== (familyOfSetting(v.y) === family))
  const ownSide = (v: Outcome) => (familyOfSetting(v.x) === family ? v.x : v.y)
  const votesOwn = mixed.filter(([, v]) => v.winner === ownSide(v)).length
  const theirs = others.flatMap((o) => mixed.map(([k]) => judged[o]!.get(k)).filter((v): v is Outcome => !!v))
  const othersOwn = theirs.filter((v) => v.winner === ownSide(v)).length
  return {
    family, settings: own,
    ownMean: round(ownMean), othersMean: round(othersMean),
    ratingGap: ownMean == null || othersMean == null ? null : round(ownMean - othersMean, 1),
    pairs: mixed.length, votesOwn: mixed.length ? round(votesOwn / mixed.length, 3) : null,
    othersVotes: theirs.length, othersVoteOwn: theirs.length ? round(othersOwn / theirs.length, 3) : null,
  }
}

export type Ratings = ReturnType<typeof rate>

/** The table for the terminal: Design per judge and pooled, Outside, the other two ratings, time, cost, failures; each judge on its own family. */
export function table(r: Ratings): string {
  const pad = (s: unknown, n: number) => String(s ?? '-').padStart(n)
  const cell = (x: { rating: number; lo: number; hi: number } | undefined) => (x ? `${x.rating} (${x.lo}-${x.hi})` : '-')
  const order = [...r.settings].sort((a, b) => r.ratings.design.pooled!.ratings[b]!.rating - r.ratings.design.pooled!.ratings[a]!.rating)
  const head = ['setting'.padEnd(12), ...r.judges.map((j) => pad(`design ${j}`, 22)), pad('design pooled', 22), pad('outside', 22), pad('only', 6), pad('in 20s', 7), pad('first s', 10), pad('done s', 10), pad('$/mock', 8), pad('failed', 7)]
  const s = (ms: number | null) => (ms == null ? '-' : (ms / 1000).toFixed(1))
  const lines = [head.join(' ')]
  for (const set of order) {
    const st = r.stats[set]!
    lines.push([
      set.padEnd(12), ...r.judges.map((j) => pad(cell(r.ratings.design[j]!.ratings[set]), 22)), pad(cell(r.ratings.design.pooled!.ratings[set]), 22), pad(cell(r.ratings.outside.pooled!.ratings[set]), 22),
      pad(r.ratings.designOnly.pooled!.ratings[set]!.rating, 6), pad(r.ratings.in20s.pooled!.ratings[set]!.rating, 7),
      pad(`${s(st.firstMs.median)}/${s(st.firstMs.p90)}`, 10), pad(`${s(st.doneMs.median)}/${s(st.doneMs.p90)}`, 10),
      pad(st.costPerMock?.toFixed(4), 8), pad(`${st.failed}/${st.mocks}`, 7),
    ].join(' '))
  }
  lines.push('', `better (design, pooled): ${r.ratings.design.pooled!.better.map(([a, b]) => `${a} > ${b}`).join(', ') || 'none'}`)
  lines.push(`better (outside, pooled): ${r.ratings.outside.pooled!.better.map(([a, b]) => `${a} > ${b}`).join(', ') || 'none'}`)
  for (const j of r.judges) {
    const o = r.ownFamily[j]!
    lines.push(`${j} on its own family (${o.family}: ${o.settings.join(', ') || 'none'}): rates it ${o.ratingGap ?? '-'} over the others; votes for it on ${o.votesOwn ?? '-'} of ${o.pairs} mixed pairs, the others on ${o.othersVoteOwn ?? '-'} of ${o.othersVotes}`)
  }
  for (const [k, a] of Object.entries(r.agreement)) lines.push(`agreement ${k}: ${a.agree}/${a.pairs}`)
  for (const j of r.judges) {
    const f = r.flips[j]!, l = r.longerWins[j]!, p = r.planted[j]!
    lines.push(`${j}: flips ${f.flipped}/${f.swapped}${f.flagged ? ' (over 30%)' : ''}; longer wins ${l.longer}/${l.decisive}; planted ${p.right}/${p.asked}; families ${Object.entries(r.families[j]!).map(([k, v]) => `${k} ${v}`).join(', ')}`)
  }
  return lines.join('\n')
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { dir: { type: 'string' }, settings: { type: 'string' }, judges: { type: 'string' }, refits: { type: 'string' } } })
  if (!values.dir) throw new Error('--dir <run> is required')
  const dir = resolve(values.dir)
  const list = (s: string | undefined) => s?.split(',').map((x) => x.trim()).filter(Boolean)
  const r = rate(dir, { settings: list(values.settings), judges: list(values.judges), refits: values.refits ? Number(values.refits) : undefined })
  writeFileSync(join(dir, 'ratings.json'), JSON.stringify(r, null, 1))
  console.log(table(r))
  console.log(`\nwrote ${join(dir, 'ratings.json')}`)
}
