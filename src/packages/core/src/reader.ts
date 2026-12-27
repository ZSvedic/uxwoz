// A finished reply read once, on the server, with Bun's HTMLRewriter: the mock's name (<title>), its summary
// (<meta name="idea">), the product's name (<meta name="app">) and the rules it picked (<meta name="rule">), both asked
// of a first Home only, and its links (data-action). The cache stores name, summary and links on the version; the page
// and the tree read them there and search no HTML.
// Server only: HTMLRewriter is Bun's, so this file is not in the browser's imports.
//
// It reads as a browser does: tags in comments, a <textarea> or a <noscript> are text, a <meta> may give its
// attributes in any order, an element with no end tag ends where its parent does. Two exceptions: a script's text is
// read too (its controls, in their order), as markup a script writes is clickable once it runs. A control's words are its aria-label, else its value, else its text up to the
// first end tag that starts with its own tag name, as before.

import type { Link } from './cache.ts'
import { VOID, decode, type PickedRule } from './frame.ts'

export interface Reading { name: string; idea: string; /** The product's name; '' when the reply gives none. */ project: string; rules: PickedRule[]; links: Link[] }

/** A <meta> content: its entities read and its whitespace collapsed. */
const content = (raw: string | null) => decode(raw ?? '').replace(/\s+/g, ' ').trim()

export function readReply(html: string): Reading {
  let name: string | null = null, idea: string | null = null, project = ''
  const rules: PickedRule[] = [], links: Link[] = []
  /** The title being read, and the links whose words are being read: their text so far and the end tag that stops them. */
  let title: string[] | null = null, script: string[] | null = null
  const words: { link: { label: string }; tag: string; text: string[] }[] = []
  const space = () => { for (const w of words) w.text.push(' ') }
  new HTMLRewriter()
    .on('*', {
      element(el) {
        space()
        const tag = el.tagName.toLowerCase(), ends = !el.selfClosing && !VOID.has(tag) && el.canHaveContent
        // An element has one end handler (a second replaces the first): what ends with it is collected here.
        let titled: string[] | null = null
        if (tag === 'title' && name == null && title == null && ![...el.attributes].length && ends) titled = title = []
        const scripted = tag === 'script' && ends ? (script = []) : null
        if (tag === 'meta') {
          const kind = el.getAttribute('name')?.toLowerCase()
          if (kind === 'idea' && idea == null) idea = content(el.getAttribute('content'))
          if (kind === 'app') project ||= content(el.getAttribute('content')).slice(0, 60).trim()
          if (kind === 'rule') {
            const m = /^([\w-]+)\s*:\s*(.+)$/.exec(content(el.getAttribute('content')))
            if (m) rules.push({ id: m[1]!.toLowerCase(), text: m[2]! })
          }
        }
        const action = el.getAttribute('data-action')
        if (action != null) {
          const label = decode(el.getAttribute('aria-label') ?? el.getAttribute('value') ?? '')
          const link = { action: decode(action).trim(), label }
          links.push(link)
          if (!label && ends) words.push({ link, tag, text: [] })
        }
        if (ends) el.onEndTag((end) => {
          space()
          if (titled) { title = null; if (!titled.join('').includes('<')) name ??= titled.join('') }
          // A script's text read as markup; a script holds no script, so this reads once more at most.
          if (scripted) { script = null; links.push(...readReply(scripted.join('')).links) }
          const tagEnded = end.name.toLowerCase()
          for (let i = words.length - 1; i >= 0; i--) if (tagEnded.startsWith(words[i]!.tag)) finish(words.splice(i, 1)[0]!)
        })
      },
    })
    .onDocument({
      text(t) { title?.push(t.text); script?.push(t.text); for (const w of words) w.text.push(t.text) },
      comments() { space() },
      // A link whose element never ends has no words, as before.
      end() {
        for (const w of words.splice(0)) w.link.label = ''
      },
    })
    .transform(html)
  return {
    name: (name ?? '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().slice(0, 60),
    idea: (idea ?? '').slice(0, 140), project, rules, links: tidy(links),
  }
}

function finish(w: { link: { label: string }; text: string[] }) {
  w.link.label = decode(w.text.join(''))
}

/** Every label with its whitespace collapsed and cut at 80 characters, as linksIn gives them. */
function tidy(links: Link[]): Link[] {
  for (const l of links) l.label = l.label.replace(/\s+/g, ' ').trim().slice(0, 80)
  return links
}

/** Home's reply as stored: its <meta name="rule"> and <meta name="app"> tags left out (they went to Rules and to the
 *  project's name), found as readReply finds them, each with the spaces and the one line break after it. Everything else stays byte for byte. */
export function withoutRules(html: string): string {
  const mark = '\u0000rule\u0000'
  if (html.includes(mark)) return html
  return new HTMLRewriter()
    .on('meta', { element(el) { if (/^(rule|app)$/i.test(el.getAttribute('name') ?? '')) el.replace(mark) } })
    .transform(html)
    .replace(/\u0000rule\u0000[ \t]*\n?/g, '')
}
