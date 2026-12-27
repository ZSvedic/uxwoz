// Cache keys: how a screen's prompts become the key it is stored under.
// Runs in the browser as well as on the server, so it uses no Node or Bun APIs.

import { DEVICES, isDevice, type Device } from './frame.ts'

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
/** An `app`'s sentence and the size after it, read as its normal form reads, so an app and its key always agree. */
function split(app: string): { sentence: string; size: Device | null } {
  let s = app.trim(), size: Device | null = null
  // Every size at the end goes, should a person have typed one too: a sentence never ends in a size.
  for (;;) {
    // NFKC makes a [ of the two wide ones.
    const i = Math.max(s.lastIndexOf('['), s.lastIndexOf('\uff3b'), s.lastIndexOf('\ufe47'))
    const m = i > 0 && /^\[([a-z-]+)\]$/.exec(normalizePrompt(s.slice(i)))
    if (!m || !isDevice(m[1])) break
    size ??= m[1]
    s = s.slice(0, i).trimEnd()
  }
  return size && normalizePrompt(s) ? { sentence: s, size } : { sentence: app, size: null }
}
/** An `app`'s sentence, its size left out. */
export const sentenceOf = (app: string) => split(app).sentence
/** The size an `app` has after its sentence; null for none. */
export const sizeIn = (app: string) => split(app).size
/** What two apps of one sentence share, whatever their sizes: the sentence, normalized. */
export const sentenceKey = (app: string) => normalizePrompt(sentenceOf(app))
/** The most a size adds to a sentence: a space, the brackets and the longest size. */
const SIZE_CHARS = 3 + Math.max(...Object.keys(DEVICES).map((d) => d.length))
/** Whether an `app` is within CHARS.app, a size after its sentence not counted. */
export const appFits = (app: string) => { const n = app.trim().length; return n <= CHARS.app || (n <= CHARS.app + SIZE_CHARS && sentenceOf(app).trim().length <= CHARS.app) }

/** The most characters of a project's name, an emoji counted as one (`nameLength`). */
export const NAME_CHARS = 60
export const nameLength = (name: string) => [...name].length
/** A project's name as stored: trimmed, on one line, single-spaced. */
export const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim()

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
