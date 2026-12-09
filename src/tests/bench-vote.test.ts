// The design benchmark after the pilot: planted pairs only where their mocks stand, the asked pairs as the only
// source of failed-mock losses, round 2 adding only new settings' pairs, ties that stay ties, a reply cut by its
// token limit, calls at once per judge, and error votes asked again. No network: every call is a fake fetch.

import { afterEach, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { judgePair, JUDGES } from '../scripts/bench/judge.ts'
import {
  addedPairs, outcomes, pairKey, PLANTED, plantedPairs, readAsked, readVotes, roundPairs, voteId, type Mock, type Pair, type PlantKind, type Vote,
} from '../scripts/bench/pairs.ts'
import { askedPairs, fit, gamesFor, rate, rateWithSpread, type Game } from '../scripts/bench/rate.ts'
import { atOnceFor, plantableBriefs, plantedScore, roundPairsFor, voteAll } from '../scripts/bench/vote.ts'

const dirs: string[] = []
const temp = () => { const d = mkdtempSync(join(tmpdir(), 'bench-vote-')); dirs.push(d); return d }
afterEach(() => { while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true }) })

const PNG = Buffer.from('89504e470d0a1a0a', 'hex')
const BRIEFS = ['plants', 'bill', 'recipes', 'clinic', 'invoices', 'podcast', 'words'].flatMap((p) => ['small-phone', 'laptop'].flatMap((d) => ['home', 'f1', 'f2'].map((s) => `${p}.${d}.${s}`)))

/** A mock and its shot in a run; `failed` marks the shot failed, `ok: false` a failed draw. */
function put(dir: string, setting: string, brief: string, o: { failed?: boolean; ok?: boolean; chars?: number } = {}) {
  const [project, device, slot] = brief.split('.') as [string, string, 'home']
  const follow = slot === 'home' ? null : { name: 'next', line: 'the next mock', label: 'Next', action: '@next: the next mock' }
  const m: Mock = { setting, project, device, slot, brief: follow, ok: o.ok ?? true, reply: '', html: '', chars: o.chars ?? 100, firstChunkMs: 1, totalMs: 1, late: false, costUsd: 0.001, servedModel: null, at: '' }
  mkdirSync(join(dir, 'mocks', setting), { recursive: true })
  mkdirSync(join(dir, 'shots', setting), { recursive: true })
  writeFileSync(join(dir, 'mocks', setting, `${brief}.json`), JSON.stringify(m))
  writeFileSync(join(dir, 'shots', setting, `${brief}.json`), JSON.stringify({ scriptErrors: [], overflowX: 0, cutOffText: 0, pageHeight: 500, cut: false, failed: !!o.failed, why: o.failed ? 'script error' : null }))
  for (const w of ['first', 'page']) writeFileSync(join(dir, 'shots', setting, `${brief}.${w}.png`), PNG)
}

const okReply = (content: string, finish = 'stop', cost = 0.01) =>
  new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason: finish }], usage: { cost } }), { status: 200 })
const GOOD = (v: 'A' | 'B' | 'same') => `1: ${v}\n2: ${v}\n3: ${v}\n4: ${v}\n5: ${v}\nverdict: ${v}\nwhy: x.`
const vote = (judge: string, p: Pair, verdict: Vote['verdict']): Vote =>
  ({ id: voteId(p, judge), judge, brief: p.brief, a: p.a, b: p.b, swap: p.swap, ...(p.planted ? { planted: p.planted } : {}), marks: [], verdict, why: '', usd: 0, ms: 0, at: '' })

describe('2. planted pairs only where their mocks stand', () => {
  test('a failed _half shot keeps that brief out of every kind; a _half never written keeps it out of _half only', () => {
    const dir = temp()
    for (const b of BRIEFS) for (const s of PLANTED) {
      if (s === '_half' && b.startsWith('bill.')) continue // too little text could go: never written
      put(dir, s, b, { failed: s === '_half' && b.startsWith('plants.') })
    }
    const by = plantableBriefs(dir)
    expect(by.same.some((b) => b.startsWith('plants.'))).toBe(false)
    expect(by.same.some((b) => b.startsWith('bill.'))).toBe(true)
    expect(by.half.some((b) => b.startsWith('bill.') || b.startsWith('plants.'))).toBe(false)
    expect(by.half.length).toBe(30)
    const pairs = plantedPairs(by)
    expect(pairs.length).toBe(40)
    for (const k of ['same', 'half', 'items', 'padded'] as PlantKind[]) {
      const of = pairs.filter((p) => p.planted === k)
      expect(of.length).toBe(10)
      expect(new Set(of.map((p) => p.brief)).size).toBe(10)
      expect(of.every((p) => by[k].includes(p.brief))).toBe(true)
      if (k !== 'same') expect(of.filter((p) => p.a === '_orig').length).toBe(5)
    }
  })

  test('with fewer briefs than ten a kind, a kind walks round them; every pair still has its kind', () => {
    const few = BRIEFS.slice(0, 6)
    const pairs = plantedPairs({ same: few, half: few.slice(0, 3), items: few, padded: few })
    expect(pairs.length).toBe(40)
    expect(pairs.filter((p) => p.planted === 'half').every((p) => few.slice(0, 3).includes(p.brief))).toBe(true)
  })

  test('the pass is 36 right of the full 40: a format failure or a pair never asked is wrong', () => {
    const pairs = plantedPairs(BRIEFS)
    const right = (p: Pair) => (p.planted === 'same' ? 'same' : p.a === '_orig' ? 'A' : 'B') as Vote['verdict']
    // The pilot's case: 33 right of 34 asked, six never asked.
    const pilot = pairs.slice(0, 34).map((p, i) => vote('j', p, i === 0 ? 'same' === right(p) ? 'A' : 'same' : right(p)))
    expect(plantedScore(pilot)).toMatchObject({ right: 33, of: 40, asked: 34, pass: false })
    const fine = pairs.map((p, i) => vote('j', p, i < 2 ? null : i < 4 ? (right(p) === 'same' ? 'A' : 'same') : right(p)))
    expect(plantedScore(fine)).toMatchObject({ right: 36, errors: 2, pass: true })
    const oneMore = fine.map((v, i) => (i === 4 ? { ...v, verdict: null } : v))
    expect(plantedScore(oneMore).pass).toBe(false)
    // Votes on pairs no longer planted are not counted.
    expect(plantedScore(fine, new Set(fine.slice(0, 10).map((v) => v.id))).asked).toBe(10)
  })
})

describe('3. failed-mock losses come from the pairs really asked', () => {
  test('voteAll writes every pair it asks or decides by a failed mock; the failed one gets no call', async () => {
    const dir = temp()
    put(dir, 'x', 'plants.small-phone.home'); put(dir, 'y', 'plants.small-phone.home', { failed: true }); put(dir, 'z', 'plants.small-phone.home')
    const pairs: Pair[] = [{ brief: 'plants.small-phone.home', a: 'x', b: 'y', swap: false }, { brief: 'plants.small-phone.home', a: 'x', b: 'z', swap: false }]
    let calls = 0
    const fake = (async () => { calls++; return okReply(GOOD('A')) }) as unknown as typeof fetch
    const r = await voteAll(dir, JUDGES.sonnet!, pairs, { fetch: fake, apiKey: 'k', log: () => {} })
    expect(calls).toBe(1)
    expect(r).toMatchObject({ done: 1, failedMock: 1 })
    expect(readAsked(dir, 'sonnet').map((p) => `${p.a}${p.b}`).sort()).toEqual(['xy', 'xz'])
    // Asked again: nothing is called, nothing is written twice.
    await voteAll(dir, JUDGES.sonnet!, pairs, { fetch: fake, apiKey: 'k', log: () => {} })
    expect(calls).toBe(1)
    expect(readAsked(dir, 'sonnet').length).toBe(2)
  })

  test('a judge\'s games are only on the pairs it was asked; rate() never rebuilds a pairing', () => {
    const dir = temp()
    const b = 'plants.small-phone.home'
    put(dir, 'x', b); put(dir, 'y', b, { failed: true }); put(dir, 'z', b)
    const xy = { brief: b, a: 'x', b: 'y', swap: false }, xz = { brief: b, a: 'x', b: 'z', swap: false }
    mkdirSync(join(dir, 'asked'), { recursive: true }); mkdirSync(join(dir, 'votes'), { recursive: true })
    writeFileSync(join(dir, 'asked', 'sonnet.jsonl'), [xy, xz].map((p) => JSON.stringify(p)).join('\n') + '\n')
    writeFileSync(join(dir, 'votes', 'sonnet.jsonl'), JSON.stringify(vote('sonnet', xz, 'A')) + '\n')
    writeFileSync(join(dir, 'asked', 'sol.jsonl'), JSON.stringify(xz) + '\n')
    writeFileSync(join(dir, 'votes', 'sol.jsonl'), JSON.stringify(vote('sol', xz, 'A')) + '\n')
    const r = rate(dir, { refits: 20 })
    expect(r.pairs).toEqual({ sonnet: 2, sol: 1 })
    // Sonnet: x beat y (failed) and z. Sol: x beat z only; y played nothing.
    expect(r.ratings.design.sonnet!.ratings.y!.games).toBe(1)
    expect(r.ratings.design.sol!.ratings.y!.games).toBe(0)
    expect(r.ratings.designOnly.sonnet!.ratings.y!.games).toBe(0)
    const sonnetGames = gamesFor('design', askedPairs(readAsked(dir, 'sonnet'), outcomes(readVotes(dir, 'sonnet')), ['x', 'y', 'z']), outcomes(readVotes(dir, 'sonnet')), (s) => ({ failed: s === 'y' ? 'x' : null, late: false }))
    expect(sonnetGames.map((g) => g.winner)).toEqual(['x', 'x'])
  })
})

describe('4. round 2 adds only the new settings\' pairs', () => {
  test('every asked pair is kept, no old pair comes again, each new setting meets four per brief', () => {
    const dir = temp()
    const old = ['a', 'b', 'c', 'd', 'e', 'f'], added = ['g', 'h']
    const briefs = BRIEFS.slice(0, 6)
    for (const s of [...old, ...added]) for (const b of briefs) put(dir, s, b)
    const round1 = roundPairs(briefs, old, 4)
    mkdirSync(join(dir, 'asked'), { recursive: true })
    writeFileSync(join(dir, 'asked', 'sonnet.jsonl'), round1.map((p) => JSON.stringify(p)).join('\n') + '\n')
    // Finishing round 1 gives the same pairs again.
    expect(roundPairsFor(dir, old, ['sonnet'], 4)).toEqual(round1)
    const round2 = roundPairsFor(dir, [...old, ...added], ['sonnet', 'hydrogen'], 4)
    const key = (p: Pair) => `${p.brief}|${p.a}|${p.b}|${p.swap}`
    expect(new Set(round2.map(key))).toEqual(new Set([...round1, ...addedPairs(briefs, [...old, ...added], round1, 4)].map(key)))
    for (const p of round1) expect(round2.map(key)).toContain(key(p))
    const fresh = round2.slice(round1.length)
    expect(fresh.length).toBeGreaterThan(0)
    expect(fresh.every((p) => added.includes(p.a) || added.includes(p.b))).toBe(true)
    const oldKeys = new Set(round1.map((p) => pairKey(p.brief, p.a, p.b)))
    expect(fresh.filter((p) => !p.swap).every((p) => !oldKeys.has(pairKey(p.brief, p.a, p.b)))).toBe(true)
    for (const b of briefs) for (const s of added) {
      const met = fresh.filter((p) => p.brief === b && !p.swap && (p.a === s || p.b === s))
      expect(met.length).toBe(4)
      expect(new Set(met.map((p) => pairKey(b, p.a, p.b))).size).toBe(4)
    }
  })
})

describe('5. a tie stays a tie', () => {
  test('b and c always tie while a beats both: equal ratings, and nobody is better than the other', () => {
    const games: Game[] = []
    for (const p of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']) for (let k = 0; k < 8; k++) {
      const brief = `${p}.small-phone.home`
      games.push({ brief, x: 'a', y: 'b', winner: 'a' }, { brief, x: 'a', y: 'c', winner: 'a' }, { brief, x: 'b', y: 'c', winner: 'same' })
    }
    const f = fit(['a', 'b', 'c'], games)
    expect(Math.abs(f.b! - f.c!)).toBeLessThan(1e-4)
    expect(f.a!).toBeGreaterThan(f.b! + 100)
    const r = rateWithSpread(['a', 'b', 'c'], games, 200)
    expect(r.better).toContainEqual(['a', 'b'])
    expect(r.better).not.toContainEqual(['b', 'c'])
    expect(r.better).not.toContainEqual(['c', 'b'])
  })
})

describe('7, 8, 11. the judge call and the run', () => {
  test('a reply cut by its token limit is asked again with double the tokens; hydrogen starts at 3,000', async () => {
    const dir = temp()
    for (const s of ['x', 'y']) put(dir, s, 'plants.small-phone.home')
    const bodies: any[] = []
    const replies = [okReply('1: A\n2:', 'length'), okReply(GOOD('B'))]
    const fake = (async (_: string, init: RequestInit) => { bodies.push(JSON.parse(String(init.body))); return replies.shift()! }) as unknown as typeof fetch
    const v = await judgePair(dir, JUDGES.hydrogen!, { brief: 'plants.small-phone.home', a: 'x', b: 'y', swap: false }, { fetch: fake, apiKey: 'k' })
    expect(v.verdict).toBe('B')
    expect(bodies.map((b) => b.max_tokens)).toEqual([3000, 6000])
    expect(JUDGES.sonnet!.maxTokens).toBe(1000)
  })

  test('--at-once: one count for all, or per judge', () => {
    expect(atOnceFor(undefined, 'sonnet')).toBe(10)
    expect(atOnceFor('4', 'sonnet')).toBe(4)
    expect(atOnceFor('sonnet=10,hydrogen=24', 'hydrogen')).toBe(24)
    expect(atOnceFor('sonnet=10,hydrogen=24', 'sol')).toBe(10)
    expect(atOnceFor('6,hydrogen=24', 'sol')).toBe(6)
    expect(() => atOnceFor('hydrogen=lots', 'hydrogen')).toThrow('not a count')
  })

  test('a vote stored as an error is asked again and superseded; an error never counts as same', async () => {
    const dir = temp()
    for (const s of ['x', 'y']) put(dir, s, 'plants.small-phone.home')
    const p: Pair = { brief: 'plants.small-phone.home', a: 'x', b: 'y', swap: false }
    mkdirSync(join(dir, 'votes'), { recursive: true })
    writeFileSync(join(dir, 'votes', 'sonnet.jsonl'), JSON.stringify({ ...vote('sonnet', p, null), error: 'no seven lines' }) + '\n')
    expect(outcomes(readVotes(dir, 'sonnet')).size).toBe(0)
    let calls = 0
    const fake = (async () => { calls++; return okReply(GOOD('A')) }) as unknown as typeof fetch
    await voteAll(dir, JUDGES.sonnet!, [p], { fetch: fake, apiKey: 'k', log: () => {} })
    expect(calls).toBe(1)
    expect(readVotes(dir, 'sonnet')).toHaveLength(1)
    expect(readVotes(dir, 'sonnet')[0]!.verdict).toBe('A')
    expect(outcomes(readVotes(dir, 'sonnet')).get(pairKey(p.brief, 'x', 'y'))!.winner).toBe('x')
  })
})

describe('outside: votes where the judge is neither side\'s family', () => {
  const SETTINGS = ['haiku', 'sonnet', 'luna', 'sol62', 'hydrogen', 'flash'] // claude, claude, gpt, gpt, gemini, gemini
  const STRENGTH: Record<string, number> = { haiku: 1, sonnet: 3, luna: 2, sol62: 4, hydrogen: 1.5, flash: 2.5 }
  const FAM: Record<string, string> = { haiku: 'claude', sonnet: 'claude', luna: 'gpt', sol62: 'gpt', hydrogen: 'gemini', flash: 'gemini' }

  /** A run where all three judges vote by the same strengths; sonnet for its own family whenever it can if `biased`. */
  function run(biased: boolean) {
    const dir = temp()
    const briefs = BRIEFS.slice(0, 12)
    for (const s of SETTINGS) for (const b of briefs) put(dir, s, b)
    const pairs = roundPairs(briefs, SETTINGS, 5, 'fam')
    mkdirSync(join(dir, 'asked'), { recursive: true }); mkdirSync(join(dir, 'votes'), { recursive: true })
    for (const j of ['sonnet', 'sol', 'hydrogen']) {
      let n = 0
      const lines = pairs.map((p) => {
        const r = (n++ * 0.6180339887) % 1 // the same draws for every judge, and for both runs
        const pa = STRENGTH[p.a]! / (STRENGTH[p.a]! + STRENGTH[p.b]!)
        let v: 'A' | 'B' = r < pa ? 'A' : 'B'
        if (biased && j === 'sonnet' && (FAM[p.a] === 'claude') !== (FAM[p.b] === 'claude')) v = FAM[p.a] === 'claude' ? 'A' : 'B'
        return JSON.stringify(vote(j, p, v))
      })
      writeFileSync(join(dir, 'votes', `${j}.jsonl`), lines.join('\n') + '\n')
      writeFileSync(join(dir, 'asked', `${j}.jsonl`), pairs.map((p) => JSON.stringify(p)).join('\n') + '\n')
    }
    return rate(dir, { refits: 30 })
  }

  test('a judge that always votes for its family moves design and leaves outside unmoved', () => {
    const honest = run(false), biased = run(true)
    const claude = (r: ReturnType<typeof rate>, k: 'design' | 'outside') => r.ratings[k].pooled!.ratings.haiku!.rating + r.ratings[k].pooled!.ratings.sonnet!.rating
    expect(claude(biased, 'design')).toBeGreaterThan(claude(honest, 'design') + 20)
    expect(biased.ratings.outside.pooled).toEqual(honest.ratings.outside.pooled)
    // Sonnet's own Outside rating has no claude pair in it at all.
    expect(biased.ratings.outside.sonnet!.ratings.haiku!.games).toBe(0)
    expect(biased.ownFamily.sonnet).toMatchObject({ family: 'claude', settings: ['haiku', 'sonnet'], votesOwn: 1 })
    expect(biased.ownFamily.sonnet!.othersVoteOwn!).toBeLessThan(0.8)
    expect(biased.ownFamily.sonnet!.ratingGap!).toBeGreaterThan(50)
    expect(Math.abs(honest.ownFamily.sonnet!.ratingGap!)).toBeLessThan(5)
    expect(honest.ownFamily.sonnet!.votesOwn).toBe(honest.ownFamily.sonnet!.othersVoteOwn)
  })
})
