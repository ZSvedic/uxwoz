// What the menu's Project info page says (spec/behavior.md, The menu), worked out with no page: the name's check, the
// size, the models used, the mocks and their cost, the date. sharing.ts draws it.

import { DEVICES, LEGACY_WIDTH, type Device } from '@uxwoz/core/frame'
import type { CacheEntry } from '@uxwoz/core'
import { fmtUsd, type Fields } from './flip.ts'
import { dayOf } from './pins.ts'

/** The longest name the server takes. */
export const NAME_CHARS = 60
/** A name as it is kept: single spaces, none around it. */
export const cleanName = (typed: string) => typed.replace(/\s+/g, ' ').trim()
/** The words for a name left empty or too long; '' when it may go. */
export function nameWrong(typed: string): string {
  const n = cleanName(typed)
  return !n ? 'Type a name first.' : n.length > NAME_CHARS ? `That is over ${NAME_CHARS} characters: make it shorter.` : ''
}

/** *Small phone, 360 × 500*; a project from before sizes has a width only. */
export const sizeLine = (d?: Device) => (d ? `${DEVICES[d].label}, ${DEVICES[d].width} × ${DEVICES[d].height}` : `${LEGACY_WIDTH} px wide`)

/** Size, Model, Mocks and Made, over every version kept, the undone ones too. `home`: Home's key; `model`: a model's label by its ID. */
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
    ['Made', made ? dayOf(made, now) : ''],
  ]
}
