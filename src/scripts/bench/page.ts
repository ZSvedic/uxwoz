// Step 4 of the design benchmark (process/plans/2026-12-08-design-benchmark.md, Rating and result, After the critics):
// static pages in <run>/ from ratings.json, the votes and the shots, pictures by relative path, no server, no network.
//   result.html            the table, the better-than pairs, the judges' numbers, the chart, why settings lost
//   gallery-<project>.html every voted pair of a project, both pictures, each judge's verdict and why
//   vote.html              40 pairs for a person, settings hidden; A, B or same; agreement with each judge
// Every part reads what is there: a missing judge, a missing section of ratings.json or a missing picture shows '-'.
//
//   bun scripts/bench/page.ts --dir ../temp/bench/<run>

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { STARTERS } from '../../packages/core/src/starters.ts'
import {
  isPlanted, listSettings, outcomes, pairKey, projectOf, readMock, readVotes, rng, shuffle, type Mock, type Verdict, type Vote,
} from './pairs.ts'
import type { Kind, Ratings } from './rate.ts'

/** ratings.json as read: any section may be missing. */
type R = Partial<Ratings>
type Rating = { rating: number; lo: number; hi: number; games?: number }

export const POINTS = ['Job', 'Hierarchy', 'Device', 'Content', 'Ways on']
export const VOTE_PAIRS = 40
const KIND_WORDS: Record<Kind, string> = { design: 'Design', designOnly: 'Design only', in20s: 'In 20 s' }

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
/** A picture's path relative to the run's folder, where every page sits. */
export const pic = (setting: string, brief: string, which: 'first' | 'page') =>
  `shots/${encodeURIComponent(setting)}/${encodeURIComponent(brief)}.${which}.png`
/** Home's first view a follow-up was drawn from (picture H). */
const homePic = (brief: string) => { const [p, d] = brief.split('.'); return pic('frozen', `${p}.${d}.home`, 'first') }

const secs = (ms: number | null | undefined) => (ms == null ? '-' : `${(ms / 1000).toFixed(1)}`)
const usd = (x: number | null | undefined, d = 4) => (x == null ? '-' : `$${x.toFixed(d)}`)
const pct = (x: number | null | undefined) => (x == null ? '-' : `${Math.round(x * 100)}%`)
const range = (x: Rating | undefined) => (x ? `<b>${x.rating}</b><br><small>${x.lo}–${x.hi}</small>` : '-')
const ratingOf = (r: R, kind: Kind, who: string, s: string): Rating | undefined => r.ratings?.[kind]?.[who]?.ratings?.[s]

function readRatings(dir: string): R {
  try { return JSON.parse(readFileSync(join(dir, 'ratings.json'), 'utf8')) as R } catch { return {} }
}

/** The judges: those ratings.json names, else those with a votes file. */
function judgesOf(dir: string, r: R): string[] {
  if (r.judges?.length) return r.judges
  const v = join(dir, 'votes')
  return existsSync(v) ? readdirSync(v).filter((f) => f.endsWith('.jsonl')).map((f) => f.slice(0, -6)).sort() : []
}

/** A brief in words: the project, the size, and Home or the follow-up's line. */
export function briefWords(brief: string, mock: Mock | null): string {
  const [project, device, slot] = brief.split('.')
  const label = STARTERS.find((s) => s.id === project)?.label ?? project
  const size = device === 'small-phone' ? 'small phone' : device
  const what = slot === 'home' ? 'Home' : mock?.brief ? `${mock.brief.name}: “${mock.brief.line}”, from “${mock.brief.label}”` : slot
  return `${label}, ${size}, ${what}`
}
const productOf = (brief: string) => STARTERS.find((s) => s.id === projectOf(brief))?.prompt ?? ''
const mockOf = (dir: string, brief: string, ...settings: string[]) => {
  for (const s of settings) { const m = readMock(dir, s, brief); if (m) return m }
  return null
}

/** The side a vote's verdict points to, as a setting: the winner's name, 'same', or null on an error. */
const winnerOf = (v: Vote) => (!v.verdict ? null : v.verdict === 'same' ? 'same' : v.verdict === 'A' ? v.a : v.b)
/** A setting's verdict as a side of a pair shown as (a, b). */
const sideOf = (winner: string | null, a: string, b: string): Verdict | null =>
  winner == null ? null : winner === 'same' ? 'same' : winner === a ? 'A' : winner === b ? 'B' : null

const CSS = `
body { font: 15px/1.45 system-ui, sans-serif; margin: 24px auto; max-width: 1200px; padding: 0 16px; color: #222; background: #fff }
h1 { font-size: 24px } h2 { font-size: 19px; margin-top: 32px; border-bottom: 1px solid #ddd } h3 { font-size: 16px; margin-bottom: 4px }
.scroll { overflow-x: auto } td small { white-space: nowrap } table { border-collapse: collapse; margin: 8px 0 } th, td { padding: 3px 8px; border-bottom: 1px solid #eee; text-align: right; vertical-align: top }
th { background: #f6f6f6; font-weight: 600 } td:first-child, th:first-child { text-align: left }
small, .muted { color: #777 } code { background: #f3f3f3; padding: 0 3px }
.bars td { text-align: left } .bar { display: inline-block; height: 9px; background: #c55; vertical-align: middle }
.pair { border: 1px solid #ddd; border-radius: 6px; padding: 10px; margin: 12px 0 }
.sides { display: flex; gap: 16px; flex-wrap: wrap } .side { flex: 1 1 300px; min-width: 0 }
.side img { max-width: 100%; border: 1px solid #ccc; display: block } .h img { max-width: 240px; border: 1px solid #ccc }
.verdicts li { margin: 2px 0 } .won { color: #070; font-weight: 600 } .err { color: #a00 }
svg text { font: 12px system-ui, sans-serif; fill: #333 }
`
const page = (title: string, body: string, script = '') =>
  `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
  `<title>${esc(title)}</title><style>${CSS}</style></head><body>${body}${script}</body></html>\n`

// --- result.html ---

function tableHtml(r: R, order: string[], judges: string[]): string {
  const head = ['Setting', 'Design', 'Design only', 'In 20 s', ...judges.map((j) => `Design, ${esc(j)}`),
    'First stroke, s', 'Done, s', 'Cost per mock', 'Failed', 'Late']
  const rows = order.map((s) => {
    const st = r.stats?.[s]
    return `<tr><td><b>${esc(s)}</b> <small>${esc(st?.family ?? '')}</small></td>` +
      `<td>${range(ratingOf(r, 'design', 'pooled', s))}</td><td>${range(ratingOf(r, 'designOnly', 'pooled', s))}</td><td>${range(ratingOf(r, 'in20s', 'pooled', s))}</td>` +
      judges.map((j) => `<td>${range(ratingOf(r, 'design', j, s))}</td>`).join('') +
      `<td>${secs(st?.firstMs?.median)} / ${secs(st?.firstMs?.p90)}</td><td>${secs(st?.doneMs?.median)} / ${secs(st?.doneMs?.p90)}</td>` +
      `<td>${usd(st?.costPerMock)}</td><td>${st ? `${st.failed} of ${st.mocks}` : '-'}</td><td>${st?.late ?? '-'}</td></tr>`
  })
  return `<div class="scroll"><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.join('')}</table></div>
<p class="muted">Times: the median, then the slowest tenth. Ratings are Bradley-Terry points (400 to a tenfold strength, mean 1000), pooled over the judges; the small numbers are the 95% range from refits on projects drawn with replacement. Design: a failed mock loses. Design only: pairs with a failed mock left out. In 20 s: a mock slower than 20 s loses too.</p>`
}

function betterHtml(r: R, judges: string[]): string {
  const line = (who: string, kind: Kind) => {
    const b = r.ratings?.[kind]?.[who]?.better
    if (!b) return null
    return `<li>${KIND_WORDS[kind]}, ${esc(who === 'pooled' ? 'both judges pooled' : who)}: ${b.length ? b.map(([x, y]) => `<b>${esc(x)}</b> is better than ${esc(y)}`).join('; ') : 'no gap is larger than the spread'}.</li>`
  }
  const lines = [...(['design', 'designOnly', 'in20s'] as Kind[]).map((k) => line('pooled', k)), ...judges.map((j) => line(j, 'design'))].filter(Boolean)
  return `<h2>Better than</h2><p class="muted">A is better than B when the 95% range of their gap excludes zero and A wins on 5 of 7 projects.</p>
<ul>${lines.join('') || '<li>No ratings yet.</li>'}</ul>`
}

function judgesHtml(r: R, judges: string[]): string {
  const out: string[] = ['<h2>The judges</h2>']
  const agree = Object.entries(r.agreement ?? {})
  out.push(`<h3>Agreement</h3><ul>${agree.map(([k, a]) => `<li>${esc(k.replace('|', ' and '))} agree on ${a.agree} of ${a.pairs} pairs (${pct(a.rate)}).</li>`).join('') || '<li>-</li>'}</ul>`)
  const row = (j: string) => {
    const f = r.flips?.[j], l = r.longerWins?.[j], p = r.planted?.[j], v = r.votes?.[j]
    return `<tr><td>${esc(j)} <small>${esc(r.judgeFamilies?.[j] ?? '')}</small></td><td>${v ? `${v.counted}` : '-'}</td><td>${v ? `${v.errors}` : '-'}</td><td>${usd(v?.usd, 2)}</td>` +
      `<td>${f ? `${f.flipped} of ${f.swapped} (${pct(f.rate)})${f.flagged ? ' <b class="err">over 30%</b>' : ''}` : '-'}</td>` +
      `<td>${l ? `${l.longer} of ${l.decisive} (${pct(l.rate)})` : '-'}</td>` +
      `<td>${p ? `${p.right} of ${p.asked} ${p.asked ? (p.pass ? '<b class="won">pass</b>' : '<b class="err">fail</b>') : ''}<br><small>${esc(Object.entries(p.byKind ?? {}).map(([k, x]) => `${k} ${x}`).join(', '))}</small>` : '-'}</td></tr>`
  }
  out.push(`<div class="scroll"><table><tr><th>Judge</th><th>Votes</th><th>Errors</th><th>Spent</th><th>Flips on swapped pairs</th><th>Longer reply wins</th><th>Planted pairs</th></tr>${judges.map(row).join('')}</table></div>`)
  const fams = [...new Set(judges.flatMap((j) => Object.keys(r.families?.[j] ?? {})))].sort()
  if (fams.length) out.push(`<h3>Each judge's Design rating by family</h3><p class="muted">The mean of a family's settings; a judge favouring its own family shows as a gap the other judge does not have.</p>
<table><tr><th>Judge</th>${fams.map((f) => `<th>${esc(f)}</th>`).join('')}</tr>${judges.map((j) => `<tr><td>${esc(j)} <small>${esc(r.judgeFamilies?.[j] ?? '')}</small></td>${fams.map((f) => `<td>${r.families?.[j]?.[f] ?? '-'}</td>`).join('')}</tr>`).join('')}</table>`)
  return out.join('\n')
}

/** Design rating (with its range) against done time on a log scale; the dot's area is the cost per mock. */
export function chartSvg(r: R, order: string[]): string {
  const pts = order.flatMap((s) => {
    const rt = ratingOf(r, 'design', 'pooled', s), ms = r.stats?.[s]?.doneMs?.median
    return rt && ms ? [{ s, rt, x: ms / 1000, cost: r.stats?.[s]?.costPerMock ?? null }] : []
  })
  if (!pts.length) return '<p class="muted">No setting has both a Design rating and a done time yet.</p>'
  const W = 820, H = 440, L = 60, Rm = 130, T = 16, B = 46
  const xs = pts.map((p) => p.x).concat(20)
  const x0 = Math.log10(Math.min(...xs) * 0.8), x1 = Math.log10(Math.max(...xs) * 1.25)
  const lo = Math.min(...pts.map((p) => p.rt.lo)) - 15, hi = Math.max(...pts.map((p) => p.rt.hi)) + 15
  const X = (s: number) => L + ((Math.log10(s) - x0) / (x1 - x0)) * (W - L - Rm)
  const Y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B)
  const maxCost = Math.max(...pts.map((p) => p.cost ?? 0), 1e-9)
  const out: string[] = [`<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="Design rating against done time">`]
  out.push(`<line x1="${L}" y1="${H - B}" x2="${W - Rm}" y2="${H - B}" stroke="#999"/><line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="#999"/>`)
  for (const t of [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500]) {
    if (Math.log10(t) < x0 || Math.log10(t) > x1) continue
    out.push(`<line x1="${X(t)}" y1="${H - B}" x2="${X(t)}" y2="${H - B + 5}" stroke="#999"/><text x="${X(t)}" y="${H - B + 18}" text-anchor="middle">${t}</text>`)
  }
  const step = [10, 20, 25, 50, 100, 200].find((s) => (hi - lo) / s <= 8) ?? 500
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step)
    out.push(`<line x1="${L - 5}" y1="${Y(v)}" x2="${W - Rm}" y2="${Y(v)}" stroke="#eee"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`)
  out.push(`<line x1="${X(20)}" y1="${T}" x2="${X(20)}" y2="${H - B}" stroke="#c55" stroke-dasharray="5 4"/><text x="${X(20) + 4}" y="${T + 12}" style="fill:#c55">20 s</text>`)
  out.push(`<text x="${(L + W - Rm) / 2}" y="${H - 8}" text-anchor="middle">done, seconds (median, log scale)</text>`)
  out.push(`<text transform="translate(16 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle">Design rating, pooled</text>`)
  for (const p of pts) {
    const cx = X(p.x), cy = Y(p.rt.rating), rad = p.cost == null ? 4 : 4 + 16 * Math.sqrt(p.cost / maxCost)
    out.push(`<line x1="${cx}" y1="${Y(p.rt.lo)}" x2="${cx}" y2="${Y(p.rt.hi)}" stroke="#36c" stroke-width="2" opacity="0.5"/>`)
    out.push(`<circle cx="${cx}" cy="${cy}" r="${rad.toFixed(1)}" fill="${p.cost == null ? 'none' : '#36c'}" fill-opacity="0.35" stroke="#36c"><title>${esc(p.s)}: ${p.rt.rating} (${p.rt.lo}–${p.rt.hi}), ${p.x.toFixed(1)} s, ${usd(p.cost)}</title></circle>`)
    out.push(`<text x="${cx + rad + 3}" y="${cy + 4}">${esc(p.s)}</text>`)
  }
  out.push('</svg>')
  return out.join('')
}

/** n items picked evenly across groups: round robin over the groups in name order. */
function evenly<T>(groups: Map<string, T[]>, n: number): T[] {
  const lists = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, xs]) => [...xs])
  const out: T[] = []
  while (out.length < n && lists.some((l) => l.length)) for (const l of lists) { const x = l.shift(); if (x !== undefined && out.length < n) out.push(x) }
  return out
}

function lossesHtml(order: string[], votes: Vote[]): string {
  const counted = votes.filter((v) => v.verdict && !v.planted && !isPlanted(v.a) && !isPlanted(v.b))
  const parts = order.map((s) => {
    const mine = counted.filter((v) => v.a === s || v.b === s)
    const lost = mine.filter((v) => v.verdict === (v.a === s ? 'B' : 'A'))
    const groups = new Map<string, Vote[]>()
    for (const v of [...lost].sort((x, y) => x.id.localeCompare(y.id))) (groups.get(projectOf(v.brief)) ?? groups.set(projectOf(v.brief), []).get(projectOf(v.brief))!).push(v)
    const picked = evenly(groups, 8)
    const marked = mine.filter((v) => v.marks?.length === 5)
    const bars = POINTS.map((name, i) => {
      const n = marked.filter((v) => v.marks[i] === (v.a === s ? 'B' : 'A')).length
      const w = marked.length ? Math.round((n / marked.length) * 160) : 0
      return `<tr><td>${name}</td><td><span class="bar" style="width:${w}px"></span> ${n} of ${marked.length}</td></tr>`
    }).join('')
    const whys = picked.map((v) => `<li>${esc(v.why)} <small>${esc(v.judge)}, ${esc(briefWords(v.brief, null))}, against ${esc(v.a === s ? v.b : v.a)}</small></li>`).join('')
    return `<h3>${esc(s)}: lost ${lost.length} of ${mine.length} votes</h3>
<table class="bars"><tr><th>Point lost</th><th>votes</th></tr>${bars}</table>${whys ? `<ul>${whys}</ul>` : '<p class="muted">No lost vote.</p>'}`
  })
  return `<h2>Why a setting lost</h2><p class="muted">Per setting, every judge's votes: how often it lost each of the five points, and up to 8 reasons for its losses, picked evenly across projects.</p>${parts.join('\n')}`
}

export function resultHtml(dir: string, r: R, judges: string[], votes: Record<string, Vote[]>, projects: string[]): string {
  const settings = r.settings ?? listSettings(dir)
  const score = (s: string) => ratingOf(r, 'design', 'pooled', s)?.rating ?? -Infinity
  const order = [...settings].sort((a, b) => score(b) - score(a) || a.localeCompare(b))
  const run = basename(dir)
  const head = `<h1>Design benchmark: ${esc(run)}</h1>
<p class="muted">${esc(r.at ?? 'no ratings.json yet: run rate.ts')} · ${settings.length} settings · judges ${esc(judges.join(', ') || 'none')} · ${r.projects?.length ?? projects.length} projects · ${r.briefs ?? '-'} briefs · ${r.pairs ?? '-'} pairs · ${r.refits ?? '-'} refits</p>
<p><a href="vote.html">Vote on 40 pairs yourself</a> · galleries: ${projects.map((p) => `<a href="gallery-${encodeURIComponent(p)}.html">${esc(STARTERS.find((s) => s.id === p)?.label ?? p)}</a>`).join(' · ') || 'none'}</p>`
  return page(`Design benchmark ${run}`, [
    head,
    '<h2>The table</h2>', tableHtml(r, order, judges),
    '<h2>Rating, time and cost</h2>', chartSvg(r, order),
    '<p class="muted">Each dot: a setting. Up is a better Design rating, the bar its 95% range; right is slower to finish a mock; a larger dot costs more per mock (an empty dot: no cost known). The dashed line is the app’s 20 s deadline. Luna and Sol ran without their paid speed tiers, so their times are slower than what a visitor gets today.</p>',
    betterHtml(r, judges), judgesHtml(r, judges),
    lossesHtml(order, judges.flatMap((j) => votes[j] ?? [])),
  ].join('\n'))
}

// --- gallery-<project>.html ---

function sideHtml(dir: string, setting: string, brief: string, label: string): string {
  const m = readMock(dir, setting, brief)
  return `<div class="side"><h3>${label}: ${esc(setting)}${m && !m.ok ? ' <span class="err">(failed)</span>' : ''} <small>${m ? `${m.chars} chars, ${secs(m.totalMs)} s` : 'no mock'}</small></h3>
<img loading="lazy" src="${pic(setting, brief, 'first')}" alt="${esc(setting)}, first view">
<details><summary>the page</summary><img loading="lazy" src="${pic(setting, brief, 'page')}" alt="${esc(setting)}, the page"></details></div>`
}

export function galleryHtml(dir: string, project: string, judges: string[], votes: Record<string, Vote[]>): string {
  const mine = judges.flatMap((j) => (votes[j] ?? []).filter((v) => projectOf(v.brief) === project))
  const groups = new Map<string, Vote[]>()
  for (const v of mine) {
    const k = v.planted ? `${v.brief}|${v.a}|${v.b}|${v.planted}` : pairKey(v.brief, v.a, v.b)
    ;(groups.get(k) ?? groups.set(k, []).get(k)!).push(v)
  }
  const briefs = [...new Set(mine.map((v) => v.brief))].sort()
  const label = STARTERS.find((s) => s.id === project)?.label ?? project
  const body = briefs.map((brief) => {
    const here = [...groups.entries()].filter(([, vs]) => vs[0]!.brief === brief).sort(([a, x], [b, y]) => Number(!!x[0]!.planted) - Number(!!y[0]!.planted) || a.localeCompare(b))
    const follow = !brief.endsWith('.home')
    const pairs = here.map(([, vs]) => {
      const shown = vs.find((v) => !v.swap) ?? vs[0]!
      const { a, b } = shown
      const items = [...vs].sort((x, y) => x.judge.localeCompare(y.judge) || Number(x.swap) - Number(y.swap)).map((v) => {
        const side = sideOf(winnerOf(v), a, b)
        const marks = (v.marks ?? []).map((m) => sideOf(m === 'same' ? 'same' : m === 'A' ? v.a : v.b, a, b)?.replace('same', '=') ?? '?').join(' ')
        const verdict = side == null ? `<span class="err">error: ${esc(v.error ?? 'no verdict')}</span>` : `<span class="won">${side === 'same' ? 'same' : `${side} (${esc(side === 'A' ? a : b)})`}</span>`
        return `<li><b>${esc(v.judge)}</b>${v.swap ? ' <small>asked swapped</small>' : ''}: ${verdict} <small>points ${esc(marks)}</small> · ${esc(v.why)}</li>`
      }).join('')
      return `<div class="pair">${shown.planted ? `<p><b>Planted pair: ${esc(shown.planted)}</b></p>` : ''}<div class="sides">${sideHtml(dir, a, brief, 'A')}${sideHtml(dir, b, brief, 'B')}</div><ul class="verdicts">${items}</ul></div>`
    }).join('')
    return `<h2>${esc(briefWords(brief, mockOf(dir, brief, ...here.flatMap(([, vs]) => [vs[0]!.a, vs[0]!.b]))))}</h2>
${follow ? `<p class="h">H, Home it opens from: <img loading="lazy" src="${homePic(brief)}" alt="Home, first view"></p>` : ''}${pairs}`
  }).join('\n')
  return page(`Gallery: ${label}`, `<p><a href="result.html">← result</a></p><h1>Gallery: ${esc(label)}</h1><p class="muted">${esc(productOf(`${project}.x.home`))}</p>
<p class="muted">Each pair as its first vote showed it. Points are the five points in order (Job, Hierarchy, Device, Content, Ways on): A, B or = for the side that won each.</p>${body || '<p>No votes for this project yet.</p>'}`)
}

// --- vote.html ---

export interface PersonPair { id: string; brief: string; words: string; product: string; a: string; b: string; follow: boolean; judges: Record<string, Verdict | null>; whys: Record<string, string> }

/**
 * Up to 40 pairs every judge (two at most needed) voted on, by a seeded shuffle spread across projects and sizes, a
 * pair whose settings have shown up least taken first. Sides as the judges' first unswapped vote showed them.
 */
export function personPairs(dir: string, judges: string[], votes: Record<string, Vote[]>, n = VOTE_PAIRS, seed = 'person'): PersonPair[] {
  const withVotes = judges.filter((j) => (votes[j] ?? []).length)
  if (!withVotes.length) return []
  const need = Math.min(2, withVotes.length)
  const plain = (j: string) => (votes[j] ?? []).filter((v) => v.verdict && !v.planted && !isPlanted(v.a) && !isPlanted(v.b))
  const judged = Object.fromEntries(withVotes.map((j) => [j, outcomes(plain(j))]))
  const first = new Map<string, Vote>()
  for (const j of withVotes) for (const v of plain(j)) {
    const k = pairKey(v.brief, v.a, v.b), had = first.get(k)
    if (!had || (had.swap && !v.swap)) first.set(k, v)
  }
  const keys = shuffle([...first.keys()].filter((k) => withVotes.filter((j) => judged[j]!.has(k)).length >= need).sort(), rng(seed))
  const groups = new Map<string, string[]>()
  for (const k of keys) { const g = first.get(k)!.brief.split('.').slice(0, 2).join('.'); (groups.get(g) ?? groups.set(g, []).get(g)!).push(k) }
  const order = shuffle([...groups.keys()].sort(), rng(`${seed}|groups`))
  const seen = new Map<string, number>(), picked: string[] = []
  const count = (k: string) => { const v = first.get(k)!; return (seen.get(v.a) ?? 0) + (seen.get(v.b) ?? 0) }
  while (picked.length < n && order.some((g) => groups.get(g)!.length)) for (const g of order) {
    const list = groups.get(g)!
    if (!list.length || picked.length >= n) continue
    const best = list.reduce((bi, k, i) => (count(k) < count(list[bi]!) ? i : bi), 0)
    const [k] = list.splice(best, 1)
    const v = first.get(k!)!
    seen.set(v.a, (seen.get(v.a) ?? 0) + 1); seen.set(v.b, (seen.get(v.b) ?? 0) + 1)
    picked.push(k!)
  }
  return picked.map((k) => {
    const v = first.get(k)!
    const whys: Record<string, string> = {}
    for (const j of withVotes) { const w = (votes[j] ?? []).find((x) => x.verdict && pairKey(x.brief, x.a, x.b) === k); if (w) whys[j] = w.why }
    return {
      id: `${v.brief}|${v.a}|${v.b}`, brief: v.brief, words: briefWords(v.brief, mockOf(dir, v.brief, v.a, v.b)), product: productOf(v.brief), a: v.a, b: v.b,
      follow: !v.brief.endsWith('.home'), judges: Object.fromEntries(withVotes.map((j) => [j, sideOf(judged[j]!.get(k)?.winner ?? null, v.a, v.b)])), whys,
    }
  })
}

const VOTE_SCRIPT = `<script>
const DATA = JSON.parse(document.getElementById('data').textContent)
const P = DATA.pairs, KEY = 'bench-vote|' + DATA.run + '|' + DATA.tag
const mine = JSON.parse(localStorage.getItem(KEY) || '{}')
let at = Math.max(0, P.findIndex((p) => !mine[p.id])), showing = P.every((p) => mine[p.id])
const $ = (id) => document.getElementById(id)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const pic = (s, b, w) => 'shots/' + encodeURIComponent(s) + '/' + encodeURIComponent(b) + '.' + w + '.png'
const side = (p, s, l) => '<div class="side"><h3>' + l + '</h3><img src="' + pic(s, p.brief, 'first') + '" alt="' + l + ', first view"><details><summary>the page</summary><img src="' + pic(s, p.brief, 'page') + '" alt="' + l + ', the page"></details></div>'
function draw() {
  const done = P.filter((p) => mine[p.id]).length
  $('progress').textContent = done + ' of ' + P.length + ' voted'
  $('results').hidden = !showing; $('ask').hidden = showing || !P.length
  $('toggle').textContent = showing ? 'Back to voting' : 'Show results and settings'
  if (showing) return results()
  const p = P[at]; if (!p) return
  const [pr, dv] = p.brief.split('.')
  $('ask').innerHTML = '<p><b>' + (at + 1) + ' of ' + P.length + ':</b> ' + esc(p.words) + '</p><p class="muted">' + esc(p.product) + '</p>' +
    (p.follow ? '<p class="h">H, Home it opens from: <img src="' + pic('frozen', pr + '.' + dv + '.home', 'first') + '" alt="Home"></p>' : '') +
    '<p>' + ['A', 'B', 'same'].map((v) => '<button data-v="' + v + '"' + (mine[p.id] === v ? ' class="on"' : '') + '>' + v + '</button>').join(' ') +
    ' <small>keys: a, b, s; ← → to move</small></p><div class="sides">' + side(p, p.a, 'A') + side(p, p.b, 'B') + '</div>'
}
function results() {
  const judges = DATA.judges
  const rows = judges.map((j) => {
    const both = P.filter((p) => mine[p.id] && p.judges[j]), agree = both.filter((p) => p.judges[j] === mine[p.id]).length
    return '<tr><td>' + esc(j) + '</td><td>' + agree + ' of ' + both.length + (both.length ? ' (' + Math.round(100 * agree / both.length) + '%)' : '') + '</td></tr>'
  }).join('')
  const pairs = P.map((p, i) => '<tr><td>' + (i + 1) + '. ' + esc(p.words) + '</td><td>' + esc(p.a) + '</td><td>' + esc(p.b) + '</td><td><b>' + esc(mine[p.id] || '-') + '</b></td>' +
    judges.map((j) => '<td title="' + esc(p.whys[j]) + '">' + esc(p.judges[j] || '-') + '</td>').join('') + '</tr>').join('')
  $('results').innerHTML = '<h2>How often each judge agreed with you</h2><table><tr><th>Judge</th><th>Agreed</th></tr>' + rows + '</table>' +
    '<h2>The pairs and their settings</h2><p class="muted">Hover a judge\\'s verdict for its reason.</p><table><tr><th>Pair</th><th>A</th><th>B</th><th>You</th>' + judges.map((j) => '<th>' + esc(j) + '</th>').join('') + '</tr>' + pairs + '</table>'
}
function vote(v) {
  const p = P[at]; if (!p) return
  mine[p.id] = v; localStorage.setItem(KEY, JSON.stringify(mine))
  const next = P.findIndex((q, i) => i > at && !mine[q.id]), any = P.findIndex((q) => !mine[q.id])
  if (any < 0) showing = true; else at = next >= 0 ? next : any
  draw(); scrollTo(0, 0)
}
document.addEventListener('click', (e) => { const v = e.target.closest('button[data-v]'); if (v) vote(v.dataset.v) })
$('toggle').onclick = () => { showing = !showing; draw() }
$('clear').onclick = () => { if (confirm('Forget your votes on this page?')) { for (const k in mine) delete mine[k]; localStorage.removeItem(KEY); at = 0; showing = false; draw() } }
document.addEventListener('keydown', (e) => {
  if (showing || e.metaKey || e.ctrlKey || e.altKey) return
  const k = e.key.toLowerCase()
  if (k === 'a' || k === '1') vote('A'); else if (k === 'b' || k === '2') vote('B'); else if (k === 's' || k === '3' || k === '=') vote('same')
  else if (e.key === 'ArrowRight') { at = Math.min(P.length - 1, at + 1); draw() } else if (e.key === 'ArrowLeft') { at = Math.max(0, at - 1); draw() }
})
draw()
</script>`

export function voteHtml(dir: string, judges: string[], votes: Record<string, Vote[]>): string {
  const pairs = personPairs(dir, judges, votes)
  const run = basename(dir)
  const data = { run, tag: String(pairs.length) + '-' + (pairs[0]?.id ?? ''), judges: judges.filter((j) => (votes[j] ?? []).length), pairs }
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  return page(`Vote: ${run}`, `<style>button { font-size: 17px; padding: 6px 18px; margin-right: 6px; cursor: pointer } button.on { background: #36c; color: #fff }</style>
<p><a href="result.html">← result</a></p><h1>Your votes: ${esc(run)}</h1>
<p class="muted">Two wireframes for the same brief, settings hidden. Pick the better design: the job done, the order on the page, fit to the device, believable content, clear ways on. Ignore the sketch theme; more is not better.</p>
<p><span id="progress"></span> · <button id="toggle" style="font-size:14px;padding:2px 8px"></button> <button id="clear" style="font-size:14px;padding:2px 8px">Forget my votes</button></p>
${pairs.length ? '' : '<p>No pair has votes from the judges yet.</p>'}<div id="ask"></div><div id="results" hidden></div>
<script type="application/json" id="data">${json}</script>`, VOTE_SCRIPT)
}

// --- all pages ---

/** Every page as file name to HTML. */
export function pages(dir: string): Record<string, string> {
  const r = readRatings(dir)
  const judges = judgesOf(dir, r)
  const votes = Object.fromEntries(judges.map((j) => [j, readVotes(dir, j)]))
  const projects = [...new Set([...(r.projects ?? []), ...judges.flatMap((j) => votes[j]!.map((v) => projectOf(v.brief)))])].sort()
  const out: Record<string, string> = { 'result.html': resultHtml(dir, r, judges, votes, projects), 'vote.html': voteHtml(dir, judges, votes) }
  for (const p of projects) out[`gallery-${p}.html`] = galleryHtml(dir, p, judges, votes)
  return out
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { dir: { type: 'string' } } })
  if (!values.dir) throw new Error('--dir <run> is required')
  const dir = resolve(values.dir)
  if (!existsSync(join(dir, 'ratings.json'))) console.warn(`no ${join(dir, 'ratings.json')}: run rate.ts first for the table and the chart`)
  for (const [name, html] of Object.entries(pages(dir))) { writeFileSync(join(dir, name), html); console.log(`wrote ${join(dir, name)}`) }
}
