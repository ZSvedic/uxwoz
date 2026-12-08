// The design benchmark's vote and rate scripts (src/scripts/bench/): pairing, planted pairs, parsing, the ledger's
// stops, the damage functions, the fit, and one judge call through a fake fetch. No network.

import { afterEach, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { instructions, judgePair, JUDGES, parseReply } from '../scripts/bench/judge.ts'
import { outcomes, pairKey, plantedPairs, plantedRight, rng, roundPairs, type Mock, type Vote } from '../scripts/bench/pairs.ts'
import { halfParts, itemLabels, padded, partsOf, recordedMocks, textLength } from '../scripts/bench/plant.ts'
import { fit, gamesFor, rateWithSpread, type Game } from '../scripts/bench/rate.ts'
import { Ledger, ledgerTotal, SpendStop, takeLock } from '../scripts/bench/spend.ts'
import { refereePairs } from '../scripts/bench/vote.ts'
import { loadRecordings } from '../packages/core/src/recordings.ts'

const dirs: string[] = []
const temp = () => { const d = mkdtempSync(join(tmpdir(), 'bench-')); dirs.push(d); return d }
afterEach(() => { while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true }) })

const TEN = ['haiku', 'haiku-6k', 'haiku-think', 'luna', 'sol61', 'sol62', 'hydrogen', 'sonnet', 'flash', 'ceiling']
const BRIEFS = ['plants', 'bill', 'recipes', 'clinic', 'invoices', 'podcast', 'words'].flatMap((p) => ['small-phone', 'laptop'].flatMap((d) => ['home', 'f1', 'f2'].map((s) => `${p}.${d}.${s}`)))

describe('pairing', () => {
  test('per brief every setting meets six others, once each; the same seed gives the same pairs', () => {
    const pairs = roundPairs(BRIEFS, TEN, 6, 'seed')
    expect(roundPairs(BRIEFS, TEN, 6, 'seed')).toEqual(pairs)
    expect(roundPairs(BRIEFS, TEN, 6, 'other')).not.toEqual(pairs)
    for (const brief of BRIEFS) {
      const first = pairs.filter((p) => p.brief === brief && !p.swap)
      expect(first.length).toBe(30)
      expect(new Set(first.map((p) => pairKey(brief, p.a, p.b))).size).toBe(30)
      for (const s of TEN) expect(first.filter((p) => p.a === s || p.b === s).length).toBe(6)
    }
    const plain = pairs.filter((p) => !p.swap), swapped = pairs.filter((p) => p.swap)
    expect(swapped.length / plain.length).toBeGreaterThan(0.12)
    expect(swapped.length / plain.length).toBeLessThan(0.28)
    for (const s of swapped) expect(plain.some((p) => p.brief === s.brief && p.a === s.b && p.b === s.a)).toBe(true)
    // Sides are mixed: no setting is always A.
    for (const s of TEN) expect(plain.filter((p) => p.a === s).length).toBeGreaterThan(plain.filter((p) => p.a === s || p.b === s).length * 0.3)
  })

  test('fewer settings than opponents: every pair; odd opponents on an even ring', () => {
    expect(roundPairs(['x.small-phone.home'], ['a', 'b', 'c'], 6).filter((p) => !p.swap).length).toBe(3)
    const five = roundPairs(['x.small-phone.home'], TEN, 5).filter((p) => !p.swap)
    for (const s of TEN) expect(five.filter((p) => p.a === s || p.b === s).length).toBe(5)
  })

  test('the 40 planted pairs: ten of each kind, the original first on half the damaged ones', () => {
    const pairs = plantedPairs(BRIEFS)
    expect(pairs.length).toBe(40)
    expect(new Set(pairs.map((p) => p.brief)).size).toBe(40)
    for (const k of ['same', 'half', 'items', 'padded'] as const) {
      const of = pairs.filter((p) => p.planted === k)
      expect(of.length).toBe(10)
      if (k === 'same') expect(of.every((p) => p.a === '_orig' && p.b === '_orig')).toBe(true)
      else expect(of.filter((p) => p.a === '_orig').length).toBe(5)
    }
    expect(plantedRight({ a: '_orig', b: '_orig', planted: 'same', verdict: 'same' })).toBe(true)
    expect(plantedRight({ a: '_orig', b: '_orig', planted: 'same', verdict: 'A' })).toBe(false)
    expect(plantedRight({ a: '_half', b: '_orig', planted: 'half', verdict: 'B' })).toBe(true)
    expect(plantedRight({ a: '_half', b: '_orig', planted: 'half', verdict: 'same' })).toBe(false)
    expect(plantedRight({ a: '_orig', b: '_padded', planted: 'padded', verdict: 'same' })).toBe(true)
    expect(plantedRight({ a: '_orig', b: '_padded', planted: 'padded', verdict: 'B' })).toBe(false)
    expect(plantedRight({ a: '_orig', b: '_items', planted: 'items', verdict: null })).toBe(false)
  })
})

describe('parsing', () => {
  test('the seven lines, with markdown and a fence forgiven', () => {
    expect(parseReply('1: A\n2: B\n3: same\n4: A\n5: A\nverdict: A\nwhy: A shows the watering day.')).toEqual({ marks: ['A', 'B', 'same', 'A', 'A'], verdict: 'A', why: 'A shows the watering day.' })
    expect(parseReply('```\n**1:** b\n2: B\n3: B\n4: Same\n5: B\n**Verdict:** B\nWhy: B keeps the main task first.\n```')?.verdict).toBe('B')
  })
  test('a missing or unreadable line is no reply', () => {
    expect(parseReply('1: A\n2: B\n3: same\n4: A\nverdict: A\nwhy: x')).toBeNull()
    expect(parseReply('1: A\n2: B\n3: same\n4: A\n5: maybe\nverdict: A\nwhy: x')).toBeNull()
    expect(parseReply('1: A\n2: B\n3: same\n4: A\n5: A\nverdict: A')).toBeNull()
    expect(parseReply('')).toBeNull()
  })
  test('the instructions, byte for byte: Home on a phone, and a follow-up on a laptop with picture H', () => {
    const head = (device: string) => `You are a senior product designer comparing two low-fidelity wireframes, A and B, drawn for the same brief.

Product: P
Device: ${device}. For each side you get two pictures: the first view, then the scrolling page with a line where the first view ends. The line marks only where the first view ends; content just below it is one short scroll away.
`
    const tail = `

Both sides use one fixed sketch theme: handwriting font, black ink on cream paper, wobbly borders, all colours turned grey. Blue controls open another mock; black controls act within this one. The theme is identical by design: do not judge font, colour, neatness or polish. Judge only the design decisions.

Compare on five points; earlier points weigh more.
1. Job: the parts this mock needs are there, and its main task is reachable in the first view.
2. Hierarchy: the most important thing reads first, one main action stands out, related things sit together.
3. Device and components: layout and controls suit this device, and each input uses a fitting control.
4. Content: believable data and labels a real product would use, as dense as the task needs.
5. Ways on: the controls a person expects to lead elsewhere are blue; nothing important is a dead end.

More is not better. A longer page, more sections, more components or more text earn nothing unless they serve the job; a short page that does the job clearly beats a long one that buries it. Which side comes first means nothing.

Answer "same" only if you can name no difference a designer would act on. The verdict weighs the points in order; it need not follow their count.

Reply with exactly these seven lines, nothing else:
1: A|B|same
2: A|B|same
3: A|B|same
4: A|B|same
5: A|B|same
verdict: A|B|same
why: one sentence naming the deciding difference`
    expect(instructions({ product: 'P', device: 'small-phone' })).toBe(`${head('a phone screen, 360 × 500 px')}This mock: Home, the first screen a person sees.${tail}`)
    expect(instructions({ product: 'P', device: 'laptop', follow: { name: 'schedule', line: 'the weekly schedule', label: 'Schedule' } })).toBe(`${head('a laptop browser window, 1280 × 560 px')}This mock: schedule, "the weekly schedule", opened from "Schedule" on Home, which is shown as picture H; judge point 1 against this line, not the whole product.
For point 5, also judge whether the parts it shares with Home (bars, names, labels) match H. A follow-up with no visible way back to Home has failed part of its job: count it under point 1. Under point 5, a blue control earns credit only where a person would expect to go elsewhere; a button that finishes this mock's own task, such as Save or Book, may be black.${tail}`)
  })

  test('a verdict word counts only before the line\'s end or punctuation; a point may carry its name', () => {
    const base = '1: A\n2: A\n3: A\n4: A\n5: B\n'
    expect(parseReply(`${base}verdict: a clear win for B\nwhy: x`)).toBeNull()
    expect(parseReply(`${base}verdict: B, clearly\nwhy: x`)?.verdict).toBe('B')
    expect(parseReply(`${base}verdict: Same.\nwhy: x`)?.verdict).toBe('same')
    expect(parseReply(`${base}verdict: B — it keeps the task first\nwhy: x`)?.verdict).toBe('B')
    expect(parseReply('1. Job: A\n2. Hierarchy: B\n3. Device and components: same\n4) Content: A\n5. Ways on: A\nverdict: A\nwhy: x')).toEqual({ marks: ['A', 'B', 'same', 'A', 'A'], verdict: 'A', why: 'x' })
    expect(parseReply(`1: a better list\n2: A\n3: A\n4: A\n5: B\nverdict: A\nwhy: x`)).toBeNull()
  })
})

describe('the ledger', () => {
  test('reserves before, settles after; a cost that never came keeps its reservation', async () => {
    const root = temp()
    const l = new Ledger({ root, run: 't', cap: 1, usage: async () => 201.45, log: () => {} })
    const a = await l.reserve('vote', 'sonnet', 0.3)
    expect(l.spent).toBeCloseTo(0.3)
    l.settle(a, 'vote', 'sonnet', 0.3, 0.01)
    expect(l.spent).toBeCloseTo(0.01)
    const b = await l.reserve('vote', 'sonnet', 0.3)
    l.settle(b, 'vote', 'sonnet', 0.3, null)
    await l.reserve('draw', 'haiku', 0.2) // never settled: a killed run
    const again = new Ledger({ root, run: 't', cap: 1, usage: async () => 201.45, log: () => {} })
    expect(again.spent).toBeCloseTo(0.51)
    expect(JSON.parse(readFileSync(join(root, 'baseline.json'), 'utf8')).usage).toBe(201.45)
  })

  test('stops at the cap of reserved plus spent', async () => {
    const l = new Ledger({ root: temp(), run: 't', cap: 0.5, usage: async () => 0, log: () => {} })
    await l.reserve('vote', 'x', 0.3)
    await expect(l.reserve('vote', 'x', 0.3)).rejects.toBeInstanceOf(SpendStop)
    await expect(l.reserve('vote', 'x', 0.01)).rejects.toBeInstanceOf(SpendStop)
  })

  test('stops when the key has spent the cap over the baseline, asked every n calls', async () => {
    const root = temp()
    writeFileSync(join(root, 'baseline.json'), JSON.stringify({ usage: 200 }))
    let usage = 200, asked = 0
    const l = new Ledger({ root, run: 't', cap: 115, every: 3, usage: async () => { asked++; return usage }, log: () => {} })
    for (let i = 0; i < 3; i++) await l.reserve('vote', 'x', 0.01)
    expect(asked).toBe(1)
    usage = 315
    await expect(l.reserve('vote', 'x', 0.01)).rejects.toBeInstanceOf(SpendStop)
    expect(asked).toBe(2)
    expect(l.stop).toContain('the key has spent')
  })

  test('ten calls at once ask the key once', async () => {
    let asked = 0
    const l = new Ledger({ root: temp(), run: 't', usage: async () => { asked++; await Bun.sleep(5); return 201.45 }, log: () => {} })
    await Promise.all(Array.from({ length: 10 }, () => l.reserve('vote', 'x', 0.01)))
    expect(asked).toBe(1)
  })

  test('draw.ts\'s lines, with no id, add reserved plus usd: a settlement takes its reservation back', () => {
    const line = (reserved: number, usd: number | null) => ({ at: '', run: '', what: 'draw' as const, who: 'h', reserved, usd })
    // Paid 0.02 of a 0.5 reservation; a second call's cost never came (0.5 kept); a third is still reserved (0.3).
    expect(ledgerTotal([line(0.5, null), line(-0.5, 0.02), line(0.5, null), line(0.3, null)])).toBeCloseTo(0.82)
    // The pilot's shape: many settled draws cost what they cost, not their reservations.
    const pilot = Array.from({ length: 40 }, () => [line(0.1, null), line(-0.1, 0.025)]).flat()
    expect(ledgerTotal(pilot)).toBeCloseTo(1)
  })

  test('one spending script at a time', () => {
    const root = temp()
    writeFileSync(join(root, 'spend.lock'), String(process.ppid))
    expect(() => takeLock(root)).toThrow('another bench script')
    writeFileSync(join(root, 'spend.lock'), '999999')
    const release = takeLock(root)
    expect(readFileSync(join(root, 'spend.lock'), 'utf8')).toBe(String(process.pid))
    release()
  })
})

describe('the damage', () => {
  const page = `<title>My plants</title>
<main>
  <h2>My plants</h2>
  <article><strong>Monstera</strong><p>Next watering: Today</p></article>
  <article><strong>Snake plant</strong><p>Next watering: Friday</p></article>
  <article><strong>Fig</strong><p>Next watering: Sunday</p></article>
  <button data-action="@add: add a plant">Add a plant</button>
  <nav><a data-action="back">Back</a></nav>
</main>
<script>document.title = 'x'</script>`

  test('the parts are main\'s children, looked for inside one wrapper', () => {
    expect(partsOf(page).map((p) => p.tag)).toEqual(['h2', 'article', 'article', 'article', 'button', 'nav'])
    expect(partsOf('<main><div class="w"><h1>T</h1><section>a</section><section>b</section></div></main>').map((p) => p.tag)).toEqual(['h1', 'section', 'section'])
  })

  test('half its text removed, the largest parts first; the title stays', () => {
    const h = halfParts(page)!
    expect(h).toContain('<h2>My plants</h2>')
    expect(h).not.toContain('Snake plant')
    expect(h).not.toContain('Monstera')
    expect(h).toContain('Fig')
    expect(h).toContain('<script>')
    const left = textLength(h.replace(/<title>[^<]*<\/title>/, '')), all = textLength(page.replace(/<title>[^<]*<\/title>/, ''))
    expect(1 - left / all).toBeGreaterThanOrEqual(0.4)
    expect(1 - left / all).toBeLessThanOrEqual(0.6)
  })

  test('a caption does not count like a list: when less than 40% of the text can go there is no _half', () => {
    const big = `<main><h2>Plants</h2><ul>${'<li>Monstera, water on Friday</li>'.repeat(10)}</ul><p><small>Updated today</small></p></main>`
    expect(halfParts(big)).toBeNull()
    expect(halfParts('<main><h2>Only a title</h2></main>')).toBeNull()
  })

  test('labels turned into Item 1, Item 2; scripts, the title and long texts kept', () => {
    const i = itemLabels(page)
    expect(i).toContain('<h2>Item 1</h2>')
    expect(i).toContain('<strong>Item 2</strong>')
    expect(i).toContain('<title>My plants</title>')
    expect(i).toContain("document.title = 'x'")
    expect(i).toContain('data-action="@add: add a plant"')
    expect(itemLabels('<p>12:30</p><p>This sentence is longer than forty characters in all, by far.</p>')).toBe('<p>12:30</p><p>This sentence is longer than forty characters in all, by far.</p>')
  })

  test('sections doubled, the bar once', () => {
    const p = padded(page)
    expect(p.match(/Monstera/g)!.length).toBe(2)
    expect(p.match(/Add a plant/g)!.length).toBe(2)
    expect(p.match(/<h2>/g)!.length).toBe(1)
    expect(p.match(/<nav>/g)!.length).toBe(1)
  })

  test('every recording gives Home and two follow-ups; each _half lost 40 to 60% of its text, or is not written', () => {
    let halves = 0, none = 0
    for (const rec of loadRecordings().values()) {
      const mocks = recordedMocks(rec)
      expect(mocks.map((m) => m.slot)).toEqual(['home', 'f1', 'f2'])
      for (const m of mocks) {
        const h = halfParts(m.html)
        if (h == null) none++
        else {
          halves++
          const lost = 1 - textLength(h) / textLength(m.html)
          // The title is not among the parts, so the page as a whole loses a little less than the parts do.
          expect(lost).toBeGreaterThan(0.3)
          expect(lost).toBeLessThanOrEqual(0.6)
        }
        expect(padded(m.html).length).toBeGreaterThan(m.html.length)
        expect(itemLabels(m.html)).toContain('Item 1')
      }
      expect(mocks[1]!.brief!.label).toBeTruthy()
      expect(mocks[1]!.brief!.line).toBeTruthy()
    }
    // Most briefs still get a _half pair.
    expect(halves).toBeGreaterThan(none)
  })
})

describe('the fit', () => {
  const S = ['a', 'b', 'c', 'd']
  const made = (strength: Record<string, number>, seed: string, sameShare = 0.2) => {
    const r = rng(seed), games: Game[] = []
    for (const p of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']) for (let k = 0; k < 6; k++) for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
      const x = S[i]!, y = S[j]!
      const pX = strength[x]! / (strength[x]! + strength[y]!)
      const u = r()
      games.push({ brief: `${p}.small-phone.home`, x, y, winner: u < sameShare ? 'same' : r() < pX ? x : y })
    }
    return games
  }

  test('a known order is recovered, with the better-than rule for wide gaps', () => {
    const games = made({ a: 8, b: 4, c: 2, d: 1 }, 'known')
    const f = fit(S, games)
    expect(f.a!).toBeGreaterThan(f.b!)
    expect(f.b!).toBeGreaterThan(f.c!)
    expect(f.c!).toBeGreaterThan(f.d!)
    const r = rateWithSpread(S, games, 200)
    expect(r.ratings.a!.lo).toBeLessThan(r.ratings.a!.rating)
    expect(r.ratings.a!.hi).toBeGreaterThan(r.ratings.a!.rating)
    expect(r.better).toContainEqual(['a', 'd'])
    expect(r.better).not.toContainEqual(['d', 'a'])
  })

  test('a set of ties rates every setting equal; nothing is better', () => {
    const games = made({ a: 1, b: 1, c: 1, d: 1 }, 'ties', 1)
    const f = fit(S, games)
    for (const s of S) expect(f[s]!).toBeCloseTo(1000, 6)
    expect(rateWithSpread(S, games, 50).better).toEqual([])
  })

  test('a setting that never wins gets a finite rating', () => {
    const f = fit(['a', 'b'], [{ brief: 'p.d.home', x: 'a', y: 'b', winner: 'a' }, { brief: 'p.d.home', x: 'a', y: 'b', winner: 'a' }])
    expect(Number.isFinite(f.b!)).toBe(true)
    expect(f.a!).toBeGreaterThan(f.b!)
  })

  test('a pair asked both ways is one vote; a flip is same; a failed mock loses; late loses only in 20 s', () => {
    const v = (a: string, b: string, verdict: 'A' | 'B' | 'same', swap = false): Vote =>
      ({ id: `${a}${b}${swap}`, judge: 'j', brief: 'p.d.home', a, b, swap, marks: [], verdict, why: '', usd: 0, ms: 0, at: '' })
    const o = outcomes([v('x', 'y', 'A'), v('y', 'x', 'B', true), v('x', 'z', 'A'), v('z', 'x', 'A', true)])
    expect(o.get(pairKey('p.d.home', 'x', 'y'))).toMatchObject({ winner: 'x', asked: 2, flipped: false })
    expect(o.get(pairKey('p.d.home', 'x', 'z'))).toMatchObject({ winner: 'same', asked: 2, flipped: true })
    const pairs = [{ brief: 'p.d.home', x: 'x', y: 'y' }, { brief: 'p.d.home', x: 'x', y: 'z' }]
    const state = (s: string) => ({ failed: s === 'y' ? 'refused' : null, late: s === 'x' })
    expect(gamesFor('design', pairs, o, state)).toEqual([{ ...pairs[0]!, winner: 'x' }, { ...pairs[1]!, winner: 'same' }])
    expect(gamesFor('designOnly', pairs, o, state)).toEqual([{ ...pairs[1]!, winner: 'same' }])
    expect(gamesFor('in20s', pairs, o, state)).toEqual([{ ...pairs[0]!, winner: 'same' }, { ...pairs[1]!, winner: 'z' }])
  })

  test('the referee gets the pairs the judges split on first', () => {
    const pairs = roundPairs(['p.d.home'], ['a', 'b', 'c', 'd'], 6).filter((p) => !p.swap)
    const v = (judge: string, a: string, b: string, verdict: 'A' | 'B'): Vote => ({ id: judge + a + b, judge, brief: 'p.d.home', a, b, swap: false, marks: [], verdict, why: '', usd: 0, ms: 0, at: '' })
    const [p0, p1] = [pairs[4]!, pairs[5]!]
    const one = [v('s', p0.a, p0.b, 'A'), v('s', p1.a, p1.b, 'A')], two = [v('h', p0.a, p0.b, 'B'), v('h', p1.a, p1.b, 'A')]
    const ref = refereePairs(pairs, one, two, 3)
    expect(ref.length).toBe(3)
    expect(ref[0]).toEqual(p0)
  })
})

describe('a judge call', () => {
  const PNG = Buffer.from('89504e470d0a1a0a', 'hex')
  const runDir = () => {
    const dir = temp()
    for (const s of ['x', 'y']) {
      mkdirSync(join(dir, 'mocks', s), { recursive: true })
      mkdirSync(join(dir, 'shots', s), { recursive: true })
      for (const slot of ['home', 'f1']) {
        const brief = slot === 'home' ? null : { name: 'schedule', line: 'the weekly watering schedule', label: 'Schedule', action: '@schedule: the weekly watering schedule' }
        const m: Mock = { setting: s, project: 'plants', device: 'small-phone', slot: slot as 'home', brief, ok: true, reply: '', html: '', chars: 1, firstChunkMs: 1, totalMs: 1, late: false, costUsd: 0, servedModel: null, at: '' }
        writeFileSync(join(dir, 'mocks', s, `plants.small-phone.${slot}.json`), JSON.stringify(m))
        for (const w of ['first', 'page']) writeFileSync(join(dir, 'shots', s, `plants.small-phone.${slot}.${w}.png`), PNG)
      }
    }
    mkdirSync(join(dir, 'shots', 'frozen'), { recursive: true })
    writeFileSync(join(dir, 'shots', 'frozen', 'plants.small-phone.home.first.png'), PNG)
    return dir
  }
  const reply = (content: string, cost = 0.004) => new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { cost } }), { status: 200 })
  const GOOD = '1: B\n2: B\n3: same\n4: B\n5: A\nverdict: B\nwhy: B puts the watering day first.'

  test('a follow-up: five pictures in order, the judge\'s settings, a reply that does not parse asked once more', async () => {
    const dir = runDir(), bodies: any[] = []
    const replies = [reply('I prefer B.'), reply(GOOD)]
    const fake = (async (url: string, init: RequestInit) => {
      expect(url).toBe('https://openrouter.ai/api/v1/chat/completions')
      bodies.push(JSON.parse(String(init.body)))
      return replies.shift()!
    }) as unknown as typeof fetch
    const ledger = new Ledger({ root: temp(), run: 't', usage: async () => 201.45, log: () => {} })
    const p = { brief: 'plants.small-phone.f1', a: 'x', b: 'y', swap: false }
    const vote = await judgePair(dir, JUDGES.sonnet!, p, { fetch: fake, apiKey: 'k', ledger })
    expect(vote).toMatchObject({ id: 'plants.small-phone.f1|x|y|sonnet|false', verdict: 'B', marks: ['B', 'B', 'same', 'B', 'A'], why: 'B puts the watering day first.' })
    expect(vote.usd).toBeCloseTo(0.008)
    expect(bodies.length).toBe(2)
    const b = bodies[0]
    expect(b).toMatchObject({ model: 'anthropic/claude-sonnet-5.5', max_tokens: 1000, reasoning: { effort: 'minimal' }, usage: { include: true }, provider: { order: ['anthropic'] } })
    const content = b.messages[0].content
    expect(content[0].text).toContain('opened from "Schedule" on Home')
    expect(content.filter((c: any) => c.type === 'image_url').length).toBe(5)
    expect(content.filter((c: any) => c.type === 'text').slice(1).map((c: any) => c.text[0])).toEqual(['A', 'A', 'B', 'B', 'H'])
    expect(content[2].image_url.url.startsWith('data:image/png;base64,')).toBe(true)
    expect(bodies[1].messages.length).toBe(3)
    expect(ledger.spent).toBeCloseTo(0.008)
  })

  test('two replies that do not parse are an error vote; HTTP 429 is retried, a 400 is not', async () => {
    const dir = runDir()
    const waits: number[] = []
    const replies = [new Response('', { status: 429 }), reply('no'), reply('still no')]
    const fake = (async () => replies.shift()!) as unknown as typeof fetch
    const ledger = new Ledger({ root: temp(), run: 't', usage: async () => 201.45, log: () => {} })
    const p = { brief: 'plants.small-phone.home', a: 'x', b: 'y', swap: false }
    const vote = await judgePair(dir, JUDGES.hydrogen!, p, { fetch: fake, apiKey: 'k', ledger, sleep: async (ms) => { waits.push(ms) } })
    expect(vote.verdict).toBeNull()
    expect(vote.error).toContain('no seven lines')
    expect(waits).toEqual([5000])
    expect(ledger.spent).toBeCloseTo(0.008)
    const bad = (async () => new Response('bad', { status: 400 })) as unknown as typeof fetch
    await expect(judgePair(dir, JUDGES.sol!, p, { fetch: bad, apiKey: 'k', sleep: async () => {} })).rejects.toThrow('HTTP 400')
  })
})
