// A cache file from before format 8, made one box (XWZ036): each component is pasted into the versions that paste
// it, and on every version the item that opens the mock it sits on is marked current, as the page showed them; then
// components, Data, the fixer's notes and what filing kept go. Rules stays, and so does a version's `by: 'fixer'`. Its code is a frozen copy of what the page ran on
// 2026-12-21 (pasteComponents, markCurrent, elementEnd, and the cache's inline): never change it, or old files would
// show otherwise than they did. Runs once, at load; the file is saved as format 8 at its next save.

import { withoutRules } from './reader.ts'

/** An entry as a file before format 8 holds it: a component is `kind: 'component'`. */
interface OldVersion { html: string; links?: unknown; by?: string; [k: string]: unknown }
interface OldEntry { key: string; app: string; name?: string; kind?: string; versions: OldVersion[]; redo?: OldVersion[]; [k: string]: unknown }
interface OldBoxes { rules?: unknown[]; gone?: Record<string, string[]>; [k: string]: unknown }

const OPEN_TAG = /<([a-z][\w-]*)((?:\s+[^\s=>"'/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)\s*(\/?)>/gi
const VOID = new Set(['input', 'img', 'br', 'hr', 'area', 'col', 'embed', 'source', 'wbr', 'meta', 'link'])

/** Where the element whose opening tag starts at `start` ends, nested ones counted, scripts skipped; -1 when it has no end yet. */
function elementEnd(html: string, start: number): number {
  const at = new RegExp(OPEN_TAG.source, 'iy')
  at.lastIndex = start
  const open = at.exec(html)
  if (!open) return -1
  const tag = open[1]!.toLowerCase(), after = start + open[0].length
  if (open[3] || VOID.has(tag)) return after
  const re = new RegExp(`<script\\b[\\s\\S]*?</script\\s*>|<(/?)${tag}\\b(?:[^>"']|"[^"]*"|'[^']*')*>`, 'gi')
  re.lastIndex = after
  let depth = 1
  for (let m; (m = re.exec(html));) {
    if (/^<script/i.test(m[0]) && tag !== 'script') continue
    depth += m[1] ? -1 : 1
    if (!depth) return m.index + m[0].length
  }
  return -1
}

/** Each element with `data-component="ID"` becomes that component's HTML, three levels deep; an unknown ID stays as it is. */
function pasteComponents(html: string, components: Record<string, string>, depth = 3): string {
  let out = '', at = 0
  for (const m of html.matchAll(OPEN_TAG)) {
    const id = m.index! >= at && m[2]!.match(/(?:^|\s)data-component\s*=\s*["']?([\w-]+)/i)?.[1]?.toLowerCase()
    if (!id || components[id] == null) continue
    const end = elementEnd(html, m.index!)
    out += html.slice(at, m.index) + (depth > 1 ? pasteComponents(components[id], components, depth - 1) : components[id])
    at = end < 0 ? m.index! + m[0].length : end
  }
  return out + html.slice(at)
}

/** Every control whose data-action opens the screen it sits on (`@name`) gets aria-current="page". */
function markCurrent(html: string, name: string | undefined): string {
  if (!name || !/^[\w-]+$/.test(name)) return html
  const re = new RegExp(`(<[a-z][\\w-]*\\b[^>]*?\\sdata-action\\s*=\\s*(["'])\\s*@${name}\\s*(?::(?:(?!\\2)[\\s\\S])*)?\\2)`, 'gi')
  return html.replace(re, '$1 aria-current="page"')
}

/** A mock's HTML as the old page showed it: the components it pastes in their places, its own items marked current
 *  (the page marked them on every mock, whether it pasted anything or not). */
export function pasteOld(html: string, parts: Record<string, string>, name: string | undefined): string {
  return markCurrent(pasteComponents(html, parts), name)
}

/** A prompt as cache keys hold it (keys.ts's normalizePrompt, frozen). */
const rootOf = (app: string) => app.normalize('NFKC').toLowerCase().replace(/»/g, '>').replace(/\s+/g, ' ').trim().replace(/[\s.!?;:,]+$/, '')

/**
 * Make a file's data (format 7 or older, as JSON) one box, in place: each mock's versions (showing, in History,
 * waiting for Redo) get the newest HTML of each component they paste, as the page pasted it, and their own items
 * marked current (Home's own even where an old file has no name for it yet); every version has its links read again.
 * Components, the fields filing and the fixer kept on entries and the boxes, Data, the fixer's notes and the other
 * boxes' Undo go; a version the fixer made keeps `by: 'fixer'` for its History. Every version's <meta name="rule"> tags
 * go (Home's are in Rules). Each mock's showing version is taken as drawn from Home's showing version and Rules as
 * they are (`drawnFrom`), so it turns old at the next change of either, and not before.
 */
export function migrateToOneBox(data: { entries?: OldEntry[]; boxes?: Record<string, OldBoxes>; states?: Record<string, Record<string, unknown>> }) {
  const entries = data.entries ?? []
  const byRoot = new Map<string, Record<string, string>>()
  for (const e of entries) {
    const html = e.kind === 'component' && e.name ? e.versions.at(-1)?.html : undefined
    if (html == null) continue
    const root = rootOf(e.app), parts = byRoot.get(root) ?? {}
    parts[e.name!] = html
    byRoot.set(root, parts)
  }
  data.entries = entries.filter((e) => e.kind !== 'component')
  for (const e of data.entries) {
    const root = rootOf(e.app), parts = byRoot.get(root) ?? {}
    // A Home from before names gets its name only after this: the page called it home.
    const name = e.name ?? (e.key === root ? 'home' : undefined)
    for (const v of [...e.versions, ...e.redo ?? []]) {
      if (typeof v.html === 'string') v.html = withoutRules(pasteOld(v.html, parts, name))
      // The links were read with component places in them: read again at load.
      delete v.links
      if (v.by !== 'fixer') delete v.by
    }
    for (const k of ['kind', 'filed', 'settled', 'by', 'at', 'seen']) delete e[k]
  }
  for (const b of Object.values(data.boxes ?? {})) {
    for (const k of Object.keys(b)) if (k !== 'rules' && k !== 'gone') delete b[k]
    b.rules ??= []
    b.gone = { rules: b.gone?.rules ?? [] }
  }
  for (const s of Object.values(data.states ?? {})) for (const k of Object.keys(s)) if (k !== 'rules') delete s[k]
  const homes = new Map(data.entries.filter((e) => e.key === rootOf(e.app)).map((e) => [e.key, e.versions.at(-1)?.createdAt]))
  for (const e of data.entries) {
    const v = e.versions.at(-1), root = rootOf(e.app), home = homes.get(root)
    if (!v) continue
    // Rules had no states' numbers before: its state is 0.
    v.drawnFrom = e.key === root ? { rules: 0 } : { ...(typeof home === 'string' && { home }), rules: 0 }
  }
}
