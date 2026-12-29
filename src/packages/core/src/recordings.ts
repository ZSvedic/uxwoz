// The starters' recordings (spec/public.md, Recordings): what the models said for each starter at each size,
// read from recordings/<id>.<device>.json, and which recorded call answers a design. Server
// only: it reads files, so it is not in the browser's imports.

import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { extractFragment, isDevice, type Device } from './frame.ts'
import { withoutRules } from './reader.ts'
import { normalizePrompt, screenRef } from './keys.ts'
import { AI_LINE, SEED_RULES, SYSTEM_PROMPT } from './prompt.ts'
import type { Recorded } from './providers.ts'
import { STARTERS, type Starter } from './starters.ts'
import { HOME_NAME, linksIn } from './tree.ts'

/** Recordings live at the repo's root, beside cassettes/ (in the image too). */
export const RECORDINGS_DIR = resolve(import.meta.dir, '../../../../recordings')

/** How many designs a recorded screen has: the first, and Another on it. */
export const RECORDED_DESIGNS = 2

export interface Recording {
  starter: string
  device: Device
  prompt: string
  promptHash: string
  recordedAt: string
  /** Two clicks deep, by name: Home (as `home`), every @name a Home design links to, every @name those screens' designs link to. `action` opens the screen, null for Home. */
  screens: Record<string, { action: string | null; designs: Recorded[] }>
}

/** A recording's file name. */
export const recordingFile = (starter: string, device: Device) => `${starter}.${device}.json`
/** A recording's place in the map: its normalized prompt and its device. */
const slot = (prompt: string, device: Device) => `${normalizePrompt(prompt)}\n${device}`

/** A short hash of the system prompt, Home's seed of rules and the AI lines: a recording made with another prompt is out of date. */
export const promptHash = (system = SYSTEM_PROMPT, seed = SEED_RULES, ai = AI_LINE) => createHash('sha256').update([system, seed, ai].join('\n')).digest('hex').slice(0, 16)

/** The reply a recorded design streamed, as the model wrote it (Home's rule tags in it). */
export const recordedReply = (r: Recorded) => extractFragment(r.events.map(([, text]) => text).join(''))
/** The screen a recorded design draws, as the app stores it: its rule tags left out (generateScreen). */
export const recordedHtml = (r: Recorded) => withoutRules(recordedReply(r))

/** The names a screen links to by @name, home left out, in order. */
export function linkedNames(html: string): string[] {
  const names = linksIn(html).map((l) => screenRef(l.action)?.name).filter((n): n is string => !!n && n !== HOME_NAME)
  return [...new Set(names)]
}
/** The names a recorded screen's designs link to. */
const linkedFrom = (s: Recording['screens'][string] | undefined) => [...new Set((s?.designs ?? []).flatMap((d) => (d?.events ? linkedNames(recordedHtml(d)) : [])))]

/** Every recording in `dir` by its starter's prompt and device; a file of no starter, misnamed or unreadable is left out with a log line. */
export function loadRecordings(dir = RECORDINGS_DIR, log: (m: string) => void = console.warn): Map<string, Recording> {
  const out = new Map<string, Recording>()
  if (!existsSync(dir)) return out
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    try {
      const rec = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Recording
      const starter = STARTERS.find((s) => s.id === rec.starter)
      if (!starter || normalizePrompt(starter.prompt) !== normalizePrompt(rec.prompt)) { log(`recording ${f} is for no starter: left out`); continue }
      if (!isDevice(rec.device) || f !== recordingFile(rec.starter, rec.device)) { log(`recording ${f} is not named <starter>.<device>.json: left out`); continue }
      out.set(slot(rec.prompt, rec.device), rec)
    } catch (err) {
      log(`recording ${f} is unreadable (${err}): left out`)
    }
  }
  return out
}

let loaded: Map<string, Recording> | null = null
/** The recordings in recordings/, read once. */
export const recordings = () => (loaded ??= loadRecordings())
/** Use these recordings instead of the files (the recording script uses none, so it never replays an old one). */
export const setRecordings = (all: Map<string, Recording>) => { loaded = all }

/** The recording for a mockup whose normalized prompt is a starter's, at its device; else null. */
export const recordingFor = (prompt: string, device: Device | undefined, all = recordings()): Recording | null =>
  (device && all.get(slot(prompt, device))) || null

/** A recorded screen's design: 0 its first, 1 Another on it; null when there is none. */
export const recordedDesign = (rec: Recording, name: string | null, nth: number): Recorded | null =>
  rec.screens[(name ?? HOME_NAME).toLowerCase()]?.designs[nth] ?? null

/** False when a recording was made with another system prompt than today's. */
export const startersCurrent = (all = recordings()) => [...all.values()].every((r) => r.promptHash === promptHash())

/** What a recording lacks against the spec, one line each; empty when it is complete. */
export function recordingProblems(rec: Recording, starter: Starter | undefined = STARTERS.find((s) => s.id === rec.starter)): string[] {
  const out: string[] = []
  if (!starter) return [`no starter ${rec.starter}`]
  if (rec.prompt !== starter.prompt) out.push('the prompt is not the starter\'s')
  if (!isDevice(rec.device)) out.push(`no device ${rec.device}`)
  if (!/^[0-9a-f]{16}$/.test(rec.promptHash ?? '')) out.push('no promptHash')
  if (Number.isNaN(Date.parse(rec.recordedAt))) out.push('no recordedAt')
  const complete = (r: Recorded | undefined, what: string) => {
    if (!r || !Array.isArray(r.events) || !r.events.length) return void out.push(`${what}: no events`)
    if (r.events.some(([ms, text], i) => typeof ms !== 'number' || typeof text !== 'string' || (i > 0 && ms < r.events[i - 1]![0]))) out.push(`${what}: events out of order`)
    if (r.final?.type !== 'final' || r.final.finishReason !== 'stop') out.push(`${what}: not finished`)
  }
  const home = rec.screens?.[HOME_NAME]
  if (!home) out.push('no home')
  for (const [name, s] of Object.entries(rec.screens ?? {})) {
    if (s.designs?.length !== RECORDED_DESIGNS) out.push(`${name}: ${s.designs?.length ?? 0} designs, not ${RECORDED_DESIGNS}`)
    s.designs?.forEach((d, i) => { complete(d, `${name} design ${i}`); if (d?.events?.length && !recordedHtml(d).trim()) out.push(`${name} design ${i}: empty`) })
    if (name !== HOME_NAME && !screenRef(s.action ?? '')) out.push(`${name}: action is not an @name`)
  }
  // Two clicks deep (XWZ085): what Home links to, and what those screens link to.
  const near = linkedFrom(home), missing = new Set<string>()
  for (const [from, names] of [[HOME_NAME, near], ...near.map((n) => [`@${n}`, linkedFrom(rec.screens[n])] as const)] as const) {
    for (const n of names) if (!rec.screens[n] && !missing.has(n)) { missing.add(n); out.push(`${from} links to @${n}, which has no recording`) }
  }
  return out
}

/**
 * Why a new design of mock `name` does not fit the file it goes into (`starters:record --only`), or null: it links to a
 * mock with no recording that the old designs did not link to, or it drops the only way to a recorded one. `rec` is the
 * file as made so far, `old` as it was, `next` the names still to be recorded in this run.
 */
export function redrawProblem(old: Recording, rec: Recording, name: string, html: string, next: string[] = []): string | null {
  const before = linkedFrom(old.screens[name]), now = linkedNames(html)
  const stray = now.find((n) => n !== name && !rec.screens[n] && !before.includes(n) && !next.includes(n))
  if (stray) return `links to @${stray}, which has no recording`
  const lost = before.find((n) => rec.screens[n] && !now.includes(n) && !Object.entries(rec.screens).some(([k, s]) => k !== name && k !== n && linkedFrom(s).includes(n)))
  return lost ? `no longer leads to @${lost}` : null
}

/** What is wrong with a file some mocks of which were drawn again, one line each: a new link to a mock with no recording, a mock no click from Home reaches. */
export function redrawnProblems(old: Recording, rec: Recording): string[] {
  const out: string[] = []
  for (const [name, s] of Object.entries(rec.screens)) {
    const before = linkedFrom(old.screens[name])
    for (const n of linkedFrom(s)) if (!rec.screens[n] && !before.includes(n)) out.push(`@${name} links to @${n}, which has no recording`)
  }
  const reached = new Set([HOME_NAME])
  for (const name of reached) for (const n of linkedFrom(rec.screens[name])) if (rec.screens[n]) reached.add(n)
  for (const n of Object.keys(rec.screens)) if (!reached.has(n)) out.push(`nothing leads to @${n}`)
  return out
}
