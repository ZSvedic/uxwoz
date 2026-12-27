// What a flipped card says (spec/behavior.md, The buttons under a mock, and Boxes): History's list and its marks, when
// Undo and Redo are live, when 🎲 asks for new words, Info's fields, a box's buttons, a box's name, the scroll edges.
// No DOM: cards.ts and boxes.ts draw them.

import { BOX_STATES, LIMITS, sentenceOf } from '@uxwoz/core/keys'
import { oldMocks } from '@uxwoz/core/tree'
import type { Boxes, CacheEntry, Past, Version } from '@uxwoz/core'
import type { Box } from './boxes.ts'

/** The card a mock or a box flips to; `describe` is 🎲's *Describe it differently*. */
export type Tool = 'edit' | 'history' | 'info' | 'describe'

/** A button under a mock or a box: name, icon, label, tooltip. */
export type Button = [string, string, string, string]

export const MOCK_BUTTONS: Button[] = [
  ['another', '🎲', 'Another', 'Another design of this mock, from the same words'],
  ['edit', '✏️', 'Edit', 'Say what should change'],
  ['history', '⏪', 'History', 'Undo, Redo and every version'],
  ['info', 'ℹ️', 'Info', 'What it was asked for and how it was drawn'],
]
/** A box's buttons: its own first (Add rule), then History and Info. */
export function boxButtons(_box: Box): Button[] {
  return [['add', '➕', 'Add rule', 'Add an empty rule at the end'], ...MOCK_BUTTONS.slice(2)]
}

/** The words in an Edit or Describe field: `sent` once a draw was asked for with them, the newest version then. */
export interface Draft { text: string; sent?: string }
/** The drafts a page before this one kept for this tab, by target; anything else in the storage is none. */
export function draftsOf(kept: string | null): Map<string, Draft> {
  try { return new Map((JSON.parse(kept ?? '[]') as [string, Draft][]).filter(([id, d]) => typeof id === 'string' && typeof d?.text === 'string')) } catch { return new Map() }
}
/** The words sent are in the mock already: a version made since has them (the page closed before it heard). */
export const arrived = (e: CacheEntry, d: Draft) => d.sent != null
  && [...e.versions, ...e.redo ?? []].some((v) => v.createdAt > d.sent! && [v.feedback, v.prompt].includes(d.text.trim()))

/** The button that shows pressed (dark) while a card is flipped: *Describe it differently* is 🎲's. */
export const pressedOf = (tool: Tool | null) => (tool === 'describe' ? 'another' : tool)

/** 🎲 after two designs from the same words asks for new words; an Edit does not count. */
export const anotherAsks = (e: CacheEntry) => (e.draws ?? 1) >= 2

/** How long ago, in words: *just now*, *6 min ago*, *2 h ago*, else the day. */
export function ago(at: string | undefined, now = Date.now()): string {
  if (!at) return ''
  const s = (now - Date.parse(at)) / 1000
  if (!(s >= 0)) return new Date(at).toLocaleDateString()
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return new Date(at).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export interface Row { label: string; when: string; at: string; showing: boolean; undone?: boolean }

/** A version's words in History. */
function versionLabel(v: Version, first: boolean): string {
  if (v.redraw) return 'Redrawn to match Home and Rules'
  if (v.feedback) return `${v.by === 'fixer' ? 'Fixer' : 'Edit'}: ${v.feedback}` // 'fixer' only in stored files: the fixer is gone
  if (v.prompt) return `New words: ${v.prompt}`
  return first ? 'First design' : 'Another design'
}

/** A mock's History: every version, newest first, the one showing marked. */
export function versionRows(e: CacheEntry, now = Date.now()): Row[] {
  const showing = e.versions.at(-1)
  return [...e.versions, ...e.redo ?? []].map((v, i) => ({ label: versionLabel(v, i === 0), at: v.createdAt, when: ago(v.createdAt, now), showing: v === showing })).reverse()
}

/** Undo has a version before the one showing; Redo one after it, which it shows (`at`). */
export const undoLive = (e: CacheEntry) => e.versions.length > 1
export const redoAt = (e: CacheEntry) => e.redo?.[0]?.createdAt ?? null

/** A box's History: the changes Undo can take back, newest first. */
export function boxRows(_box: Box, past: Past[], now = Date.now()): Row[] {
  return [...past].reverse().map((x) => ({ label: x.what, at: x.at ?? '', when: ago(x.at, now), showing: false }))
}

/** A box's Undo is live: a change to take back. */
export const boxUndoLive = (past: Past[]) => past.length > 0

export type Fields = [string, string][]

const fmtS = (ms: number) => `${(ms / 1000).toFixed(1)} s`
export const fmtUsd = (v: number) => `$${v < 0.01 ? v.toFixed(4) : v.toFixed(3)}`

/** A mock's Info: Asked for, Drawn as, Link ID, Reached by, Model, and Old when it is (isOld); before its first design
 *  only what its link says. `parent`: its tree
 *  parent's name and the click's words; `model`: a model's label by its ID. */
export function mockFields(e: CacheEntry, parent: { name: string; label: string } | null, model: (id: string) => string, old = false): Fields {
  const v = e.versions.at(-1)
  const home = e.action == null
  return [
    ['Asked for', v?.prompt ?? e.action ?? sentenceOf(e.app)],
    ...v ? [['Drawn as', v.idea || '–'] as [string, string]] : [],
    ['Link ID', `@${e.name ?? 'home'}`],
    ['Reached by', parent ? `${parent.label || 'A click'} in ${parent.name}` : e.action ? '–' : 'Home: the project opens here'],
    ...v ? [['Model', `${model(v.model)} in ${fmtS(v.totalMs)}${v.costUsd == null ? '' : v.costUsd === 0 ? ', free' : ` for ${v.costEstimated ? '~' : ''}${fmtUsd(v.costUsd)}`}`] as [string, string]] : [],
    ...old ? [['Old', `Drawn before ${home ? 'Rules' : 'Home or Rules'} last changed. Redraw old mocks, under Rules, draws it again.`] as [string, string]] : [],
  ]
}

/** Under Rules while some mocks are old: how many, and the button that redraws them. */
export const oldLine = (n: number) => `${n} ${n === 1 ? 'mock was' : 'mocks were'} drawn before Home or Rules last changed.`
export const REDRAW_BUTTON = 'Redraw old mocks'
/** How many mocks one press of Redraw old mocks redraws after Home. */
export const REDRAW_AT_ONCE = 5

/** What one press redraws next: Home when it is old, else up to five old mocks, nearest Home first. Home goes alone,
 *  as the mocks after it are drawn from its new version; `afterHome`, once it went, Home is not taken again (Rules
 *  may have changed while it was drawn). */
export function redrawNext(entries: CacheEntry[], rules: number, afterHome = false): string[] {
  const old = oldMocks(entries, rules).filter((e) => !afterHome || e.action != null)
  if (old[0] && old[0].action == null) return [old[0].key]
  return old.slice(0, REDRAW_AT_ONCE).map((e) => e.key)
}

/** A box's Info: its count against its limit, a rule's limit, how many are new since the user looked, and Undo. */
export function boxFields(box: Box, b: Pick<Boxes, 'rules'>, past: Past[]): Fields {
  const list = b[box]
  return [
    ['Rules', `${list.length} of ${LIMITS[box]}`],
    ['Each rule', `at most ${LIMITS.line} characters`],
    ['New since you looked', String(list.filter((x) => x.seen === false).length)],
    ['Undo', `${past.length} of the last ${BOX_STATES} changes can be taken back`],
  ]
}

/** The card's title: *Edit Monstera*, *History of Rules*, *Info on tab-bar*. */
export function titleOf(tool: Tool, name: string): string {
  return tool === 'edit' ? `Edit ${name}` : tool === 'history' ? `History of ${name}` : tool === 'info' ? `Info on ${name}` : 'Describe it differently'
}

/** The box's name, in its header and its cards. */
export const BOX_TITLE = 'Rules'

/** The scroll edges of a card or a box's page, as a mock's frame works them out: more above, more below. */
export const edgesOf = (s: { scrollTop: number; clientHeight: number; scrollHeight: number }) =>
  ({ above: s.scrollTop > 1, below: s.scrollTop + s.clientHeight < s.scrollHeight - 1 })
