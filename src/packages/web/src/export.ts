// Export project: a mockup as a zip a coding or design agent can build the real front end from.
// The prompt, Rules, every drawn screen as a page that opens from disk; no history.

import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  CHARS, DEVICES, HOME_NAME, LEGACY_WIDTH, VIEWPORT_H, NAV_CSS, SCREEN_CSS, appFits, contentPolicy, dirOf, modelLabel, normalizePrompt, plannedScreens, screenKey, screenName,
  screenRef, screenTree, sentenceOf, zip, type Boxes, type CacheEntry, type ScreenCache, type ZipFile,
} from '@uxwoz/core'

const THEMES_DIR = resolve(import.meta.dir, '../themes')

const SLUG_MAX = 40
/** The file name of a mockup: letters, digits and dashes from its name or its sentence, at most 40, cut at a whole word; accents go,
 *  as in nameFrom ("čišćenje" is "ciscenje"). */
export function slugOf(app: string): string {
  const s = app.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  if (s.length <= SLUG_MAX) return s || 'mockup'
  // Cut at the last whole word that fits, when that keeps half the limit or more; else (a long word) at the limit.
  const cut = s.lastIndexOf('-', SLUG_MAX)
  return s.slice(0, cut >= SLUG_MAX / 2 ? cut : SLUG_MAX)
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** The prompt's first line, cut at a word to at most `n` characters. */
const short = (s: string, n: number) => {
  const l = s.split('\n')[0]!.trim(), cut = l.lastIndexOf(' ', n - 1)
  return l.length <= n ? l : l.slice(0, cut > 0 ? cut : n - 1) + '…'
}
const nameOf = (e: CacheEntry) => e.name ?? HOME_NAME
const titleOf = (e: CacheEntry) => e.versions.at(-1)?.name || screenName(e.versions.at(-1)?.html ?? '') || nameOf(e)

/** JSON for a script inside a page: a `<` is escaped, so no name can end the script. */
const inScript = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c')

// In the export a click on a control whose action names a drawn screen opens its page, with the page it came from in the
// address (`#from-orders`), so `back` is the browser's back when one of ours led here; else it opens the screen this one
// hangs under (nothing on Home). One that names a screen not drawn says so, in a line at the
// bottom of the window; any other control, and any plain link, does nothing.
const linkScript = (files: Record<string, string>, back: string | null, me: string) => `(() => {
  const files = ${inScript(files)}, back = ${inScript(back)}, me = ${inScript(me)}
  let line, timer
  const say = (text) => {
    if (!line) {
      line = document.createElement('div')
      line.setAttribute('role', 'status')
      line.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;max-width:90vw;padding:8px 16px;border-radius:8px;background:#222;color:#fff;font:16px/1.4 system-ui,sans-serif'
      document.body.append(line)
    }
    line.textContent = text
    line.hidden = false
    clearTimeout(timer)
    timer = setTimeout(() => { line.hidden = true }, 3000)
  }
  const go = (action) => {
    const a = String(action || '').trim()
    if (/^back$/i.test(a)) {
      if (/^#from-/.test(location.hash) && history.length > 1) return history.back()
      return void (back && (location.href = back))
    }
    // The app's own pattern (screenRef): the name alone, or the name, a colon and what the screen shows.
    const m = a.match(/^@([a-z0-9][a-z0-9_-]*)\\s*(?::[\\s\\S]*)?$/i)
    const name = m ? m[1].toLowerCase() : /^home$/i.test(a) ? 'home' : ''
    const file = Object.hasOwn(files, name) && files[name]
    if (file) return void (name === me || (location.href = file + '#from-' + me))
    // The name in words, as the app shows a mock not drawn yet.
    if (m) say(name.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase()) + ' is not drawn yet')
  }
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return
    // As in the app's frame: the control with the action first, so a link inside it opens the screen.
    const el = e.target.closest('[data-action]')
    if (el && !el.matches('form')) { e.preventDefault(); return go(el.getAttribute('data-action')) }
    if (e.target.closest('a[href]')) e.preventDefault()
  }, true)
  document.addEventListener('submit', (e) => {
    const action = e.target.getAttribute('data-action') || (e.submitter && e.submitter.getAttribute('data-action'))
    // A form that only closes its dialog may.
    if (!action && ((e.submitter && e.submitter.getAttribute('formmethod')) || e.target.getAttribute('method') || '').toLowerCase() === 'dialog') return
    e.preventDefault()
    go(action)
  }, true)
})()`

/** One drawn screen as a standalone page: the theme inlined, as wide as its device and at least as tall. */
export function screenPage(e: CacheEntry, css: string, files: Record<string, string>, back: string | null): string {
  const v = e.versions.at(-1)!
  const d = v.device && DEVICES[v.device]
  // The screen sits centred on a grey page, as wide as its device and at least as tall. A transform
  // makes it hold its fixed bars (a bottom tab bar), as the app's frame does.
  const size = `html, body { background: #e4e4e4; } body { margin: 0; padding: 24px 0; }
body > main { max-width: ${d ? d.width : LEGACY_WIDTH}px; margin: 0 auto; transform: translateZ(0); background: var(--pico-background-color, #fff);
  box-shadow: 0 2px 12px rgba(0, 0, 0, .15); min-height: ${d ? d.height : VIEWPORT_H}px; }`
  const html = vhToPx(v.html, d ? d.height : VIEWPORT_H)
  return `<!doctype html><html data-theme="light"><head><meta charset="utf-8">${contentPolicy()}`
    + `<meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titleOf(e))}</title>`
    + `<style>${css.replace(/<\/style/gi, '<\\/style')}</style><style>${SCREEN_CSS}\n${NAV_CSS}\n${size}</style>`
    + `<script>${linkScript(files, back, nameOf(e))}</script></head><body><main${dirOf(html) && ' dir="rtl"'}>${html}</main></body></html>\n`
}

/** vh units in the screen's styles become pixels of the device's height, as the app's frame turns them, so the page looks the same on any window. */
export function vhToPx(html: string, height: number): string {
  const px = (css: string) => css.replace(/(-?\d*\.?\d+)[dsl]?vh\b/g, (_, n: string) => `${parseFloat(n) * height / 100}px`)
  return html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style\s*>)/gi, (_, a: string, css: string, b: string) => a + px(css) + b)
    .replace(/(\sstyle\s*=\s*)("[^"]*"|'[^']*')/gi, (_, a: string, s: string) => a + px(s))
}

/** README.md: the prompt, devices and models, the screen tree with the controls that lead to each screen, the screens not drawn yet. */
function readme(app: string, name: string, all: CacheEntry[], screens: CacheEntry[]): string {
  const tree = screenTree(all), byKey = new Map(screens.map((e) => [e.key, e]))
  const versions = screens.map((e) => e.versions.at(-1)!)
  const devices = [...new Set(versions.map((v) => (v.device ? `${DEVICES[v.device].label} (${DEVICES[v.device].width} px wide)` : `${LEGACY_WIDTH} px wide`)))]
  const models = [...new Set(versions.map((v) => modelLabel(v.model)))]
  // Who leads to each screen: "label" on the screen the control sits on.
  const into = new Map<string, string[]>()
  for (const from of screens) for (const l of from.versions.at(-1)!.links ?? []) {
    const to = screenRef(l.action)?.name ?? (normalizePrompt(l.action) === 'home' ? HOME_NAME : '')
    const by = `"${l.label || '(no label)'}" on ${titleOf(from)}`
    if (to && to !== nameOf(from) && !into.get(to)?.includes(by)) into.set(to, [...into.get(to) ?? [], by])
  }
  const line = (e: CacheEntry, depth: number) => `${'  '.repeat(depth)}- **${titleOf(e)}** ([screens/${nameOf(e)}.html](screens/${nameOf(e)}.html), \`@${nameOf(e)}\`): `
    + `${e.action ?? 'the first screen'}${into.get(nameOf(e)) ? `. Reached by ${into.get(nameOf(e))!.join(', ')}` : ''}`
  const out: string[] = [], seen = new Set<string>()
  const walk = (key: string, depth: number) => {
    const e = byKey.get(key)
    if (e) { out.push(line(e, depth)); seen.add(key) }
    for (const [k, n] of tree) if (n.parent === key) walk(k, e ? depth + 1 : depth)
  }
  walk(screenKey(app, null), 0)
  const unreached = screens.filter((e) => !seen.has(e.key))
  const planned = plannedScreens(all)
  return [
    `# ${name}`, '', 'A clickable mockup made with UXWoz. Read HANDOFF.md first.', '',
    '## Prompt', '', 'As the user typed it:', '', '```text', sentenceOf(app), '```', '',
    `- Device: ${devices.join(', ')}`, `- Drawn by: ${models.join(', ')}`, `- Screens: ${screens.length} drawn, ${planned.length} not drawn yet`, '',
    '## Screens', '', 'Each screen hangs under the screen with the fewest clicks to it, starting at Home.', '', ...out, '',
    ...unreached.length ? ['## Not reached from Home', '', ...unreached.map((e) => line(e, 0)), ''] : [],
    ...planned.length ? ['## Not drawn yet', '', 'Screens the drawn ones link to. Design them in the style of the rest.', '',
      ...planned.map((p) => `- \`@${p.name}\`: ${p.action}${into.get(p.name!) ? `. Reached by ${into.get(p.name!)!.join(', ')}` : ''}`), ''] : [],
  ].join('\n')
}

/** The sentence whole, on one line, so the block to paste stays one block. */
const HANDOFF = (app: string) => `# Handoff

This folder is a clickable mockup of one app, made with UXWoz. Build the real front end from it.

## What is here

- \`README.md\`: the prompt the app came from, the device, and the screen tree: every screen, what it is for, and which controls lead to it.
- \`screens/\`: one HTML page per screen. Open \`screens/home.html\` in a browser and click through: the blue controls open other screens.
- \`rules.md\`: the rules every screen follows. They are binding: the real app must follow them too.

## What is the spec and what is not

The screens' structure is the spec: what each screen shows, in what order, its controls and labels, and where each control leads.
The look is not: the hand-drawn sketch style and the blue of the links only mark a mockup. Replace them with a real theme or the project's design system.
A rule about the look (a light theme, a bottom navigation bar) still binds; only the sketch style itself does not.
In a list only the item its screen was drawn for is a link: in the real app every item opens its own screen, all in that same design.
Controls that lead to a screen under "Not drawn yet" in \`README.md\` only say so in the mockup (*Planner is not drawn yet*): that screen still has to be designed.

## Build order

1. The parts several screens share (a tab bar, a header): build each one once and reuse it.
2. The screens, from Home outward, in \`README.md\`'s order.
3. The screens under "Not drawn yet", if any, in the style of the rest.

## Prompt to paste

\`\`\`text
In this folder is a clickable mockup of "${sentenceOf(app).trim().replace(/\s+/g, ' ')}". Read HANDOFF.md and README.md,
then build the real front end: follow rules.md, build the parts the screens share once, then
every screen in screens/ from Home outward, with the same structure, labels and navigation. Use a real theme instead of the sketch look.
\`\`\`
`

/** The zip's files for a mockup, or null when it has no picked first screen. */
export function exportFiles(app: string, entries: CacheEntry[], boxes: Boxes, css: string): ZipFile[] | null {
  const root = entries.find((e) => e.key === screenKey(app, null))
  if (!root?.versions.length) return null
  const screens = entries.filter((e) => e.versions.length)
  const files = Object.fromEntries(screens.map((e) => [nameOf(e), `${nameOf(e)}.html`]))
  const tree = screenTree(entries)
  return [
    { name: 'HANDOFF.md', data: HANDOFF(app) },
    { name: 'README.md', data: readme(app, root.project ?? short(sentenceOf(app), 80), entries, screens) },
    { name: 'rules.md', data: ['# Rules', '', 'Every screen follows these.', '', ...boxes.rules.map((r) => `- ${r.id}: ${r.text}`), ''].join('\n') },
    ...screens.map((e) => ({ name: `screens/${nameOf(e)}.html`, data: screenPage(e, css, files, backOf(e)) })),
  ]
  /** Where `back` leads when no page of ours led here, as in the app: the screen it hangs under in the tree, else the one whose click made it, else Home; none on Home. */
  function backOf(e: CacheEntry): string | null {
    if (e === root) return null
    const drawn = new Map(screens.map((s) => [s.key, s])), to = drawn.get(tree.get(e.key)?.parent ?? '') ?? drawn.get(e.parent?.key ?? '') ?? root!
    return `${nameOf(to)}.html`
  }
}

/** The mockup theme as one stylesheet: Pico, then mockup.css. */
const themeCss = () => ['pico', 'mockup'].map((n) => readFileSync(join(THEMES_DIR, `${n}.css`), 'utf8')).join('\n')

/** GET /api/export?app=…: the mockup as a zip download; 404 for an unknown mockup. */
export const exportRoute = (cacheOf: (req: Request) => ScreenCache) => (req: Request): Response => {
  const cache = cacheOf(req)
  const app = new URL(req.url).searchParams.get('app')?.trim() ?? ''
  if (!app || !appFits(app)) return Response.json({ error: `app must be 1-${CHARS.app} characters` }, { status: 400 })
  const { entries, boxes } = cache.map(app)
  const first = entries.find((e) => e.key === screenKey(app, null))
  const files = first && exportFiles(first.app, entries, boxes, themeCss())
  if (!files) return Response.json({ error: 'no such project' }, { status: 404 })
  // One folder named like the zip, so unzip makes one folder.
  const slug = slugOf(first.project ?? sentenceOf(first.app))
  return new Response(zip(files.map((f) => ({ ...f, name: `${slug}/${f.name}` }))), { headers: {
    'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${slug}.zip"`, 'Cache-Control': 'no-store',
    // For the page's hint: the screens in this zip, and those they link to that are not drawn.
    'X-UXWoz-Drawn': String(entries.filter((e) => e.versions.length).length), 'X-UXWoz-Missing': String(plannedScreens(entries).length),
  } })
}
