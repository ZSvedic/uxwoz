// The screen cache's one box, Rules: its rules within the limits, its last states for Undo, and the paper every model
// call reads. The screens and the file are in cache.ts.

import { BOX_STATES, LIMITS, isId, normalizePrompt } from './keys.ts'
import type { Device } from './frame.ts'
import { nameFrom, screenList, uniqueName } from './tree.ts'
import type { Paper } from './prompt.ts'
import { ScreenCacheBase, type CacheEntry } from './cache.ts'
import { withoutRules } from './reader.ts'

/** Who last wrote a rule and when, and whether the user has looked at it since; 'filing' is Home's picked rules
 *  (and filing's, in a project from before format 8), 'fixer' the fixer's then. */
export interface Mark { by: 'filing' | 'fixer' | 'user'; at: string; seen: boolean }
export interface Rule extends Mark { id: string; text: string }
export type BoxName = 'rules'
export type Entry = Rule
export type EntryBody = { id: string; text?: string }
/** A mockup's Rules, the IDs it used and deleted, and which state of Rules shows (`rev`, unique in the mockup: every
 *  change takes the next of `revs`, an Undo the state's own); none is 0. */
export interface Boxes { rules: Rule[]; gone: Record<BoxName, string[]>; rev?: number; revs?: number }

/** Rules as it was before a change (`what` it was, `at` when): its rules and the IDs it had used. It keeps the last BOX_STATES. */
export interface BoxState { list: Entry[]; gone: string[]; what?: string; at?: string; rev?: number }
/** A change Undo can take back: what it was, when. */
export type Past = { what: string; at?: string }

export const BOXES: BoxName[] = ['rules']
export const idOf = (x: Entry) => x.id

export class ScreenCache extends ScreenCacheBase {
  /** The change running (see group), and the change each box last kept a state for. */
  private change: number | null = null
  private kept = new Map<string, number>()
  /** What each change is, in words, for a box's Past changes; the outermost group names it. */
  private whats = new Map<number, string>()

  /** Run `fn` as one change (or go on with `change`), `what` in words: each box it changes keeps one state for its Undo. */
  group<T>(fn: (change: number) => T, change?: number, what?: string): T {
    const outer = this.change
    this.change = change ?? outer ?? ++this.clock
    if (what && !this.whats.has(this.change)) this.whats.set(this.change, what)
    if (this.whats.size > 50) this.whats.delete(this.whats.keys().next().value!)
    try { return fn(this.change) } finally { this.change = outer }
  }

  /** Keep a box's state before it changes (`what`, unless a group names it), once a change, the last BOX_STATES of them. */
  protected keep(app: string, box: BoxName, what = '') {
    const root = normalizePrompt(app), k = `${root} ${box}`, change = this.change ?? ++this.clock
    if (this.kept.get(k) === change) return
    this.kept.set(k, change)
    const s = this.states.get(root) ?? {}
    this.states.set(root, s)
    const b = this.own(app)
    s[box] = [...s[box] ?? [], structuredClone({ list: this.list(app, box), gone: b.gone[box], what: this.whats.get(change) ?? what, at: new Date().toISOString(), rev: b.rev ?? 0 })].slice(-BOX_STATES)
    // Rules moves on: every mock drawn before is old.
    b.rev = b.revs = Math.max(b.revs ?? 0, b.rev ?? 0) + 1
  }

  /** Which state of Rules shows (Boxes.rev): what a version records it was drawn from. */
  rulesRev(app: string): number {
    return this.boxesOf(app).rev ?? 0
  }

  /** What a design of the screen at `key` is drawn from now: Home's showing version (none for Home) and Rules' state. */
  basis(app: string, home: boolean): { home?: string; rules: number } {
    const at = this.get(normalizePrompt(app))?.versions.at(-1)?.createdAt
    return { ...(!home && at && { home: at }), rules: this.rulesRev(app) }
  }

  /** Each box's changes that Undo can take back, oldest first: what each was and when. */
  past(app: string): Record<BoxName, Past[]> {
    const s = this.states.get(normalizePrompt(app))
    return Object.fromEntries(BOXES.map((b) => [b, (s?.[b] ?? []).map((x) => ({ what: x.what ?? 'A change', at: x.at }))])) as Record<BoxName, Past[]>
  }

  /** Put a box back as it was before its last change; an ID it drops stays used. Why not, or null. */
  undoBox(app: string, box: BoxName): string | null {
    const st = this.states.get(normalizePrompt(app))?.[box]?.pop()
    if (!st) return 'nothing to undo'
    const b = this.own(app), then = new Set(st.list.map(idOf)), gone = new Set([...st.gone, ...b.gone[box]])
    for (const x of this.list(app, box)) if (!then.has(idOf(x))) gone.add(idOf(x))
    b[box] = st.list
    b.gone[box] = [...gone].filter((x) => !then.has(x))
    // Back to that state: a mock drawn from it is no longer old.
    b.revs = Math.max(b.revs ?? 0, b.rev ?? 0)
    b.rev = st.rev ?? 0
    this.save()
    return null
  }

  /** The paper every model call reads: the screens' titles and lines, Rules, and Home's showing HTML with no rule tags
   *  (one from before kept them), so a rule is said in Rules alone. */
  paper(app: string, device?: Device): Paper {
    const home = this.get(normalizePrompt(app))?.versions.at(-1)?.html
    return { app, device, ...screenList(this.mockup(app)), rules: this.boxesOf(app).rules, ...(home != null && { home: withoutRules(home) }) }
  }

  map(app: string): { root: string; entries: CacheEntry[]; boxes: Boxes } {
    const root = normalizePrompt(app)
    return { root, entries: this.mockup(root), boxes: this.boxesOf(app) }
  }

  /** A box's entries, oldest first. */
  list(app: string, box: BoxName): Entry[] {
    return this.boxesOf(app)[box]
  }

  /** A free ID for a new entry, from its words: up to 3 of them, then -2, -3… if taken or used before. */
  freeId(app: string, box: BoxName, words: string): string {
    return uniqueName(nameFrom(words).split('-').slice(0, 3).join('-'), new Set([...this.list(app, box).map(idOf), ...this.boxesOf(app).gone[box]]))
  }

  /** Why an ID cannot be a new entry of a box (a bad ID, one in use or used before, a full box), or null. */
  private refuseNew(app: string, box: BoxName, id: string): string | null {
    const have = this.list(app, box).map(idOf)
    if (!isId(id)) return `"${id}" is no ID (1 to 4 lowercase words joined by dashes)`
    if (have.includes(id) || this.boxesOf(app).gone[box].includes(id)) return `${box} already has or had ${id}`
    return have.length >= LIMITS[box] ? `${box} is full (${LIMITS[box]})` : null
  }

  /** Add, change or delete a rule within the limits. Returns why not, or null. */
  setBox(app: string, op: 'add' | 'set' | 'delete', box: BoxName, entry: EntryBody, by: Mark['by']): string | null {
    const b = this.own(app), list = b[box]
    const i = list.findIndex((x) => x.id === entry.id)
    const why = op === 'add' ? this.refuseNew(app, box, entry.id) : i < 0 ? `${box} has no ${entry.id}` : null
    const body = op === 'delete' ? null : ruleBody(entry.text)
    if (why || typeof body === 'string') return why ?? (body as string)
    this.keep(app, box, `${by === 'user' ? 'You' : 'Home'} ${op === 'add' ? 'added' : op === 'set' ? 'changed' : 'deleted'} ${entry.id}`)
    if (!body) {
      list.splice(i, 1)
      b.gone[box].push(entry.id)
    } else {
      const x: Rule = { id: entry.id, ...body, ...mark(by) }
      if (op === 'add') list.push(x); else list[i] = x
    }
    this.save()
    return null
  }

  /** The user looked at a box: its entries (or those with `ids`) are no longer new. */
  markSeen(app: string, box: BoxName, ids?: string[]) {
    for (const x of this.list(app, box)) if (!ids || ids.includes(x.id)) x.seen = true
    this.save()
  }
}

const mark = (by: Mark['by']): Mark => ({ by, at: new Date().toISOString(), seen: by === 'user' })

/** Why a line (a rule) cannot be stored, or null. */
export function refuseLine(text: unknown): string | null {
  if (typeof text !== 'string' || !text.trim() || /\n/.test(text.trim())) return 'a line must be one line of text'
  return text.trim().length > LIMITS.line ? `a line must be at most ${LIMITS.line} characters` : null
}

const ruleBody = (text: unknown) => refuseLine(text) ?? { text: (text as string).trim() }
