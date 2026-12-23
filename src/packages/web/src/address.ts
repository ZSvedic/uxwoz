// The address in the browser (spec/behavior.md, The address): `/m/<project>/<mock>`, a box's `/m/<project>/box-rules`,
// the tour's `/tour/<mock>`: read, written, and what it names (no DOM, tested). nav.ts keeps it in step and follows
// Back and Forward.

import { normalizePrompt } from '@uxwoz/core/keys'
import type { CacheEntry } from '@uxwoz/core'
import type { Box } from './boxes.ts'

/** A project by its ID (`mid`), or the tour (`mid` null); `at` a mock's ID (the tour's: its name), or a box. */
export interface Address { mid: string | null; at: string | null; box: Box | null }
type Entries = Map<string, CacheEntry>

/** Rules' last part of the address. */
const BOX_PATH = 'box-rules'

/** What an address names; null for any other path (`/`). */
export function readAddress(path: string): Address | null {
  const m = path.match(/^\/m\/([a-z0-9]{1,16})(?:\/([a-z0-9-]{1,16}))?\/?$/)
  const t = path.match(/^\/tour(?:\/([a-z0-9-]{1,40}))?\/?$/)
  const part = m ? m[2] : t?.[1]
  if (!m && !t) return null
  const box: Box | null = part === BOX_PATH ? 'rules' : null
  if (m && part && !box && !/^[a-z0-9]{1,8}$/.test(part)) return null
  return { mid: m ? m[1]! : null, at: box ? null : part ?? null, box }
}

/**
 * The address of what shows: a box, else a mock, of a project or the tour; `/` with none open; null while a new
 * project's Home is not stored yet (the address stays as it is).
 */
export function addressOf(app: string | null, entries: Entries, key: string | null, box: Box | null = null, tour = false): string | null {
  if (!app) return '/'
  if (tour) return `/tour/${box ? BOX_PATH : (key && entries.get(key)?.name) || 'home'}`
  const mid = entries.get(normalizePrompt(app))?.mid
  if (!mid) return null
  if (box) return `/m/${mid}/${BOX_PATH}`
  if (!key) return `/m/${mid}`
  // A new mock's address comes once its first design is stored.
  const sid = entries.get(key)?.versions.length ? entries.get(key)!.sid : undefined
  return sid ? `/m/${mid}/${sid}` : null
}

/** The entry an address's `at` names: a mock's ID (the tour's: its name); none is Home. */
export function entryAt(app: string, entries: Entries, at: string | null, tour = false): CacheEntry | undefined {
  if (!at) return entries.get(normalizePrompt(app))
  for (const e of entries.values()) if (tour ? e.name === at : e.sid === at) return e
  return undefined
}

/** Where an address lands: the mock it names, else (deleted since) Home and a word why; null with no Home. */
export function landing(app: string, entries: Entries, at: string | null, tour = false): { entry: CacheEntry; why: string | null } | null {
  const named = entryAt(app, entries, at, tour)
  if (named) return { entry: named, why: null }
  const root = entries.get(normalizePrompt(app))
  return root ? { entry: root, why: 'That mock is not here.' } : null
}

// ---- ← and →: every mock or box that became current is a step (`box:<name>` for a box). Each step wrote one entry
// of the browser's history, so ← and → move through that history by as many entries as steps.

/** `links`: which steps a click in the mock one step before led to; a mock's own Back goes that way back (`cameFrom`). */
export interface Trail { steps: string[]; at: number; links?: number[] }

/** Reaching a step any way but ← and →: the steps after the one showing go, as a browser's history does; the same
 *  step again adds none. */
export function addStep(t: Trail, s: string, link = false): Trail {
  if (t.steps[t.at] === s) return t
  const steps = [...t.steps.slice(0, t.at + 1), s], at = steps.length - 1
  const links = [...(t.links ?? []).filter((i) => i < at), ...(link && at ? [at] : [])]
  return { steps, at, ...(links.length ? { links } : {}) }
}

/** Where a mock's own Back goes: the index of the step whose click led to the one showing, past any deleted since;
 *  null when no click did (an address, the tree, a tap): then it goes up the tree. */
export function cameFrom(t: Trail, there: (s: string) => boolean): number | null {
  for (let i = t.at; t.links?.includes(i); ) if (t.steps[--i] !== t.steps[t.at] && there(t.steps[i]!)) return i
  return null
}

/** The steps after a mock that was begun was not made: each of its steps is the one before it again. */
export function undrawnStep(t: Trail, key: string): Trail {
  let last = key
  return { ...t, steps: t.steps.map((s) => (last = s === key ? last : s)) }
}

/** Which step an address of `s` is: the first of `tries` (where ← or → went to, the index its history entry keeps)
 *  that is `s`, else the last one that is; -1 with none. */
export const stepOf = (t: Trail, s: string, tries: unknown[]): number =>
  (tries.find((i) => typeof i === 'number' && t.steps[i] === s) as number | undefined) ?? t.steps.lastIndexOf(s)

/** The index of the nearest step in a direction that is still `there` and is not the one showing (`now`); null with none. */
export function stepTo(t: Trail, dir: 1 | -1, now: string | null, there: (s: string) => boolean): number | null {
  for (let i = t.at + dir; i >= 0 && i < t.steps.length; i += dir) {
    const s = t.steps[i]!
    if (s !== now && there(s)) return i
  }
  return null
}

/** The steps of a project just opened. On a reload or the browser's Back and Forward (`restore`), the ones kept for
 *  this tab (`saved`, as JSON) when the step showing is still `now`, so ← is not grey after a reload (the browser
 *  keeps its history entries too). A mock whose draw was stopped is not `there`: the step before it counts. Else, and
 *  always on an open from the menu (the history behind it is another project's), a trail of `now` alone. */
export function restoreTrail(saved: string | null, now: string | null, restore = true, there = (_: string) => true): Trail {
  try {
    if (!restore) throw 0
    const t = JSON.parse(saved ?? '') as Trail
    if (Array.isArray(t.steps) && t.steps.every((s) => typeof s === 'string') && Number.isInteger(t.at) && now) {
      let at = t.at
      while (at > 0 && t.steps[at] != null && !there(t.steps[at]!)) at--
      const cut = Math.max(0, t.steps.length - 200), links = Array.isArray(t.links) ? t.links.map((i) => i - cut).filter((i) => i > 0) : []
      if (t.steps[at] === now) return { steps: t.steps.slice(-200), at: at - cut, ...(links.length ? { links } : {}) }
    }
  } catch { /* none, or not ours */ }
  return { steps: now ? [now] : [], at: now ? 0 : -1 }
}

/** How the address changes: not at all, in place of this step (a reload, Back and Forward), or as a new step. */
export function addressStep(now: string, want: string | null, inPlace: boolean): 'push' | 'replace' | null {
  if (want == null || want === now) return null
  return inPlace ? 'replace' : 'push'
}
