// What the menu's Project info page says (spec/behavior.md, The menu), worked out with no page: the name's check, the
// size, the models used, the mocks and their cost, the date; and Share's words for each role. sharing.ts draws both.

import { DEVICES, LEGACY_WIDTH, type Device } from '@uxwoz/core/frame'
import { NAME_CHARS, cleanName } from '@uxwoz/core/keys'
import type { CacheEntry, Share } from '@uxwoz/core'
import { fmtUsd, type Fields } from './flip.ts'
import { dayOf } from './pins.ts'

/** Each role's name, in the dropdown and on its links, and what people with such a link can do. */
export const ROLES: Record<Share['role'], [name: string, can: string]> = {
  view: ['View', 'They click through the mocks.'],
  comment: ['View and comment', 'They click through the mocks and leave comments.'],
  edit: ['Edit', 'They change this project, up to the number of new mocks and changes you set.'],
}

/** The words for a name left empty or too long; '' when it may go. */
export function nameWrong(typed: string): string {
  const n = cleanName(typed)
  return !n ? 'Type a name first.' : n.length > NAME_CHARS ? `That is over ${NAME_CHARS} characters: make it shorter.` : ''
}

/** *Small phone, 360 × 500*; a project from before sizes has a width only. */
export const sizeLine = (d?: Device) => (d ? `${DEVICES[d].label}, ${DEVICES[d].width} × ${DEVICES[d].height}` : `${LEGACY_WIDTH} px wide`)

/** Size, Model, Mocks and Created, over every version kept, the undone ones too. `home`: Home's key; `model`: a model's label by its ID. */
export function projectFacts(entries: CacheEntry[], home: string, model: (id: string) => string, now = new Date()): Fields {
  const mocks = entries.filter((e) => e.versions.length).sort((a, b) => Number(b.key === home) - Number(a.key === home))
  const all = mocks.flatMap((e) => [...e.versions, ...e.redo ?? []])
  const usd = all.reduce((s, v) => s + (v.costUsd ?? 0), 0), rough = all.some((v) => v.costUsd == null || v.costEstimated)
  const cost = usd ? `, ${rough ? '~' : ''}${fmtUsd(usd)} in all` : rough ? '' : ', free'
  const made = all.map((v) => v.createdAt).sort()[0]
  return [
    ['Size', sizeLine(mocks.find((e) => e.key === home)?.versions[0]?.device)],
    ['Model', [...new Set(all.map((v) => model(v.model)))].join(', ')],
    ['Mocks', `${mocks.length} drawn${cost}`],
    ['Created', made ? dayOf(made, now) : ''],
  ]
}
