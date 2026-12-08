// The design benchmark's pages (src/scripts/bench/page.ts) on made-up runs: they render with 2 settings or 14, a
// missing judge, ratings.json missing or missing sections, and escape the judges' words. No network.

import { afterEach, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pages, personPairs } from '../scripts/bench/page.ts'
import { readVotes, roundPairs, rng, voteId, type Mock, type Vote } from '../scripts/bench/pairs.ts'
import { rate } from '../scripts/bench/rate.ts'

const dirs: string[] = []
afterEach(() => { while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true }) })

/** A made-up run: mocks for each setting, votes from the judges given, the why of the first vote `evil`. */
function madeUpRun(settings: string[], judges: string[], evil = 'fine') {
  const dir = mkdtempSync(join(tmpdir(), 'bench-page-')); dirs.push(dir)
  const briefs = ['plants', 'bill'].flatMap((p) => ['small-phone', 'laptop'].flatMap((d) => ['home', 'f1'].map((s) => `${p}.${d}.${s}`)))
  const r = rng('made-up')
  for (const s of settings) {
    mkdirSync(join(dir, 'mocks', s), { recursive: true })
    for (const b of briefs) {
      const [project, device, slot] = b.split('.') as [string, string, 'home' | 'f1']
      const m: Mock = {
        setting: s, project, device, slot, brief: slot === 'home' ? null : { name: 'Detail', line: 'one <thing>', label: 'Open', action: 'open' },
        ok: r() > 0.05, reply: '', html: '', chars: 1000 + Math.floor(r() * 3000), firstChunkMs: 500 + r() * 2000, totalMs: 4000 + r() * 30000,
        late: false, costUsd: 0.002 + r() * 0.02, servedModel: `x/${s}-1`, at: '2026-12-08T18:00:00Z',
      }
      writeFileSync(join(dir, 'mocks', s, `${b}.json`), JSON.stringify(m))
    }
  }
  mkdirSync(join(dir, 'votes'), { recursive: true })
  for (const j of judges) {
    const lines = roundPairs(briefs, settings, 6, 'bench').map((p, i): Vote => {
      const v = (['A', 'B', 'same'] as const)[Math.floor(r() * 3)]!
      return { id: voteId(p, j), judge: j, ...p, marks: [v, v, 'A', 'B', 'same'], verdict: v, why: i === 0 ? evil : `reason ${i}`, usd: 0.01, ms: 900, at: '2026-12-08T18:10:00Z' }
    })
    lines.push({ id: 'p|_orig|_half|' + j, judge: j, brief: 'plants.laptop.home', a: '_orig', b: '_half', swap: false, planted: 'half', marks: [], verdict: 'A', why: 'planted', usd: 0.01, ms: 1, at: '' })
    writeFileSync(join(dir, 'votes', `${j}.jsonl`), lines.map((l) => JSON.stringify(l)).join('\n') + '\n')
  }
  return dir
}

const EVIL = '<script>alert("x")</script> & <img src=x onerror=alert(1)>'

describe('the pages', () => {
  test('render from a tiny run with rate.ts output, and escape a why', () => {
    const dir = madeUpRun(['haiku', 'luna'], ['sonnet', 'hydrogen'], EVIL)
    writeFileSync(join(dir, 'ratings.json'), JSON.stringify(rate(dir, { refits: 20 })))
    const out = pages(dir)
    expect(Object.keys(out).sort()).toEqual(['gallery-bill.html', 'gallery-plants.html', 'result.html', 'vote.html'])
    const all = Object.values(out).join('\n')
    expect(all).not.toContain('<script>alert')
    expect(all).not.toContain('<img src=x')
    expect(out['result.html']! + out['gallery-bill.html']! + out['gallery-plants.html']!).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp;')
    expect(out['result.html']).toContain('<svg')
    expect(out['result.html']).toContain('Luna and Sol ran without their paid speed tiers')
    expect(out['gallery-plants.html']).toContain('shots/haiku/plants.')
    // The embedded votes cannot close their script tag.
    expect(out['vote.html']!.match(/<\/script>/g)!.length).toBe(2)
  })

  test('render with 14 settings, one judge missing its votes, and ratings.json missing sections', () => {
    const fourteen = Array.from({ length: 14 }, (_, i) => `s${i}`)
    const dir = madeUpRun(fourteen, ['sonnet'])
    const full = rate(dir, { refits: 20, judges: ['sonnet', 'hydrogen'] })
    const { ratings: _r, stats: _s, agreement: _a, ...rest } = full
    writeFileSync(join(dir, 'ratings.json'), JSON.stringify({ ...rest, ratings: { design: full.ratings.design } }))
    const out = pages(dir)
    expect(out['result.html']).toContain('s13')
    expect(out['vote.html']).toContain('"judges":["sonnet"]')
  })

  test('render with no ratings.json at all', () => {
    const dir = madeUpRun(['haiku', 'luna'], ['sonnet'])
    expect(() => pages(dir)).not.toThrow()
    expect(pages(dir)['result.html']).toContain('no ratings.json yet')
  })

  test('the person gets at most 40 pairs both judges voted on, the same each time, spread across settings', () => {
    const fourteen = Array.from({ length: 14 }, (_, i) => `s${i}`)
    const dir = madeUpRun(fourteen, ['sonnet', 'hydrogen'])
    const votes = { sonnet: readVotes(dir, 'sonnet'), hydrogen: readVotes(dir, 'hydrogen') }
    const picked = personPairs(dir, ['sonnet', 'hydrogen'], votes)
    expect(picked.length).toBe(40)
    expect(personPairs(dir, ['sonnet', 'hydrogen'], votes)).toEqual(picked)
    expect(new Set(picked.map((p) => p.id)).size).toBe(40)
    for (const p of picked) { expect(p.judges.sonnet).toBeTruthy(); expect(p.judges.hydrogen).toBeTruthy() }
    const seen = new Map<string, number>()
    for (const p of picked) for (const s of [p.a, p.b]) seen.set(s, (seen.get(s) ?? 0) + 1)
    expect(seen.size).toBe(14)
    expect(new Set(picked.map((p) => p.brief.split('.').slice(0, 2).join('.'))).size).toBe(4)
  })
})
