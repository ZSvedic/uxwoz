// A finished reply read once, on the server: the mock's name (<title>), its summary (<meta name="idea">), the rules
// it picked (<meta name="rule">, asked of Home only) and its links (data-action). The cache stores name, summary and
// links on the version; the tree, and so the page, reads the links there.
//
// It reads with the very searches the app used before (screenName, screenIdea, screenRules, and linksIn's
// controlAt), so it finds what they find: tags in scripts, comments, a <textarea> or <noscript> count too, a <meta>
// needs `name` before `content`. Bun's HTMLRewriter was tried first: it parses as a browser does and so missed those,
// which changed links the user sees. The links keep each place that pastes a component (found as pasteComponents
// finds it, its end as elementEnd finds it), so the tree can take the component's links in its place.

import type { Link } from './cache.ts'
import { OPEN_TAG, elementEnd, screenIdea, screenName, screenRules, type PickedRule } from './frame.ts'
import { controlAt } from './tree.ts'

export interface Reading { name: string; idea: string; rules: PickedRule[]; links: Link[] }

/** A data-component attribute in an opening tag's attributes, as pasteComponents reads it. */
const PLACE = /(?:^|\s)data-component\s*=\s*["']?([\w-]+)/i

export function readReply(html: string): Reading {
  return { name: screenName(html), idea: screenIdea(html), rules: screenRules(html), links: linksOf(html) }
}

/** A place: its component's ID and what pasting replaces, the element or (with no end) its opening tag alone. */
interface Place { id: string; start: number; end: number; closed: boolean }

function linksOf(html: string): Link[] {
  const tags = [...html.matchAll(OPEN_TAG)]
  const places = new Map<number, Place>()
  for (const m of tags) {
    const id = m[2]!.match(PLACE)?.[1]?.toLowerCase()
    if (!id) continue
    const end = elementEnd(html, m.index!)
    places.set(m.index!, { id, start: m.index!, end: end < 0 ? m.index! + m[0].length : end, closed: end >= 0 })
  }
  const lower = html.toLowerCase()
  /** A control; when its words are its text and a place lies in that text, the text up to its end tag, places whole. */
  const control = (m: RegExpMatchArray): Link | null => {
    const c = controlAt(html, m)
    if (!c) return null
    const link: Link = { action: c.action, label: c.label }
    if (c.text == null) return link
    let pos = c.text, end = lower.indexOf(`</${c.tag}`, pos), holds = false
    for (const p of places.values()) {
      if (p.start < pos || (end >= 0 && p.start >= end)) continue
      holds = true
      pos = Math.max(pos, p.end)
      end = lower.indexOf(`</${c.tag}`, pos)
    }
    return holds ? { ...link, words: html.slice(c.text, end < 0 ? undefined : end + 2 + c.tag.length), tag: c.tag } : link
  }
  /** The links of the tags from `from` to `to`: a closed place takes the tags inside it, an unclosed one only its own. */
  const read = (from: number, to: number): Link[] => {
    const out: Link[] = []
    let at = from
    for (const m of tags) {
      const i = m.index!
      if (i >= to) break
      if (i < at) continue
      const link = control(m), p = places.get(i)
      if (!p) { if (link) out.push(link); continue }
      const own = link ? [link] : []
      out.push({ component: p.id, links: p.closed ? [...own, ...read(i + m[0].length, p.end)] : own })
      if (p.closed) at = p.end
    }
    return out
  }
  return read(0, html.length)
}
