// The work behind a mock: the streaming of one design (a new screen, an Edit, Another, Draw again) as NDJSON, and
// Home's picked rules. server.ts's routes call what `drawing` returns.
// In a starter's mockup a recording answers where a model would be called (spec/public.md, Recordings).

import {
  DEFAULT_DEVICE, HOME_LINE, HOME_NAME, NAME_CHARS, REDRAW, REDRAW_HOME, STARTERS, canonicalAction, cleanName, drawRequest, editRequest, generateScreen,
  isDevice, normalizePrompt, plannedScreens, promptFromLabel, recordedDesign, ProviderError, recordingFor, screenKey, screenRef,
  sentenceKey, sentenceOf, sizeIn, sizeOf,
  type CacheEntry, type Device, type Io, type ModelId, type Recorded, type Recording, type ScreenCache, type Version,
} from '@uxwoz/core'
import { setBody } from './body.ts'

/** One line of a /api/screen or /api/revise NDJSON stream (spec/code-contract.md): one design. */
export type ScreenEvent =
  | { type: 'meta'; key: string; cached: boolean }
  | { type: 'chunk'; text: string }
  | { type: 'version'; version: Version }
  | { type: 'done'; entry: CacheEntry; rules?: boolean }
  | { type: 'error'; message: string }

/** What a revise asks for: an Edit (`change`), Draw again (`prompt`), Redraw old mocks (`redraw`), or Another (null). */
export type Revise = { change: string } | { prompt: string } | { redraw: true } | null

/** The starter whose sentence a project has, at any size. */
export const starterOf = (app: string) => STARTERS.find((s) => sentenceKey(s.prompt) === sentenceKey(app))
/** Why Draw again on Home is refused: another project has the new words at this one's size. */
export const WORDS_TAKEN = 'You have another project with these words at this size.'

const shown = (e: CacheEntry) => ({ id: e.name ?? HOME_NAME, line: e.action ?? HOME_LINE, html: e.versions.at(-1)?.html ?? '' })
const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

/** A refusal in our own words (the meter's, thrown by a person's `allow`): `plainOf` passes it as it is. */
export class Refusal extends Error {}

/**
 * What the browser reads when a design fails (the page puts it after *Could not draw this mock:*): plain words, never
 * the provider's own error, its JSON, a parse error or a network error, which only the log keeps. A `Refusal` is ours
 * already and passes as it is; anything else that is not a provider's gets the generic phrase.
 */
export function plainOf(err: unknown): string {
  if (err instanceof Refusal) return err.message
  if (!(err instanceof ProviderError)) return 'something went wrong, try again'
  const m = err.message
  if (/is not set|^no model/.test(m)) return 'live designs are not set up on this server'
  if (/^no complete screen within/.test(m)) return 'the model took too long, try again'
  if (err.status != null || /stream error/.test(m)) return 'the model is busy, try again in a minute'
  return 'the design came back unfinished, try again'
}

export function ndjson(events: AsyncIterable<ScreenEvent>): Response {
  const enc = new TextEncoder()
  const body = new ReadableStream({
    async start(controller) {
      // Once the browser has gone, writing throws; keep draining, so the generator still stores a design that finished.
      let open = true
      const send = (ev: ScreenEvent) => {
        if (!open) return
        try { controller.enqueue(enc.encode(JSON.stringify(ev) + '\n')) } catch { open = false }
      }
      try {
        for await (const ev of events) send(ev)
      } catch (err) {
        console.warn(`screen stream failed: ${err}`)
        send({ type: 'error', message: plainOf(err) })
      } finally {
        if (open) try { controller.close() } catch { /* already closed */ }
      }
    },
  })
  return new Response(body, { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' } })
}

/** A recorded call to replay: it cost nothing this time. */
const free = (r: Recorded | null): Recorded | undefined => (r ? { ...r, final: { ...r.final, costUsd: 0 } } : undefined)

/** The screens of every mockup on a desk, drawn one design at a time (`generate`: a test's own). */
export function drawing(cache: ScreenCache, io: Omit<Io, 'log'>, log: (m: string) => void, generate = generateScreen) {
  /** A failure's words for the browser. */
  const said = plainOf
  /** The screens being drawn now (a new screen, a revise), by key; a new Home with its project's id and size. */
  const drawingNow = new Map<string, { app: string; device: Device } | null>()

  /** A mockup's size: its first screen's. */
  const deviceOf = (app: string): Device | undefined => sizeOf(cache.get(normalizePrompt(app)))
  /** The size a new Home is drawn at: the one in its project's id, else the one asked for. */
  const homeSize = (app: string, asked: Device): Device => sizeIn(app) ?? asked
  /** The mockup's recording, if its prompt is a starter's and its size has one. */
  const recOf = (app: string, device = deviceOf(app)): Recording | null => recordingFor(sentenceOf(app), device)

  /** The recorded first design of a new screen, or null. */
  function recordedFirst(app: string, action: string | null, device: Device): Recorded | null {
    const rec = recOf(app, device), ref = action && screenRef(action)
    if (!rec || (action && !ref)) return null
    return recordedDesign(rec, ref ? ref.name : null, 0)
  }
  /** The recorded Another of `entry`: a recorded screen with one design in its History, from its first words. */
  function recordedAnother(entry: CacheEntry): Recorded | null {
    const rec = recOf(entry.app), all = [...entry.versions, ...entry.redo ?? []], v = all[0]
    if (!rec || all.length !== 1 || !v || v.feedback || v.prompt) return null
    return recordedDesign(rec, entry.name ?? null, 1)
  }
  /** The id of a sentence's project at a size: the one there (or being drawn now), else a free one for it. `not`: a
   *  project left out, by its Home's key. */
  function idFor(app: string, device: Device, not?: string): { id: string; there: boolean } {
    const have = cache.sized(app, device, not)
    if (have) return { id: have.app, there: true }
    for (const d of drawingNow.values()) if (d?.device === device && sentenceKey(d.app) === sentenceKey(app)) return { id: d.app, there: true }
    return { id: cache.freeApp(app, device, (key) => drawingNow.has(key), not), there: false }
  }
  /**
   * The id a request for a Home works on (`/api/screen` with no action and a `device`): the one it names, unless the
   * Home there, or being drawn, has another size; then the sentence's project at that size, or a free id. A page's id is
   * from its last map, and another tab may have taken it since.
   */
  function homeId(b: any): string | null {
    if (typeof b?.app !== 'string' || !isDevice(b.device) || canonicalAction(typeof b.action === 'string' ? b.action : null) != null) return null
    const app = b.app.trim(), key = normalizePrompt(app), size = sizeOf(cache.get(key)) ?? drawingNow.get(key)?.device
    return size && size !== b.device ? idFor(app, b.device).id : null
  }
  /** Give the request that id, before anything reads its body: the gate, the meter and the route then see one project. */
  function settle(path: string, req: Request, b: any) {
    const app = path === '/api/screen' ? homeId(b) : null
    if (app == null) return
    b.app = app
    setBody(req, b)
  }
  /** The id a project takes when Draw again gives its Home new words, at its own size; null when another project has it. */
  function renamed(home: CacheEntry, words: string): string | null {
    const { id, there } = idFor(words, sizeOf(home) ?? DEFAULT_DEVICE, home.key)
    return there ? null : id
  }
  /** One mockup as every reply that carries it sends it: its screens, Rules and Rules' Undo. */
  const mapOf = (app: string) => ({ ...cache.map(app), past: cache.past(app) })

  /** The rules Home's reply picked go to Rules as one change; a line Rules refuses (a bad ID, too long, a full box) is left out. */
  function pickRules(app: string, rules: { id: string; text: string }[]): number {
    if (!rules.length) return 0
    const whys = cache.group(() => rules.map((r) => cache.setBox(app, 'add', 'rules', r, 'filing')), undefined, 'Home picked the rules')
    const refused = rules.flatMap((r, i) => (whys[i] ? [`"${r.id}: ${r.text}": ${whys[i]}`] : []))
    log(`home picked ${rules.length - refused.length} rules${refused.length ? `, refused ${refused.join('; ')}` : ''}`)
    return rules.length - refused.length
  }

  /** A new project's name: a starter's label, else the one the model wrote with Home, else none. */
  const nameFor = (app: string, project?: string) => starterOf(app)?.label ?? ([...cleanName(project ?? '')].slice(0, NAME_CHARS).join('').trim() || undefined)

  /** Mark a key as being drawn while `events` run. */
  async function* drawingKey<T>(key: string, events: AsyncGenerator<T>, home: { app: string; device: Device } | null = null): AsyncGenerator<T> {
    drawingNow.set(key, home)
    try { yield* events } finally { drawingNow.delete(key) }
  }

  /** A new screen: from the cache when it is there, else one design. */
  async function* screenEvents(app: string, asked: string | null, model: ModelId, device: Device, click: { from: string; label: string } | null, signal: AbortSignal): AsyncGenerator<ScreenEvent> {
    let action = canonicalAction(asked)
    // A click counts only from a screen of this mockup.
    const fromEntry = click && cache.get(click.from)
    if (fromEntry && normalizePrompt(fromEntry.app) !== normalizePrompt(app)) click = null
    const hit = cache.find(app, action)
    const key = hit?.key ?? screenKey(app, action)
    if (hit) {
      yield { type: 'meta', key, cached: true }
      yield { type: 'done', entry: hit }
      return
    }
    const root = screenKey(app, null)
    if (action != null && !cache.get(root)) return void (yield { type: 'error', message: 'this project has no Home: it was deleted, or never made' })
    if (click && !cache.get(click.from)?.versions.length) return void (yield { type: 'error', message: 'the mock clicked in is gone' })
    // Every later screen takes the first screen's size.
    device = action != null ? deviceOf(app) ?? device : homeSize(app, device)
    // A design that finishes after its screen, the screen clicked in or its mockup was deleted is not kept.
    const since = cache.now()
    const gone = () => cache.removedSince(key, since) || cache.removedSince(root, since) || (!!click && cache.removedSince(click.from, since))
    // A screen opened by name alone is made from the planned screen's prompt, else from the words clicked.
    const ref = action && screenRef(action)
    if (ref && !ref.prompt) {
      const planned = plannedScreens(cache.map(app).entries).find((p) => p.name === ref.name)
      action = `@${ref.name}: ${planned?.action ?? promptFromLabel(ref.name, click?.label ?? '')}`
    }
    const prompt = ref ? screenRef(action!)!.prompt : null
    yield { type: 'meta', key, cached: false }
    const from = click && cache.get(click.from)
    const target = { id: ref ? ref.name : HOME_NAME, line: prompt ?? HOME_LINE }
    const recorded = recordedFirst(app, action, device)
    const parent = click && { key: click.from, label: click.label || prompt || 'home' }
    // The first screen picks its rules (SEED_RULES); no later call is asked to. What the design is drawn from, as now.
    const first = action == null
    const basis = cache.basis(app, first)
    try {
      for await (const ev of generate({ user: drawRequest(cache.paper(app, device), target, from ? { ...shown(from), label: click!.label } : null, null, first), model, device, signal, ...io, recorded: free(recorded) })) {
        if (ev.type === 'chunk') { yield { type: 'chunk', text: ev.text }; continue }
        // A finished design is paid for: keep it even if the browser left, unless its screen or mockup was deleted.
        if (gone()) return void (yield { type: 'error', message: 'this mock was deleted while it was being made' })
        const made = cache.find(app, action)
        // Rules change with it, before it is stored, so Home is drawn from them; the page fetches them. Only the Home
        // that got the seed: no later reply's rules are taken.
        const rules = first && !made ? pickRules(app, ev.rules) : 0
        const version: Version = { ...ev.version, drawnFrom: rules > 0 ? cache.basis(app, true) : basis }
        const entry = made ? cache.addVersion(made.key, version) : cache.addScreen(app, action, version, parent, first ? nameFor(app, ev.project) : undefined)
        if (!entry) return void (yield { type: 'error', message: 'no mock was made' })
        yield { type: 'version', version }
        yield { type: 'done', entry, ...(rules > 0 && { rules: true }) }
      }
    } catch (err) {
      if (signal.aborted) return
      log(`screen failed (${model}): ${message(err)}`)
      yield { type: 'error', message: said(err) }
    }
  }

  /** A new version: an Edit (`change`), Draw again (`prompt`; Home's are the mockup's new sentence, its name stays), Redraw old mocks (`redraw`:
   *  an Edit with REDRAW) or Another (null). */
  async function* reviseEvents(entry: CacheEntry, ask: Revise, model: ModelId, signal: AbortSignal): AsyncGenerator<ScreenEvent> {
    const home = entry.key === normalizePrompt(entry.app)
    const redraw = !!ask && 'redraw' in ask
    const change = ask && 'change' in ask ? ask.change : redraw ? (home ? REDRAW_HOME : REDRAW) : null, words = ask && 'prompt' in ask ? ask.prompt : null
    yield { type: 'meta', key: entry.key, cached: false }
    const device = entry.versions.at(-1)?.device ?? deviceOf(entry.app) ?? DEFAULT_DEVICE
    const parent = entry.parent && cache.get(entry.parent.key)
    const from = parent?.versions.length ? { ...shown(parent), label: entry.parent!.label } : null
    const paper = cache.paper(entry.app, device)
    const user = change ? editRequest(paper, shown(entry), change)
      : words != null ? drawRequest(home ? { ...paper, app: sentenceOf(words) } : paper, { id: entry.name ?? HOME_NAME, line: home ? HOME_LINE : words }, from)
      : drawRequest(paper, shown(entry), from, shown(entry).html)
    const recorded = ask ? null : recordedAnother(entry)
    const basis = cache.basis(entry.app, home)
    try {
      for await (const ev of generate({ user, model, device, signal, ...io, recorded: free(recorded) })) {
        if (ev.type === 'chunk') { yield { type: 'chunk', text: ev.text }; continue }
        const version: Version = { ...ev.version, drawnFrom: basis, ...(redraw ? { redraw: true } : change && { feedback: change }), ...(words != null && { prompt: words }) }
        let key = entry.key
        if (words != null && cache.get(key)) {
          // Draw again: the new words are the screen's prompt; Home's are the mockup's sentence.
          if (!home) entry.action = words
          else {
            const id = renamed(entry, words)
            if (!id) return void (yield { type: 'error', message: WORDS_TAKEN })
            try { cache.rename(entry.app, id) } catch (err) { return void (yield { type: 'error', message: message(err) }) }
            key = normalizePrompt(id)
          }
        }
        const stored = cache.addVersion(key, version)
        if (signal.aborted) return
        if (!stored) return void (yield { type: 'error', message: 'this mock was deleted while it was being changed' })
        yield { type: 'version', version }
        yield { type: 'done', entry: stored }
      }
    } catch (err) {
      if (signal.aborted) return
      log(`revise failed (${model}): ${message(err)}`)
      yield { type: 'error', message: said(err) }
    }
  }

  /**
   * Whether a request to `path` with JSON body `b` would be answered by a recording, with no model call: a recorded
   * screen's first design, or Another on it.
   */
  function replayed(path: string, b: any): boolean {
    if (path === '/api/screen') {
      const app = typeof b?.app === 'string' ? b.app.trim() : ''
      const action = canonicalAction(typeof b?.action === 'string' && b.action.trim() ? b.action.trim() : null)
      const device = action != null ? deviceOf(app) : homeSize(app, isDevice(b?.device) ? b.device : DEFAULT_DEVICE)
      return !!app && !!device && !!recordedFirst(app, action, device)
    }
    const entry = cache.get(String(b?.key ?? ''))
    if (!entry?.versions.length) return false
    // A Redraw is an Edit, never Another: it is always a live call.
    return path === '/api/revise' && b?.change == null && b?.prompt == null && b?.redraw == null && !!recordedAnother(entry)
  }

  return {
    mapOf, idFor, settle, renamed, replayed, drawingNow: (key: string) => drawingNow.has(key),
    screenEvents: (...a: Parameters<typeof screenEvents>) => {
      const [app, asked, , device] = a, action = canonicalAction(asked)
      return drawingKey(screenKey(app, action), screenEvents(...a), action == null && !cache.find(app, null) ? { app, device: homeSize(app, device) } : null)
    },
    reviseEvents: (...a: Parameters<typeof reviseEvents>) => drawingKey(a[0].key, reviseEvents(...a)),
  }
}

