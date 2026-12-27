// Cache keys: how a screen's prompts become the key it is stored under.
// Runs in the browser as well as on the server, so it uses no Node or Bun APIs.

import { isDevice, type Device } from './frame.ts'

/**
 * The most characters a request may send: a project's prompt (`app`), a mock's `key` (a click's `from` too), an action.
 * `normal`: a new project's prompt normalized, which can be longer than typed (… becomes ...); a key is that and a name.
 */
export const CHARS = { app: 2000, normal: 30_000, key: 31_000, action: 500 }

/**
 * Which project: one sentence may have a project at each size. The first is its sentence alone; one at another size
 * has the size after it, `A plant care app. [small-phone]`. `app` is this everywhere; only what a person or a model
 * reads, and the samples, go by the sentence (`sentenceOf`).
 */
export const sizedApp = (sentence: string, device: Device) => `${sentence} [${device}]`
/** An `app`'s sentence, its size left out. */
export function sentenceOf(app: string): string {
  const m = /^([\s\S]*\S)\s*\[([a-z-]+)\]$/.exec(app.trim())
  return m && isDevice(m[2]) ? m[1]! : app
}

/** Lowercase, Unicode-normalized, single-spaced, without trailing punctuation. » becomes >, as it separates key parts. */
export function normalizePrompt(s: string): string {
  const t = s.normalize('NFKC').toLowerCase().replace(/»/g, '>').replace(/\s+/g, ' ').trim()
  let end = t.length
  while (end > 0 && ' .!?;:,'.includes(t[end - 1]!)) end--
  return t.slice(0, end)
}

/**
 * A link by name: `@sleep-report` for a screen the mockup has (made or planned), or
 * `@sleep-report: what the screen shows` for one it does not have yet. Null for a plain prompt.
 */
export function screenRef(action: string): { name: string; prompt: string } | null {
  const m = action.trim().match(/^@([a-z0-9][a-z0-9_-]*)\s*(?::\s*([\s\S]*))?$/i)
  return m ? { name: m[1]!.toLowerCase(), prompt: (m[2] ?? '').trim() } : null
}

/** A name in words: `sleep-report` becomes "sleep report". */
export const nameWords = (name: string) => name.replace(/[-_]+/g, ' ')

/** The action as stored: null for the first screen, whether asked for as no action, "home" or "@home". */
export const canonicalAction = (action: string | null): string | null => (!action?.trim() || normalizePrompt(action) === 'home' || screenRef(action)?.name === 'home' ? null : action)

/** The cache key: the normalized product prompt, plus `@name` for a screen opened by name. */
export function screenKey(app: string, action: string | null): string {
  const ref = canonicalAction(action) && screenRef(action!)
  return ref ? `${normalizePrompt(app)} » @${ref.name}` : normalizePrompt(app)
}

/** True for the action that goes back to the screen that opened this one: `back`. */
export const isBack = (action: string) => normalizePrompt(action) === 'back'

/** Where a control's action leads in the player: back, a screen by name (`home` too), or nowhere (plain text, as in the app). */
export function linkTarget(action: string): { back: true } | { name: string } | null {
  if (isBack(action)) return { back: true }
  if (!canonicalAction(action)) return { name: 'home' }
  const ref = screenRef(action)
  return ref ? { name: ref.name } : null
}

/** The limits on Rules: a full box refuses a new rule; a rule is one line. */
export const LIMITS = { rules: 20, line: 120 }

/** Undo of a box goes back this many changes; a screen keeps VERSIONS versions (`versions` and `redo` together). */
export const BOX_STATES = 10
export const VERSIONS = 10

/** A box entry's ID: 1 to 4 lowercase words joined by dashes. */
export const isId = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+){0,3}$/.test(s)
