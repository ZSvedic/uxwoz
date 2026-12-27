// The handout (spec/behavior.md, Export): a project on a link that works for 7 days, for a coding agent to build from, and
// the short prompt that names it. One plain page at /h/<token>, each drawn screen as light HTML, the zip. The routes need no
// cookie and make nobody; a screen is written by a model and served from our own address, so it runs in a sandbox.

import { NAV_CSS, SCREEN_CSS, contentPolicy, plannedScreens, sentenceOf, type ScreenCache } from '@uxwoz/core'
import type { Desks } from './desks.ts'
import { SPEC, about, drawnPage, esc, inScript, linkScript, nameOf, outline, pages, projectOf, themeCss, titleFor, titleOf, zipResponse, type Project } from './export.ts'
import { publicOrigin } from './share.ts'

/** How long a handout's link works after its prompt was last asked for. */
export const HANDOUT_DAYS = 7

type Api = (run: (b: any, req: Request) => Response | Promise<Response>) => (req: Request) => Promise<Response>
type Req = Request & { params: Record<string, string> }

/** *3 January 2027*, in UTC. */
export const dayWords = (at: string) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const nameLine = (p: Project) => titleFor(p.app, p.root).replace(/\s+/g, ' ')

/** The prompt to paste: what the handout is, in few words; how to work is the agent's own business. */
export const handoutPrompt = (url: string, name: string, until: string) => `Build the app designed in this handout: ${url}

It is a clickable mock of "${name.replace(/"/g, "'")}": every screen as HTML, where each control leads, and the rules all screens follow. The look is only a sketch, so choose a real one. Before you start, ask me about anything the handout leaves open.

The link works until ${dayWords(until)}.`

/** On every answer under /h/: no search engine lists it, no site it leads to learns its address, no copy is kept. */
const PRIVATE = { 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' }
const html = (body: string, policy: string, status = 200) => new Response(body, { status, headers: { ...PRIVATE, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': policy } })

/** A page of ours: text and links, nothing else may load or run. */
const plain = (title: string, body: string[], status = 200) => html(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<style>body { max-width: 44rem; margin: 0 auto; padding: 24px 16px; font: 16px/1.5 system-ui, sans-serif; overflow-wrap: anywhere; } li { margin: 4px 0; } pre { white-space: pre-wrap; font: inherit; border-left: 3px solid #bbb; padding-left: 12px; }</style>
</head>
<body>
<h1>${esc(title)}</h1>
${body.join('\n')}
</body>
</html>
`, "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", status)

/** The same for a link that ended, one of a deleted project and one that never was: it tells nothing of any project. */
const gone = () => plain('This handout is gone', [
  `<p>A handout works for ${HANDOUT_DAYS} days, and ends sooner when its project is deleted.</p>`,
  '<p>For a new link, its owner opens the project in <a href="/">UXWoz</a>, then the menu, <b>Export project…</b>, and copies the prompt again. A coding agent: ask the person who gave you this link.</p>',
], 410)

/** The page at /h/<token>, for a person and an agent alike. `at` is its own address. */
function handoutPage(p: Project, at: string, until: string): Response {
  const { screens, devices, reached, unreached, planned } = outline(p.app, p.entries), rules = p.boxes.rules
  const row = (e: Project['root'], by: string[]) => `<a href="${esc(`${at}/screens/${nameOf(e)}.html`)}">${esc(titleOf(e))}</a> (@${esc(nameOf(e))}): ${esc(about(e.action, by))}`
  // The tree as nested lists: each line closes the deeper ones before it.
  let depth = -1
  const tree = reached.flatMap(({ e, depth: d, by }) => {
    const before = d > depth ? '<ul>' : `</li>${'</ul></li>'.repeat(depth - d)}`
    depth = d
    return [before, `<li>${row(e, by)}`]
  })
  const list = (items: string[]) => ['<ul>', ...items.map((i) => `<li>${i}</li>`), '</ul>']
  return plain(nameLine(p), [
    `<p>This is a clickable mock of an app, made with UXWoz, for whoever builds the real one. The page works until ${dayWords(until)}, ${until.slice(11, 16)} UTC, and shows the project as it is now.</p>`,
    '<h2>The idea</h2>', '<p>As the user typed it:</p>', `<pre>${esc(sentenceOf(p.app))}</pre>`,
    `<p>Drawn for: ${esc(devices.join(', '))}. Screens: ${screens.length} drawn, ${planned.length} not drawn yet.</p>`,
    '<h2>What is the spec and what is not</h2>', ...list(SPEC.map(esc)),
    '<p>Build the parts several screens share first (a tab bar, a header), each once, then the screens from Home outward.</p>',
    '<h2>Rules</h2>', ...rules.length ? ['<p>Every screen follows these, and so must the real app.</p>', ...list(rules.map((r) => `${esc(r.id)}: ${esc(r.text)}`))] : ['<p>None written.</p>'],
    '<h2>Screens</h2>',
    `<p>Each screen hangs under the one with the fewest clicks to it. Its link is its HTML: a control with <code>data-action="@name: …"</code> opens the screen @name, and <code>back</code> goes back. Read the HTML as it is (with curl, for example), since a tool that turns pages into text drops these. To keep all of it as files, take <a href="${esc(`${at}/${p.slug}.zip`)}">${esc(p.slug)}.zip</a>; its pages carry their styles inside, so the links here are shorter to read.</p>`,
    ...tree, `</li>${'</ul></li>'.repeat(depth)}</ul>`,
    ...unreached.length ? ['<h2>Not reached from Home</h2>', ...list(unreached.map(({ e, by }) => row(e, by)))] : [],
    ...planned.length ? ['<h2>Not drawn yet</h2>', '<p>The drawn screens link to these. They still have to be designed, in the style of the rest.</p>', ...list(planned.map((s) => `@${esc(s.name)}: ${esc(about(s.action, s.by))}`))] : [],
  ])
}

/** A drawn screen's page, its styles and its link script as files beside it, so an agent does not pay to read them. */
function screenAt(p: Project, file: string, origin: string, at: string): Response {
  const e = p.entries.find((x) => x.versions.length && `${nameOf(x)}.html` === file)
  if (!e) return plain('No such screen', [`<p>It is not drawn. <a href="${esc(at)}">See the screens there are.</a></p>`], 404)
  // The mock's own policy (`contentPolicy`), with our two files let in, behind a sandbox: with no origin of ours its scripts
  // reach no cookie, no storage and no route as the person who opens it. Forms only so that our script hears them.
  const own = contentPolicy(`${origin}/themes/`).match(/content="([^"]*)"/)![1]!.replace(/(script|style)-src 'unsafe-inline'/g, `$& ${at}/`)
  const back = pages(p.app, p.entries).backOf(e)
  return html(drawnPage(e, '', '<link rel="stylesheet" href="../sketch.css"><style>', `<script src="../links.js" data-me="${esc(nameOf(e))}"${back ? ` data-back="${esc(back)}"` : ''}></script>`),
    `sandbox allow-scripts allow-forms; ${own}; base-uri 'none'`)
}

/** Our own files beside the screens. Only links.js names anything of the project: its screens. */
const styles = () => new Response(`${themeCss()}\n${SCREEN_CSS}\n${NAV_CSS}\n`, { headers: { ...PRIVATE, 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'private, max-age=3600' } })
const links = (p: Project) => new Response(linkScript(inScript(pages(p.app, p.entries).files), 'document.currentScript.dataset.back ?? null', 'document.currentScript.dataset.me'),
  { headers: { ...PRIVATE, 'Content-Type': 'text/javascript; charset=utf-8' } })

/** `made` and `ended`: a token to the share index, and one out of it (public mode). */
export function handouts(desks: Desks, o: { api: Api; cacheOf: (req: Request) => ScreenCache; made: (token: string, req: Request) => void; ended: (token: string) => void }) {
  /** The project of a link that works; one past its time is forgotten here. */
  function found(token: string): { p: Project; until: string } | null {
    const f = desks.handed(token)
    if (!f) return null
    if (Date.parse(f.handout.until) > Date.now()) {
      const p = projectOf(f.desk.cache, f.root)
      return p && { p, until: f.handout.until }
    }
    delete f.desk.cache.ownShared(f.root).handout
    f.desk.cache.save()
    o.ended(token)
    return null
  }
  const route = (run: (p: Project, req: Req, origin: string, at: string, until: string) => Response) => (req: Req): Response => {
    const f = found(req.params.token ?? ''), origin = publicOrigin(req)
    return f ? run(f.p, req, origin, `${origin}/h/${req.params.token}`, f.until) : gone()
  }
  const page = route((p, _req, _origin, at, until) => handoutPage(p, at, until))
  return {
    // The project's link, the same one with 7 new days while it works, and the prompt that names it.
    '/api/handout': { POST: o.api((b, req) => {
      const cache = o.cacheOf(req), p = projectOf(cache, typeof b?.app === 'string' ? b.app.trim() : '')
      if (!p) return Response.json({ error: 'no such project, or its Home is not drawn yet' }, { status: 404 })
      const own = cache.ownShared(p.app), old = own.handout
      const works = old && Date.parse(old.until) > Date.now()
      if (old && !works) o.ended(old.token)
      const token = works ? old.token : crypto.randomUUID().replace(/-/g, '')
      const until = new Date(Date.now() + HANDOUT_DAYS * 24 * 3600_000).toISOString()
      own.handout = { token, until }
      cache.save()
      o.made(token, req)
      const url = `${publicOrigin(req)}/h/${token}`
      return Response.json({ url, until, prompt: handoutPrompt(url, nameLine(p), until), missing: plannedScreens(p.entries).length })
    }) },
    '/h/:token': page,
    '/h/:token/': page,
    '/h/:token/screens/:file': route((p, req, origin, at) => screenAt(p, req.params.file ?? '', origin, at)),
    '/h/:token/:file': route((p, req, _origin, at) => {
      const file = req.params.file ?? ''
      if (file === 'sketch.css') return styles()
      if (file === 'links.js') return links(p)
      if (!file.endsWith('.zip')) return plain('No such file', [`<p><a href="${esc(at)}">Back to the handout.</a></p>`], 404)
      const zip = zipResponse(p)
      for (const [k, v] of Object.entries(PRIVATE)) zip.headers.set(k, v)
      return zip
    }),
  }
}
