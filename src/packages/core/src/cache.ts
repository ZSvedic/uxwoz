// The screen cache: each screen, its versions (the last shows) and those Undo set aside, and the click that
// made it. Each mockup has its Rules and their last states: those are in cache-boxes.ts, whose ScreenCache
// extends the class here. A file from before format 8 is refused at load.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { VERSIONS, canonicalAction, nameWords, normalizePrompt, screenKey, screenRef, sentenceKey, sentenceOf, sizeIn, sizedApp } from './keys.ts'
import { DEFAULT_DEVICE, type Device } from './frame.ts'
import { readReply } from './reader.ts'
import { HOME_NAME, projectName, screenTree } from './tree.ts'
import type { BoxState, Boxes } from './cache-boxes.ts'

export interface Version {
  html: string
  /** A ModelId, or a model no longer offered (models.ts's RETIRED_LABELS): stored ids stay as they were. */
  model: string
  servedModel: string | null
  createdAt: string
  costUsd: number | null
  costEstimated: boolean
  /** Milliseconds to the first text chunk, and to the end. */
  firstChunkMs: number | null
  totalMs: number
  finishReason: string | null
  /** Absent on screens made before devices. */
  device?: Device
  /** The model's short name for the screen, and its design idea in one sentence. */
  name?: string
  idea?: string
  /** The controls with data-action, in order, as the server read them once (reader.ts); filled at load and save. */
  links?: Link[]
  /** The Edit request that made this version. */
  feedback?: string
  /** The new words of a Draw again that made this version. */
  prompt?: string
  /** 'fixer': a redraw the fixer asked for; its History says *Fixer: …*. Only in stored files: the fixer is gone. */
  by?: 'fixer'
  /** Made by Redraw old mocks: an Edit with REDRAW. */
  redraw?: boolean
  /**
   * What it was drawn from: Home's showing version (its `createdAt`; none on Home's own) and Rules' state
   * (`Boxes.rev`). The mock is old once either moved on (`isOld` in tree.ts). None on versions made before.
   */
  drawnFrom?: { home?: string; rules: number }
}

/** A control with data-action: its action (`@name: …`, `back`, words) and its words. */
export interface Link { action: string; label: string }

/** The screen and click that first made a screen. */
export interface Parent { key: string; label: string }

export interface CacheEntry {
  key: string
  app: string
  action: string | null
  /** The name links use (`@sleep-report`); `home` for the first screen. */
  name?: string
  /** Null for the first screen (and screens made without a click). */
  parent: Parent | null
  /** Oldest first; the last one shows. */
  versions: Version[]
  /** After an Undo, the versions newer than the one showing, oldest first; `versions` and `redo` keep VERSIONS together. */
  redo?: Version[]
  /** The designs drawn from the current prompt (an Edit is not one). */
  draws?: number
  /** The first screen only: the mockup's ID in its address (`/m/<mid>/<sid>`), 6 letters and digits, unique in the cache. */
  mid?: string
  /** The first screen only: the project's name, by the model or a person. None on projects made before: Home's name then. */
  project?: string
  /** The entry's ID in its address, 2 to 4 letters and digits, unique within its mockup. */
  sid?: string
}

/** A share link of a mockup: its role, its cap on the screens and changes it may ask for (edit links), and how much it was used. */
export interface Share { token: string; role: 'view' | 'comment' | 'edit'; createdAt: string; cap?: number; used: number; opens: number }
/**
 * What a visitor of a share link said: a comment (pinned by `about`, `tag` and `nth` to a part, by `label` to a dead
 * control). Kinds read, no longer written: a thumb, `done` (the answer to *Would you use this?*), and `dead`, an answer
 * at a dead control from before names. `resolved` is when the owner resolved it.
 */
export interface Feedback {
  id: string; at: string; visitor: string; name: string; screen: string; title: string; kind: 'comment' | 'thumb' | 'dead' | 'done' | 'gone'
  text?: string; about?: string; tag?: string; nth?: number; up?: boolean; label?: string; resolved?: string
}
/** A feedback's id: 16 hex characters, from what it is, so an old entry gets the same id on every load. */
export const feedbackId = (seed: string) => Bun.hash(seed).toString(16).padStart(16, '0').slice(-16)
/** One visit of a share link: the screens seen in order and the dead controls clicked. */
export interface Trip { id: string; visitor: string; name: string; at: string; screens: string[]; dead: string[] }
/** A mockup's handout, a link for a coding agent: its token and when it stops working. */
export interface Handout { token: string; until: string }
/**
 * A mockup's share links and what came back through them; `theme`, the theme its owner works in (the owner's page
 * sends it), which the player shows. None: Mockup. `handout`, once one was made.
 */
export interface Shared { shares: Share[]; feedback: Feedback[]; trips: Trip[]; theme?: string; handout?: Handout }

const emptyBoxes = (): Boxes => ({ rules: [], gone: { rules: [] } })

/** A short ID from a seed's hash: the shortest of `lengths` not `taken`, else from the seed again with a count. */
function shortId(seed: string, lengths: number[], taken: Set<string>): string {
  for (let k = 0; ; k++) {
    const h = BigInt.asUintN(64, BigInt(Bun.hash(k ? `${seed}#${k}` : seed))).toString(36).padStart(13, '0')
    for (const n of k ? lengths.slice(-1) : lengths) if (!taken.has(h.slice(-n))) return h.slice(-n)
  }
}

// Format 8 is one box, Rules. An older file is refused: moved aside as unreadable, as a broken file is. The last
// app that converts one is in README's "Removed, kept in Git".
const FORMAT = 8

/** A mock's key once its mockup's key goes from `from` to `to`; another mockup's key (the sentence at another size) stays. */
const rekey = (k: string, from: string, to: string) => (k === from || k.startsWith(`${from} » `) ? to + k.slice(from.length) : k)
/** Move an entry (and its parent's key) from one mockup key to another. */
const moveEntry = (e: CacheEntry, from: string, to: string, app: string) => {
  e.key = rekey(e.key, from, to)
  e.app = app
  if (e.parent) e.parent.key = rekey(e.parent.key, from, to)
}
/** A mockup's size, its Home's; undefined for one from before devices. */
export const sizeOf = (home: CacheEntry | undefined): Device | undefined => (home?.versions.at(-1) ?? home?.versions[0])?.device

/** Read a version's links again, after its HTML changed or when it has none (reader.ts). */
export const readLinks = (v: Version) => {
  // A version with no HTML string (a broken file) gets none, so the rest of the file still loads.
  if (typeof v.html === 'string') v.links = readReply(v.html).links
}

/** The screens, the file and the state every part of the cache shares; ScreenCache adds the boxes. */
export abstract class ScreenCacheBase {
  protected entries = new Map<string, CacheEntry>()
  protected boxes = new Map<string, Boxes>()
  protected states = new Map<string, { rules?: BoxState[] }>()
  private shared = new Map<string, Shared>()
  /** When each key was last deleted, on a counter, so a design still streaming cannot bring it back. */
  private removed = new Map<string, number>()
  protected clock = 0
  /** Why the cache does not write its file: it is from a newer app. */
  readonly warning: string | null = null

  constructor(private file: string | null = null) {
    if (!file || !existsSync(file)) return
    try {
      const data = JSON.parse(readFileSync(file, 'utf8'))
      if (typeof data?.version === 'number' && data.version > FORMAT) {
        this.warning = `The screen cache ${file} is from a newer version of UX Woz (format ${data.version}); it is left as it is, and nothing made now is saved.`
        console.warn(this.warning)
        this.file = null
        return
      }
      if (!(data?.version >= FORMAT)) throw new Error(`it is format ${data?.version}, from before format ${FORMAT}, which this app no longer reads (README: Removed, kept in Git)`)
      for (const e of data.entries as CacheEntry[]) this.entries.set(e.key, { name: HOME_NAME, ...e })
      for (const [root, b] of Object.entries(data.boxes ?? {}) as [string, Boxes][]) this.boxes.set(root, b)
      for (const [root, s] of Object.entries(data.states ?? {})) this.states.set(root, s as { rules?: BoxState[] })
      for (const [root, s] of Object.entries(data.shared ?? {}) as [string, Shared][]) {
        // Feedback from before ids gets one; a second entry with the same words gets its place in the list too.
        const ids = new Set<string>()
        s.feedback?.forEach((f, i) => {
          if (!f.id || ids.has(f.id)) {
            const seed = JSON.stringify([f.at, f.visitor, f.kind, f.screen, f.text])
            f.id = ids.has(feedbackId(seed)) ? feedbackId(seed + i) : feedbackId(seed)
          }
          ids.add(f.id)
        })
        this.shared.set(root, s)
      }
      this.stampIds()
      this.readAll()
    } catch (err) {
      this.entries.clear()
      const aside = `${file}.corrupt-${Date.now()}`
      renameSync(file, aside)
      console.warn(`screen cache ${file} was unreadable (${err}); moved it to ${aside} and started empty`)
    }
  }

  /**
   * Give each mockup its ID (`mid`, on its first screen) and each entry its own (`sid`) where missing or taken twice.
   * They come from a hash (of the prompt and its first design's time, of the key), so an old cache gets the same
   * IDs on every load before its next save; once saved they stay as they are.
   */
  protected stampIds() {
    const mids = new Set<string>(), sids = new Map<string, Set<string>>(), redo: CacheEntry[] = []
    const sidsOf = (e: CacheEntry) => { const r = normalizePrompt(e.app); let s = sids.get(r); if (!s) sids.set(r, (s = new Set())); return s }
    for (const e of this.entries.values()) {
      const root = e.key === normalizePrompt(e.app)
      if (root && (!e.mid || mids.has(e.mid))) redo.push(e)
      else if (root) mids.add(e.mid!)
      if (e.sid && !sidsOf(e).has(e.sid)) sidsOf(e).add(e.sid)
      else delete e.sid
    }
    for (const e of redo) e.mid = shortId(`${e.key}|${e.versions[0]?.createdAt ?? ''}`, [6], mids), mids.add(e.mid)
    for (const e of this.entries.values()) if (!e.sid) sidsOf(e).add((e.sid = shortId(e.key, [2, 3, 4], sidsOf(e))))
  }

  /** Every version with no links yet gets them: those of an older file, and those made elsewhere than a model's reply. */
  protected readAll() {
    for (const e of this.entries.values()) for (const v of [...e.versions, ...e.redo ?? []]) if (!v.links) readLinks(v)
  }

  get(key: string): CacheEntry | undefined {
    return this.entries.get(key)
  }

  /** The screen an action opens, if the mockup has it: the first screen, or the one named by `@name`. */
  find(app: string, action: string | null): CacheEntry | undefined {
    const ref = canonicalAction(action) && screenRef(action!)
    return ref ? this.mockup(app).find((e) => e.name === ref.name) : this.entries.get(normalizePrompt(app))
  }

  /**
   * The Home of a sentence's project at a size (`app` its sentence, or the id of one of its projects), `not` one with
   * this key. A Home from before devices counts as every size; one of the very size is preferred.
   */
  sized(app: string, device: Device, not?: string): CacheEntry | undefined {
    const homes = this.homesOf(app).filter((e) => e.key !== not)
    return homes.find((e) => sizeOf(e) === device) ?? homes.find((e) => !sizeOf(e))
  }

  /** The Homes of a sentence's projects, one a size. */
  private homesOf(app: string): CacheEntry[] {
    const s = sentenceKey(app)
    return [...this.entries.values()].filter((e) => e.key === normalizePrompt(e.app) && e.versions.length && sentenceKey(e.app) === s)
  }

  /** Whether anything is stored under a mockup's key. */
  private holds(root: string): boolean {
    return this.mockup(root).length > 0 || [this.boxes, this.states, this.shared].some((m) => m.has(root))
  }

  /**
   * The id for a project of a sentence at a size: the bare sentence, else with its size, the first that nothing here has
   * and `taken` does not name. A sentence stored with a size typed in it can hold the sized id: then the size is there twice.
   * `own`: the key of the project that moves, free for it.
   */
  freeApp(app: string, device: Device, taken: (key: string) => boolean = () => false, own?: string): string {
    let id = sentenceOf(app).trim()
    for (let key = normalizePrompt(id); key !== own && (this.holds(key) || taken(key)); key = normalizePrompt(id)) id = sizedApp(id, device)
    return id
  }

  now(): number {
    return this.clock
  }

  /** True when `key` was deleted after `since` (a value of now()), even if it did not exist then. */
  removedSince(key: string, since: number): boolean {
    return (this.removed.get(key) ?? -1) > since
  }

  private tomb(key: string) {
    this.removed.set(key, ++this.clock)
  }

  /**
   * A new screen with its first design, shown at once (`draws` 1). A parent must be a drawn screen of this mockup; a
   * click that raced a delete makes no parent. Undefined for an action that names no screen, or a screen there already.
   * `project`: the project's name, for its Home.
   */
  addScreen(app: string, action: string | null, version: Version, parent: Parent | null = null, project?: string): CacheEntry | undefined {
    action = canonicalAction(action)
    const ref = action ? screenRef(action) : null
    if ((action && !ref) || this.find(app, action)) return undefined
    const key = screenKey(app, action)
    const from = parent && this.entries.get(parent.key)
    const ok = action && parent && from?.versions.length && normalizePrompt(from.app) === normalizePrompt(app)
    const entry: CacheEntry = {
      key, app, action: ref ? ref.prompt || nameWords(ref.name) : null, name: ref ? ref.name : HOME_NAME,
      parent: ok ? { key: parent!.key, label: parent!.label } : null, versions: [version], draws: 1,
      ...(!action && project && { project }),
    }
    this.entries.set(key, entry)
    this.save()
    return entry
  }

  /**
   * A new version, shown at once: any `redo` ones go back into `versions` first, and the oldest go past VERSIONS.
   * One with no `feedback` and no `redraw` is a design: Another counts one more in `draws`, a Draw again (`prompt`) starts at 1.
   */
  addVersion(key: string, version: Version): CacheEntry | undefined {
    const entry = this.entries.get(key)
    if (!entry?.versions.length) return undefined
    entry.versions.push(...entry.redo ?? [], version)
    delete entry.redo
    entry.versions.splice(0, Math.max(0, entry.versions.length - VERSIONS))
    if (!version.feedback && !version.redraw) entry.draws = version.prompt ? 1 : (entry.draws ?? 1) + 1
    this.save()
    return entry
  }

  /**
   * Show another version: with no `at` the one before the one showing, else the one created `at`, forward or back.
   * The versions newer than it move to `redo`, so the last of `versions` shows. Undefined when there is no such version.
   */
  undo(key: string, at?: string): CacheEntry | undefined {
    const entry = this.entries.get(key)
    if (!entry?.versions.length) return undefined
    const all = [...entry.versions, ...entry.redo ?? []], showing = entry.versions.length - 1
    const i = at === undefined ? showing - 1 : all.findIndex((v) => v.createdAt === at)
    if (i < 0) return undefined
    if (i === showing) return entry
    entry.versions = all.slice(0, i + 1)
    entry.redo = all.slice(i + 1)
    if (!entry.redo.length) delete entry.redo
    this.save()
    return entry
  }

  /** A mockup's boxes, to read: empty ones for a mockup that has none yet. */
  boxesOf(app: string): Boxes {
    return this.boxes.get(normalizePrompt(app)) ?? emptyBoxes()
  }

  /** A mockup's boxes, to change: stored from now on. */
  protected own(app: string): Boxes {
    const root = normalizePrompt(app)
    let b = this.boxes.get(root)
    if (!b) this.boxes.set(root, (b = emptyBoxes()))
    return b
  }

  /** A mockup's share links, feedback and trips, to read: empty ones for a mockup that has none. */
  sharedOf(app: string): Shared {
    return this.shared.get(normalizePrompt(app)) ?? { shares: [], feedback: [], trips: [] }
  }

  /** A mockup's share links, feedback and trips, to change: stored from now on. */
  ownShared(app: string): Shared {
    const root = normalizePrompt(app)
    let s = this.shared.get(root)
    if (!s) this.shared.set(root, (s = { shares: [], feedback: [], trips: [] }))
    return s
  }

  /** The share link with this token, and the mockup's first screen key. */
  share(token: string): { root: string; share: Share } | undefined {
    for (const [root, s] of this.shared) for (const share of s.shares) if (share.token === token) return { root, share }
    return undefined
  }

  /** The handout with this token, and the mockup's first screen key; never a share link's token, nor the other way. */
  handed(token: string): { root: string; handout: Handout } | undefined {
    for (const [root, { handout }] of this.shared) if (handout?.token === token) return { root, handout }
    return undefined
  }

  /** Name a mockup; undefined when there is none. */
  setProject(app: string, name: string): CacheEntry | undefined {
    const home = this.entries.get(normalizePrompt(app))
    if (!home) return undefined
    home.project = name
    this.save()
    return home
  }

  /** Every mockup once, by its id (`app`), with the name it shows, its size and its number of screens; most recently
   *  changed first. */
  apps(): { app: string; id?: string; name?: string; device?: Device; screens: number; updatedAt: string }[] {
    const byRoot = new Map<string, { app: string; id?: string; name?: string; device?: Device; screens: number; updatedAt: string }>()
    for (const e of this.entries.values()) {
      const root = normalizePrompt(e.app)
      const a = byRoot.get(root) ?? { app: e.app, name: sentenceOf(e.app), screens: 0, updatedAt: '' }
      if (e.key === root) Object.assign(a, { ...(e.mid && { id: e.mid }), name: projectName(e, e.app), ...(sizeOf(e) && { device: sizeOf(e) }) })
      a.screens++
      for (const v of [...e.versions, ...e.redo ?? []]) if (v.createdAt > a.updatedAt) a.updatedAt = v.createdAt
      byRoot.set(root, a)
    }
    return [...byRoot.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  /** Delete a screen and the screens only it reaches (the first screen takes the mockup); the keys removed. */
  delete(key: string): string[] | undefined {
    const entry = this.entries.get(key)
    // Even an unknown key is marked: an A OR B dropped before its first side finished stays dropped.
    this.tomb(key)
    if (!entry) return undefined
    const root = normalizePrompt(entry.app)
    if (key === root) {
      const gone = this.mockup(root).map((e) => e.key)
      this.deleteApp(entry.app)
      return gone
    }
    const before = screenTree(this.mockup(root))
    this.entries.delete(key)
    const after = screenTree(this.mockup(root))
    const removed = [key]
    for (const k of before.keys()) if (!after.has(k) && this.entries.delete(k)) removed.push(k)
    // A screen first made from a screen that is gone now hangs under the one that reaches it.
    for (const e of this.mockup(root)) {
      const node = after.get(e.key)
      if (e.parent && !this.entries.has(e.parent.key)) e.parent = node?.parent && this.entries.has(node.parent) ? { key: node.parent, label: node.label } : null
    }
    for (const k of removed) this.tomb(k)
    this.save()
    return removed
  }

  deleteApp(app: string): number {
    const root = normalizePrompt(app)
    const gone = this.mockup(root)
    this.tomb(root)
    for (const e of gone) { this.entries.delete(e.key); this.tomb(e.key) }
    const boxes = this.boxes.delete(root)
    this.states.delete(root)
    const shared = this.shared.delete(root)
    if (gone.length || boxes || shared) this.save()
    return gone.length
  }

  /**
   * Give a mockup a new name: every key of it (its entries and their parents, its Rules, states, share links and
   * feedback) moves to the new one. Its address IDs (`mid`, `sid`) stay. Throws when another
   * mockup has that name already.
   */
  rename(app: string, newApp: string) {
    const from = normalizePrompt(app), to = normalizePrompt(newApp)
    const mine = this.mockup(from)
    if (!mine.length) throw new Error(`no mockup ${app}`)
    if (to !== from && this.holds(to)) throw new Error(`a mockup ${newApp} exists already`)
    // A late design for an old key must not bring the old name back.
    for (const e of mine) if (to !== from) this.tomb(e.key)
    for (const e of mine) moveEntry(e, from, to, newApp)
    this.entries = new Map([...this.entries.values()].map((e) => [e.key, e]))
    const b = this.boxes.get(from), s = this.states.get(from), sh = this.shared.get(from)
    for (const f of sh?.feedback ?? []) f.screen = rekey(f.screen, from, to)
    for (const [m, x] of [[this.boxes, b], [this.states, s], [this.shared, sh]] as [Map<string, unknown>, unknown][]) if (x) { m.delete(from); m.set(to, x) }
    this.save()
  }

  /**
   * Take in another cache's mockups (screens, Rules, states, share links, feedback), each mockup
   * whole. Only a mockup this cache already has, its sentence at its very size, is left out; any other whose id is not
   * free (`busy`: one being drawn here) comes in with its size in it. The ids of those taken, as they are here.
   */
  takeIn(other: ScreenCacheBase, busy: (key: string) => boolean = () => false): string[] {
    const had = new Set([...this.entries.values()].filter((e) => e.key === normalizePrompt(e.app)))
    const roots = new Set([...other.entries.values()].map((e) => normalizePrompt(e.app)))
    for (const m of [other.boxes, other.states, other.shared]) for (const root of m.keys()) roots.add(root)
    const taken: string[] = []
    for (const root of roots) {
      const all = structuredClone([...other.entries.values()].filter((e) => normalizePrompt(e.app) === root))
      const home = all.find((e) => e.key === root)
      let app = (home ?? all[0])?.app ?? root
      if (home && this.homesOf(app).some((e) => had.has(e) && sizeOf(e) === sizeOf(home))) continue
      if (this.holds(root) || busy(root)) app = this.freeApp(app, sizeOf(home) ?? sizeIn(root) ?? DEFAULT_DEVICE, busy)
      const to = normalizePrompt(app)
      if (to !== root) for (const e of all) moveEntry(e, root, to, app)
      for (const e of all) { this.entries.set(e.key, e); this.removed.delete(e.key) }
      this.removed.delete(to)
      const b = other.boxes.get(root), s = other.states.get(root), sh = structuredClone(other.shared.get(root))
      if (b) this.boxes.set(to, structuredClone(b))
      if (s) this.states.set(to, structuredClone(s))
      for (const f of sh?.feedback ?? []) f.screen = rekey(f.screen, root, to)
      if (sh) this.shared.set(to, sh)
      taken.push(app)
    }
    if (taken.length) this.save()
    return taken
  }

  get size(): number {
    return this.entries.size
  }

  /** One mockup's screens, oldest first: the order the tree uses for children. */
  protected mockup(app: string): CacheEntry[] {
    const root = normalizePrompt(app)
    return [...this.entries.values()].filter((e) => normalizePrompt(e.app) === root)
  }

  /** The cache file's text, as `save()` writes it (also `GET /api/backup`). */
  serialize(): string {
    return JSON.stringify({ version: FORMAT, entries: [...this.entries.values()], boxes: Object.fromEntries(this.boxes), states: Object.fromEntries(this.states), shared: Object.fromEntries(this.shared) }, null, 1)
  }

  /** Stop writing the file: the cache stays in memory, and a save after this writes nothing (a deleted person's). */
  detach() {
    this.file = null
  }

  save() {
    this.stampIds()
    this.readAll()
    if (!this.file) return
    mkdirSync(dirname(this.file), { recursive: true })
    // Write a temp file, then rename, so a crash never leaves half a cache file.
    const tmp = `${this.file}.tmp`
    writeFileSync(tmp, this.serialize())
    renameSync(tmp, this.file)
  }
}
