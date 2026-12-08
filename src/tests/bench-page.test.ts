// The design benchmark's pages (src/scripts/bench/page.ts) on made-up runs: they render with 2 settings or 14, a
// missing judge, ratings.json missing or missing sections, and escape the judges' words. No network.

import { afterEach, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chartSvg, heatHtml, pages, personPairs, resultHtml, splits } from '../scripts/bench/page.ts'
import { outcomes, readVotes, roundPairs, rng, voteId, type Mock, type Vote } from '../scripts/bench/pairs.ts'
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
  mkdirSync(join(dir, 'asked'), { recursive: true })
  const pairs = roundPairs(briefs, settings, 6, 'bench')
  for (const j of judges) {
    const lines = pairs.map((p, i): Vote => {
      const v = (['A', 'B', 'same'] as const)[Math.floor(r() * 3)]!
      return { id: voteId(p, j), judge: j, ...p, marks: [v, v, 'A', 'B', 'same'], verdict: v, why: i === 0 ? evil : `reason ${i}`, usd: 0.01, ms: 900, at: '2026-12-08T18:10:00Z' }
    })
    // An error vote superseded by a later line with the same id: only the later one counts.
    lines.unshift({ ...lines[1]!, verdict: null, marks: [], why: '', error: 'did not parse' })
    lines.push({ id: 'p|_orig|_half|' + j, judge: j, brief: 'plants.laptop.home', a: '_orig', b: '_half', swap: false, planted: 'half', marks: [], verdict: 'A', why: 'planted', usd: 0.01, ms: 1, at: '' })
    writeFileSync(join(dir, 'votes', `${j}.jsonl`), lines.map((l) => JSON.stringify(l)).join('\n') + '\n')
    writeFileSync(join(dir, 'asked', `${j}.jsonl`), pairs.map((p) => JSON.stringify(p)).join('\n') + '\n')
  }
  return dir
}

const EVIL = '<script>alert("x")</script> & <img src=x onerror=alert(1)>'

describe('the pages', () => {
  test('render from a tiny run with rate.ts output, and escape a why', () => {
    const dir = madeUpRun(['haiku', 'luna'], ['sonnet', 'hydrogen'], EVIL)
    writeFileSync(join(dir, 'ratings.json'), JSON.stringify(rate(dir, { refits: 20 })))
    writeFileSync(join(dir, 'notes.md'), '# Notes\n\n- Round 1 is <b>partial</b>.\n\n- Sol is slow.\n')
    const out = pages(dir)
    expect(out['result.html']).toContain('Read this first')
    expect(out['result.html']).toContain('<li>Round 1 is &lt;b&gt;partial&lt;/b&gt;.</li><li>Sol is slow.</li>')
    expect(out['result.html']).toContain('By project')
    expect(out['result.html']).toContain('<th>Outside</th>')
    expect(out['result.html']).toContain('Does a judge favour its own family?')
    expect(out['result.html']).toContain('Outside, all judges pooled')
    expect(out['result.html']).toContain('pairs asked: sonnet 8, hydrogen 8')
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
    const { ratings: _r, stats: _s, agreement: _a, ownFamily: _o, ...rest } = full
    writeFileSync(join(dir, 'ratings.json'), JSON.stringify({ ...rest, ratings: { design: full.ratings.design } }))
    const out = pages(dir)
    expect(out['result.html']).toContain('s13')
    expect(out['result.html']).not.toContain('Does a judge favour its own family?')
    expect(out['vote.html']).toContain('"judges":["sonnet"]')
  })

  test('the table sorts by pooled Outside when there is one, else by Design; the chart gets the hollow dot', () => {
    const rated = (o: Record<string, number>) => ({ ratings: Object.fromEntries(Object.entries(o).map(([s, x]) => [s, { rating: x, lo: x - 10, hi: x + 10, games: 4 }])), better: [] })
    const base = {
      settings: ['a', 'b'], judges: [],
      stats: { a: { doneMs: { median: 4000, p90: 5000 }, firstMs: { median: 1, p90: 1 } }, b: { doneMs: { median: 8000, p90: 9000 }, firstMs: { median: 1, p90: 1 } } },
    }
    const order = (r: object) => { const h = resultHtml('/nowhere', r as never, [], {}, []); return h.indexOf('<b>a</b>') < h.indexOf('<b>b</b>') ? 'ab' : 'ba' }
    expect(order({ ...base, ratings: { design: { pooled: rated({ a: 1100, b: 900 }) } } })).toBe('ab')
    const both = { ...base, ratings: { design: { pooled: rated({ a: 1100, b: 900 }) }, outside: { pooled: rated({ a: 950, b: 1050 }) } } }
    expect(order(both)).toBe('ba')
    expect(chartSvg(both as never, ['b', 'a'])).toContain('stroke="#c60"')
    expect(chartSvg({ ...base, ratings: { design: { pooled: rated({ a: 1100, b: 900 }) } } } as never, ['a', 'b'])).not.toContain('#c60')
  })

  test('render with no ratings.json at all', () => {
    const dir = madeUpRun(['haiku', 'luna'], ['sonnet'])
    expect(() => pages(dir)).not.toThrow()
    expect(pages(dir)['result.html']).toContain('no ratings.json yet')
  })

  test('three judges: the splits per pair, and the three-way table on the page', () => {
    const dir = madeUpRun(['haiku', 'luna', 'sol62'], ['sonnet', 'sol', 'hydrogen'])
    const votes = { sonnet: readVotes(dir, 'sonnet'), sol: readVotes(dir, 'sol'), hydrogen: readVotes(dir, 'hydrogen') }
    const sp = splits(['sonnet', 'sol', 'hydrogen'], votes)
    expect([...sp.keys()].every((k) => ['3-0', '2-1', '1-1-1'].includes(k))).toBe(true)
    expect([...sp.values()].reduce((a, b) => a + b, 0)).toBe(outcomes(votes.sonnet.filter((v) => !v.planted)).size)
    expect(pages(dir)['result.html']).toContain('All 3 judges together')
  })

  test('the heat table: a share of wins per setting and group, ties half', () => {
    const games = [
      { brief: 'plants.laptop.home', x: 'a', y: 'b', winner: 'a' },
      { brief: 'plants.laptop.f1', x: 'a', y: 'b', winner: 'same' },
      { brief: 'bill.laptop.home', x: 'a', y: 'b', winner: 'b' },
    ]
    const html = heatHtml(['a', 'b'], games, (b) => b.split('.')[0]!, [['plants', 'Plant care'], ['bill', 'Split a bill']])
    const row = (s: string) => [...html.split(`<b>${s}</b>`)[1]!.split('</tr>')[0]!.matchAll(/>(\d+%)</g)].map((m) => m[1])
    expect(row('a')).toEqual(['75%', '0%', '50%'])
    expect(row('b')).toEqual(['25%', '100%', '50%'])
  })

  test('the person gets at most 40 pairs every judge voted on, the same each time, spread across settings', () => {
    const fourteen = Array.from({ length: 14 }, (_, i) => `s${i}`)
    const judges = ['sonnet', 'sol', 'hydrogen']
    const dir = madeUpRun(fourteen, judges)
    const votes = { sonnet: readVotes(dir, 'sonnet'), sol: readVotes(dir, 'sol'), hydrogen: readVotes(dir, 'hydrogen') }
    const picked = personPairs(dir, judges, votes)
    expect(picked.length).toBe(40)
    expect(personPairs(dir, judges, votes)).toEqual(picked)
    expect(new Set(picked.map((p) => p.id)).size).toBe(40)
    for (const p of picked) for (const j of judges) expect(p.judges[j]).toBeTruthy()
    // A pair one judge has not voted on is never picked.
    const fewer = { ...votes, sol: votes.sol.filter((v) => !picked.slice(0, 5).some((p) => p.brief === v.brief && [v.a, v.b].sort().join() === [p.a, p.b].sort().join())) }
    for (const p of personPairs(dir, judges, fewer)) expect(p.judges.sol).toBeTruthy()
    const seen = new Map<string, number>()
    for (const p of picked) for (const s of [p.a, p.b]) seen.set(s, (seen.get(s) ?? 0) + 1)
    expect(seen.size).toBe(14)
    expect(new Set(picked.map((p) => p.brief.split('.').slice(0, 2).join('.'))).size).toBe(4)
  })
})
