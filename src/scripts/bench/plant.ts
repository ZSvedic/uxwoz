// The planted mocks (process/plans/2026-12-08-design-benchmark.md, After the critics: Planted pairs), at no cost:
// from each example's recording at each size, Home's design 0 and design 0 of the first two names it links to,
// written as the settings `_orig`, `_half` (half its parts removed), `_items` (labels turned into Item 1, Item 2)
// and `_padded` (its sections doubled). shoot.ts pictures them like any other setting.
//
//   bun scripts/bench/plant.ts --dir ../temp/bench/<run> [--projects plants,bill] [--devices small-phone,laptop]

import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { elementEnd, OPEN_TAG, VOID } from '../../packages/core/src/frame.ts'
import { screenRef } from '../../packages/core/src/keys.ts'
import { linkedNames, loadRecordings, RECORDINGS_DIR, recordedHtml, type Recording } from '../../packages/core/src/recordings.ts'
import { STARTERS } from '../../packages/core/src/starters.ts'
import { HOME_NAME, linksIn } from '../../packages/core/src/tree.ts'
import type { FollowBrief, Mock, Slot } from './pairs.ts'

export const BENCH_DEVICES = ['small-phone', 'laptop']

interface Child { start: number; end: number; tag: string }

/** The element children of the element whose content runs from `from` to `to`. */
function childrenIn(html: string, from: number, to: number): Child[] {
  const out: Child[] = []
  const re = new RegExp(OPEN_TAG.source, 'gi')
  let at = from
  while (at < to) {
    re.lastIndex = at
    const m = re.exec(html)
    if (!m || m.index >= to) break
    // A closing tag between children is skipped by the search; text between them is kept as it is.
    const end = elementEnd(html, m.index)
    if (end < 0 || end > to) break
    out.push({ start: m.index, end, tag: m[1]!.toLowerCase() })
    at = end
  }
  return out
}

/** Where a page's parts sit: the children of <main> (or of the whole fragment), going down while there is one wrapper. */
export function partsOf(html: string): Child[] {
  const head = /<main\b[^>]*>/i.exec(html)
  let from = 0, to = html.length
  if (head) {
    const end = elementEnd(html, head.index)
    from = head.index + head[0].length
    to = end < 0 ? html.length : html.slice(0, end).lastIndexOf('<')
  }
  const skip = new Set(['script', 'style', 'title', 'meta', 'link'])
  for (let depth = 0; depth < 4; depth++) {
    const kids = childrenIn(html, from, to).filter((c) => !skip.has(c.tag))
    if (kids.length >= 3 || kids.length !== 1 || VOID.has(kids[0]!.tag)) return kids
    // One wrapper: look inside it.
    const only = kids[0]!
    const open = new RegExp(OPEN_TAG.source, 'iy')
    open.lastIndex = only.start
    const m = open.exec(html)!
    from = only.start + m[0].length
    to = html.slice(0, only.end).lastIndexOf('<')
  }
  return childrenIn(html, from, to).filter((c) => !skip.has(c.tag))
}

const without = (html: string, cut: Child[]) => {
  let out = html
  for (const c of [...cut].sort((x, y) => y.start - x.start)) out = out.slice(0, c.start) + out.slice(c.end)
  return out
}

/** The visible text a piece of markup holds, in characters (scripts, styles and tags left out, spaces squeezed). */
export const textLength = (html: string) =>
  html.replace(/<(script|style|title)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().length

/**
 * Half its text removed: the first part (the title) stays; the other parts go, the largest first, until about half
 * the parts' text is gone (a part that would take it past 60% is passed over). Null when less than 40% could go:
 * that brief gets no `_half` mock.
 */
export function halfParts(html: string): string | null {
  const parts = partsOf(html).map((p) => ({ ...p, text: textLength(html.slice(p.start, p.end)) }))
  const total = parts.reduce((n, p) => n + p.text, 0)
  if (!total) return null
  const cut: typeof parts = []
  let gone = 0
  for (const p of parts.slice(1).sort((x, y) => y.text - x.text || x.start - y.start)) {
    if (gone >= total * 0.5) break
    if (!p.text || gone + p.text > total * 0.6) continue
    cut.push(p)
    gone += p.text
  }
  return gone >= total * 0.4 ? without(html, cut) : null
}

/** Its sections doubled: each part after the first, bars (nav, header, footer) left single, comes twice. Null when it has no such part: that brief gets no `_padded` mock. */
export function padded(html: string): string | null {
  const bars = new Set(['nav', 'header', 'footer'])
  let out = html
  for (const c of partsOf(html).slice(1).filter((c) => !bars.has(c.tag)).sort((x, y) => y.start - x.start))
    out = out.slice(0, c.end) + '\n' + html.slice(c.start, c.end) + out.slice(c.end)
  return out === html ? null : out
}

/** Its labels turned into Item 1, Item 2: every short visible text (40 characters or fewer, with a letter) outside script, style and title. */
export function itemLabels(html: string): string {
  let n = 0
  let hidden: string | null = null
  return html.replace(/(<[^>]*>)|([^<]+)/g, (all, tag: string | undefined, text: string | undefined) => {
    if (tag) {
      const m = /^<(\/?)([a-z][\w-]*)/i.exec(tag)
      if (m) {
        const name = m[2]!.toLowerCase()
        if (!m[1] && ['script', 'style', 'title'].includes(name)) hidden = name
        else if (m[1] && name === hidden) hidden = null
      }
      return all
    }
    const t = text!.trim()
    if (hidden || !t || t.length > 40 || !/\p{L}/u.test(t)) return all
    return text!.replace(t, `Item ${++n}`)
  })
}

export const DAMAGE: Record<string, (html: string) => string | null> ={ _orig: (h) => h, _half: halfParts, _items: itemLabels, _padded: padded }

/** A recording's three mocks: Home's design 0 and design 0 of the first two names it links to, in page order. */
export function recordedMocks(rec: Recording): { slot: Slot; html: string; brief: FollowBrief | null; servedModel: string | null }[] {
  const home = rec.screens[HOME_NAME]?.designs[0]
  if (!home) return []
  const homeHtml = recordedHtml(home)
  const out: ReturnType<typeof recordedMocks> = [{ slot: 'home', html: homeHtml, brief: null, servedModel: home.final.servedModel }]
  const links = linksIn(homeHtml)
  linkedNames(homeHtml).slice(0, 2).forEach((name, i) => {
    const d = rec.screens[name]?.designs[0]
    if (!d) return
    const link = links.find((l) => screenRef(l.action)?.name === name)!
    out.push({
      slot: i ? 'f2' : 'f1', html: recordedHtml(d), servedModel: d.final.servedModel,
      brief: { name, line: screenRef(rec.screens[name]!.action ?? link.action)?.prompt || screenRef(link.action)!.prompt, label: link.label, action: link.action },
    })
  })
  return out
}

/** Writes the planted settings' mocks into <run>/mocks/; returns how many files. */
export function plant(dir: string, projects = STARTERS.map((s) => s.id), devices = BENCH_DEVICES, recDir = RECORDINGS_DIR): number {
  const all = [...loadRecordings(recDir).values()]
  let n = 0
  for (const project of projects) for (const device of devices) {
    const rec = all.find((r) => r.starter === project && r.device === device)
    if (!rec) { console.warn(`plant: no recording for ${project}.${device}`); continue }
    for (const m of recordedMocks(rec)) for (const [setting, damage] of Object.entries(DAMAGE)) {
      const html = damage(m.html)
      const file = join(dir, 'mocks', setting, `${project}.${device}.${m.slot}.json`)
      if (html == null) {
        // Too little could go: this brief is offered no pair of this kind (an older mock of it is removed, with its shots).
        rmSync(file, { force: true })
        for (const ext of ['json', 'first.png', 'page.png']) rmSync(join(dir, 'shots', setting, `${project}.${device}.${m.slot}.${ext}`), { force: true })
        console.log(`plant: ${setting} ${project}.${device}.${m.slot}: less than 40% of the text could go, no mock`)
        continue
      }
      const mock: Mock = {
        setting, project, device, slot: m.slot, brief: m.brief, ok: true, reply: html, html, chars: html.length,
        firstChunkMs: 0, totalMs: 0, late: false, costUsd: 0, servedModel: m.servedModel, at: new Date().toISOString(),
      }
      mkdirSync(join(dir, 'mocks', setting), { recursive: true })
      writeFileSync(file, JSON.stringify(mock, null, 1))
      n++
    }
  }
  return n
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { dir: { type: 'string' }, projects: { type: 'string' }, devices: { type: 'string' } } })
  if (!values.dir) throw new Error('--dir <run> is required')
  const list = (s: string | undefined) => s?.split(',').map((x) => x.trim()).filter(Boolean)
  const n = plant(values.dir, list(values.projects), list(values.devices))
  console.log(`plant: ${n} mocks in ${join(values.dir, 'mocks')} (_orig, _half, _items, _padded)`)
}
