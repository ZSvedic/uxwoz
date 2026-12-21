// The tour (spec/behavior.md, The tour): a read-only project read from the folder `tour/` at each request, sent as
// /api/map sends a mockup. `<name>.html` is a mock (`home.html` first), `rules.md` in the form Export writes. A part in
// `components/<id>.html` is pasted where a mock pastes it, as an old project's are (migration.ts), until tour/ holds
// its parts in place; `data.md` and `notes.md` are read by nothing (XWZ036 step 2c edits tour/).

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DEFAULT_MODEL, HOME_NAME, ScreenCache, isId, normalizePrompt, pasteOld, readReply, screenRef, type Version } from '@uxwoz/core'

/** The tour's folder, at the repo's root beside recordings/ (in the image too). */
export const TOUR_DIR = resolve(import.meta.dir, '../../../../tour')
/** The tour's project name: every route that changes something refuses it. */
export const TOUR_APP = 'The UXWoz tour'
/** Whether a project name, a key or a `?app=` is the tour's. */
export const isTour = (appOrKey: unknown) => typeof appOrKey === 'string' && normalizePrompt(appOrKey.split(' » ')[0]!) === normalizePrompt(TOUR_APP)

const AT = '2026-11-24T00:00:00.000Z'
/** A mock of the tour, read once as a model's reply is. */
const version = (html: string): Version => {
  const r = readReply(html)
  return {
    html, model: DEFAULT_MODEL, servedModel: null, createdAt: AT, costUsd: 0, costEstimated: false, firstChunkMs: null, totalMs: 0,
    finishReason: 'stop', device: 'small-phone', name: r.name || undefined, idea: r.idea || undefined, links: r.links,
  }
}
const read = (dir: string, f: string) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : '')

/** The tour as a cache of its own, built from `dir`. */
export function tourCache(dir = TOUR_DIR, log: (m: string) => void = console.warn): ScreenCache {
  const cache = new ScreenCache(), app = TOUR_APP
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).filter(isId) : []
  if (!files.includes(HOME_NAME)) return cache
  const cdir = join(dir, 'components')
  const parts = Object.fromEntries((existsSync(cdir) ? readdirSync(cdir).filter((f) => f.endsWith('.html')).sort() : [])
    .map((f) => [f.slice(0, -5), read(cdir, f).trim().replace(/^<!--[\s\S]*?-->\s*/, '')]))
  const html = new Map(files.map((n) => [n, pasteOld(read(dir, `${n}.html`).trim(), parts, n)]))
  cache.addScreen(app, null, version(html.get(HOME_NAME)!))
  // From Home along the links, so each mock's parent is the first mock that links to it, with that link's words.
  const queue = [HOME_NAME], seen = new Set(queue)
  while (queue.length) {
    const from = queue.shift()!
    for (const l of readReply(html.get(from)!).links) {
      const ref = screenRef(l.action)
      if (!ref || seen.has(ref.name) || !html.has(ref.name)) continue
      seen.add(ref.name)
      queue.push(ref.name)
      cache.addScreen(app, `@${ref.name}: ${ref.prompt || ref.name}`, version(html.get(ref.name)!), { key: cache.find(app, from === HOME_NAME ? null : `@${from}`)!.key, label: l.label })
    }
  }
  for (const n of files.filter((n) => !seen.has(n))) cache.addScreen(app, `@${n}: ${n}`, version(html.get(n)!))
  cache.group(() => {
    for (const m of read(dir, 'rules.md').matchAll(/^- ([a-z0-9-]+): (.+)$/gm)) {
      const why = cache.setBox(app, 'add', 'rules', { id: m[1]!, text: m[2]!.trim() }, 'filing')
      if (why) log(`tour: rule ${m[1]}: ${why}`)
    }
  }, undefined, 'Home picked the rules')
  return cache
}

/** GET /api/tour: the tour as /api/map sends a mockup. */
export function tourMap(dir = TOUR_DIR) {
  const cache = tourCache(dir)
  return { ...cache.map(TOUR_APP), past: cache.past(TOUR_APP) }
}
