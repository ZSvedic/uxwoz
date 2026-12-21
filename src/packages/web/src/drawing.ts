// The work behind a mock: the streaming of one design (a new screen, an Edit, Another, Draw again) as NDJSON, and
// Home's picked rules. server.ts's routes call what `drawing` returns.
// In a starter's mockup a recording answers where a model would be called (spec/public.md, Recordings).

import {
  ALTERNATIVE_REQUEST, DEFAULT_DEVICE, HOME_LINE, HOME_NAME, REDRAW, REDRAW_HOME, canonicalAction, drawRequest, editRequest, generateScreen,
  isDevice, normalizePrompt, plannedScreens, promptFromLabel, recordedDesign, ProviderError, recordingFor, screenKey, screenRef,
  type CacheEntry, type Device, type Io, type ModelId, type Recorded, type Recording, type ScreenCache, type Version,
} from '@uxwoz/core'

/** One line of a /api/screen or /api/revise NDJSON stream (spec/code-contract.md): one design. */
export type ScreenEvent =
  | { type: 'meta'; key: string; cached: boolean }
  | { type: 'chunk'; text: string }
  | { type: 'version'; version: Version }
  | { type: 'done'; entry: CacheEntry; rules?: boolean }
  | { type: 'error'; message: string }

/** What a revise asks for: an Edit (`change`), Draw again (`prompt`), Redraw old mocks (`redraw`), or Another (null). */
export type Revise = { change: string } | { prompt: string } | { redraw: true } | null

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

/** The screens of every mockup on a desk, drawn one design at a time. */
export function drawing(cache: ScreenCache, io: Omit<Io, 'log'>, log: (m: string) => void) {
  /** A failure's words for the browser; the benchmark keeps the provider's own, for its records. */
  const said = (err: unknown) => (io.bench ? message(err) : plainOf(err))
  /** The screens being drawn now (a new screen, a revise), by key. */
  const drawingNow = new Set<string>()

  /** A mockup's size: its first screen's. */
  const deviceOf = (app: string): Device | undefined => { const e = cache.get(normalizePrompt(app)); return (e?.versions.at(-1) ?? e?.versions[0])?.device }
  /** The mockup's recording, if its prompt is a starter's and its size has one. */
  const recOf = (app: string, device = deviceOf(app)): Recording | null => recordingFor(app, device)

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

  /** Mark a key as being drawn while `events` run. */
  async function* drawingKey<T>(key: string, events: AsyncGenerator<T>): AsyncGenerator<T> {
    drawingNow.add(key)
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
    if (action != null && !cache.get(root)) return void (yield { type: 'error', message: 'this mockup has no first screen: it was deleted, or never made' })
    if (click && !cache.get(click.from)?.versions.length) return void (yield { type: 'error', message: 'the screen clicked in is gone' })
    // Every later screen takes the first screen's size.
    if (action != null) device = deviceOf(app) ?? device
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
      for await (const ev of generateScreen({ user: drawRequest(cache.paper(app, device), target, from ? { ...shown(from), label: click!.label } : null, false, first), model, device, signal, ...io, recorded: free(recorded) })) {
        if (ev.type === 'chunk') { yield { type: 'chunk', text: ev.text }; continue }
        // A finished design is paid for: keep it even if the browser left, unless its screen or mockup was deleted.
        if (gone()) return void (yield { type: 'error', message: 'this screen was deleted while it was being made' })
        const made = cache.find(app, action)
        // Rules change with it, before it is stored, so Home is drawn from them; the page fetches them. Only the Home
        // that got the seed: no later reply's rules are taken.
        const rules = first && !made ? pickRules(app, ev.rules) : 0
        const version: Version = { ...ev.version, drawnFrom: rules > 0 ? cache.basis(app, true) : basis }
        const entry = made ? cache.addVersion(made.key, version) : cache.addScreen(app, action, version, parent)
        if (!entry) return void (yield { type: 'error', message: 'no screen was made' })
        yield { type: 'version', version }
        yield { type: 'done', entry, ...(rules > 0 && { rules: true }) }
      }
    } catch (err) {
      if (signal.aborted) return
      log(`screen failed (${model}): ${message(err)}`)
      yield { type: 'error', message: said(err) }
    }
  }

  /** A new version: an Edit (`change`), Draw again (`prompt`; Home's renames the mockup), Redraw old mocks (`redraw`:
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
      : words != null ? drawRequest(home ? { ...paper, app: words } : paper, { id: entry.name ?? HOME_NAME, line: home ? HOME_LINE : words }, from)
      : `${drawRequest(paper, shown(entry), from)}\n\n${ALTERNATIVE_REQUEST}`
    const recorded = ask ? null : recordedAnother(entry)
    const basis = cache.basis(entry.app, home)
    try {
      for await (const ev of generateScreen({ user, model, device, signal, ...io, recorded: free(recorded) })) {
        if (ev.type === 'chunk') { yield { type: 'chunk', text: ev.text }; continue }
        const version: Version = { ...ev.version, drawnFrom: basis, ...(redraw ? { redraw: true } : change && { feedback: change }), ...(words != null && { prompt: words }) }
        let key = entry.key
        if (words != null && cache.get(key)) {
          // Draw again: the new words are the screen's prompt; Home's are the mockup's name.
          try {
            if (home) { cache.rename(entry.app, words); key = normalizePrompt(words) } else entry.action = words
          } catch (err) { return void (yield { type: 'error', message: message(err) }) }
        }
        const stored = cache.addVersion(key, version)
        if (signal.aborted) return
        if (!stored) return void (yield { type: 'error', message: 'this screen was deleted while it was being changed' })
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
      const device = action != null ? deviceOf(app) : isDevice(b?.device) ? b.device : DEFAULT_DEVICE
      return !!app && !!device && !!recordedFirst(app, action, device)
    }
    const entry = cache.get(String(b?.key ?? ''))
    if (!entry?.versions.length) return false
    // A Redraw is an Edit, never Another: it is always a live call.
    return path === '/api/revise' && b?.change == null && b?.prompt == null && b?.redraw == null && !!recordedAnother(entry)
  }

  return {
    mapOf, replayed, drawingNow: (key: string) => drawingNow.has(key),
    screenEvents: (...a: Parameters<typeof screenEvents>) => drawingKey(screenKey(a[0], canonicalAction(a[1])), screenEvents(...a)),
    reviseEvents: (...a: Parameters<typeof reviseEvents>) => drawingKey(a[0].key, reviseEvents(...a)),
  }
}

