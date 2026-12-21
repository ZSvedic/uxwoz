// XWZ036 step 0, the wider trial of "one box" (process/plans/2026-12-21-architecture-review.md): every call that
// draws a mock gets the screen list, Home's HTML and the HTML of the mock clicked from; no boxes, no filing, no fixer.
// No app code is changed: the texts below are the first trial's, and only Home's request is shortened.
//
//   bun --env-file=../.env scripts/one-box-trial.ts home <variant> [n]   n Terra Homes, one at a time (variant: today, trial, short)
//   bun --env-file=../.env scripts/one-box-trial.ts run [variant]        the 20-mock project, the Redraws, then the 7 examples x 2 devices x 3 models
//   bun --env-file=../.env scripts/one-box-trial.ts few [variant]        plants (small phone) and invoices (laptop) only, 3 models
//   TRIAL_DIR=<folder> and TRIAL_CAP=<dollars> keep a run apart from the first one, in temp/one-box-trial/<folder>
//   bun scripts/one-box-trial.ts page                                    the gallery and the result from what was drawn
//
// Every reply is kept in temp/one-box-trial/calls.json under its own key, so a run that stops is resumed and a key
// already drawn costs nothing. Live calls stop when the billed costs reach CAP_USD.
// A known limit: a link "@id" with no line to a screen not on the list is skipped (the app would plan it from the
// link's label), so on 2026-12-21 some Homes of Haiku and DeepSeek got fewer than four later mocks. Fixing it here
// would change which mocks a walk picks, and `page` replays the walks from calls.json.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  DEVICES, HOME_LINE, NAV_CSS, SCREEN_CSS, SEED_RULES, STARTERS, SYSTEM_PROMPT, decode, drawRequest, extractFragment, linksIn, promptFromLabel, screenIdea, screenRef, screenRules,
  streamModel, type Device, type ModelId,
} from '@uxwoz/core'

const ROOT = resolve(import.meta.dir, '../../temp/one-box-trial', process.env.TRIAL_DIR ?? '')
const CALLS = join(ROOT, 'calls.json')
const CAP_USD = Number(process.env.TRIAL_CAP ?? 0.5)
/** What one call may cost at most, held while it runs, so calls in flight cannot carry the sum past the cap. */
const RESERVE_USD = 0.012
const DEADLINE_MS = 20_000
const ABORT_MS = 45_000
const TODAY_HOME_S = 6.7
const MODELS: ModelId[] = ['gpt-6.1-terra-screens', 'claude-haiku-5.5', 'deepseek-v4.1-flash']
const SHORT: Record<string, string> = { 'gpt-6.1-terra-screens': 'Terra', 'claude-haiku-5.5': 'Haiku', 'deepseek-v4.1-flash': 'DeepSeek' }
const SIZES: Device[] = ['small-phone', 'laptop']
/** The Redraw's project: the clinic example on Terra. Its mocks linked only to one another after six, so it is small. */
const BIG = { sid: 'clinic', device: 'laptop' as Device, model: 'gpt-6.1-terra-screens' as ModelId, mocks: 20 }
/** The 20-mock project: an idea with enough screens for 20 clicks, on Haiku, the cheapest of the three and the one
 * most likely to let a fact drift (the first trial's slip), so the money left goes to Terra's walks. */
const LONG = { model: 'claude-haiku-5.5' as ModelId, device: 'laptop' as Device, mocks: 20, extra: true,
  app: 'A web app for a small clinic: today\'s appointments by doctor, a patient\'s record with past visits, prescriptions and lab results, booking a new appointment, the waiting room, invoices and payments, doctors\' weekly schedules, rooms, messages to patients, and monthly reports.' }

// ---- The first trial's texts -------------------------------------------------------------------------------------

const SYSTEM = `You are one of the designers drawing an app mockup, one screen at a time, for a person who typed an idea and now clicks through the screens. Each request asks for one screen.

# What happens to your reply

Your reply is the HTML of one screen and nothing else: it starts with <title>, with no <html>, <head> or <body>, no markdown fence and no words around it.

- The app shows it in a frame of the device's size, as the body of a page. A longer page scrolls inside the frame.
- Classless Pico.css is loaded, so plain semantic HTML (headings, p, small, label + input, select, button, article for a card, table, nav, details, mark, progress) is already styled. The person can switch the whole project between a clean look and a pencil sketch; both restyle plain elements, so the reply has no <style> and no classes, only a few inline styles for layout.
- Nothing else is loaded and nothing can be: no network, no images or fonts from outside, no camera, microphone, files or storage. A chart is inline SVG; a camera view is a box.
- One <script> at the end works, once the screen is complete.
- The person watches the screen appear as you write it, and a reply that takes over 20 seconds is thrown away. So a reply is at most about 2,500 characters: minimal markup, no comments, 2 to 4 items in a list.

The app reads three things in your HTML. Everything else is shown as you wrote it.

1. <title> and <meta name="idea" content="...">, first in the reply: the screen's name on the canvas (1 to 4 words) and one sentence on this design's idea. Neither shows in the screen.
2. data-action="@id" on a control: a click opens the screen with that ID. For a screen the list does not have, write data-action="@id: what that screen is for"; the app adds it to the list, and it is drawn when first clicked. One ID is one drawing: every control with the same ID opens the same screen with the same content.
3. data-action="back": a click returns to the screen the person came from.

A control with no data-action opens no screen.

# What you are given

- The idea the person typed, and the device.
- The screens so far: each has an ID and one line that says what it is for. A line "a -> b" says a control on a opens b.
- The first screen in full, and the screen the click came from in full. The first screen's <meta name="rule"> lines are the project's rules: every screen keeps to them.

Nothing is shared between screens but what you write. So a part that belongs on every screen, such as a bar of the main screens, is written again on each screen, the same as the first screen has it, with the link to the screen being drawn marked (aria-current="page"). Names, words and example data stay as the screens you are given have them.

A wrong screen costs the person one click on Draw again, so when unsure draw the simple thing.`

/** Step 2's texts, tried on a few calls before they go into the app ("final"): Rules come as a list of their own and
 * leave Home's HTML, the row is named as Part 1 names it, and a screen is asked to link on to new screens (the wider
 * trial's later mocks seldom did). */
const SYSTEM_FINAL = SYSTEM
  .replace(`- The first screen in full, and the screen the click came from in full. The first screen's <meta name="rule"> lines are the project's rules: every screen keeps to them.`,
    `- The project's rules: every screen keeps to them.\n- The first screen in full, and the screen the click came from in full.`)
  .replace('such as a bar of the main screens,', 'such as the row of links the first screen has,')
  .replace('A wrong screen costs', `Each screen also leads on. Where a person would expect to go somewhere the list does not have yet, such as an item's own page, a form or a setting, give that control a link to a new screen. The project grows by these links.

A wrong screen costs`)
if (SYSTEM_FINAL === SYSTEM || !SYSTEM_FINAL.includes('The project grows') || !SYSTEM_FINAL.includes("The project's rules: every")) throw new Error('SYSTEM changed: the final texts found no place')

/** Today's seed list from "Moving around" on, with the first trial's two added lines. */
const SEED = SEED_RULES.slice(SEED_RULES.indexOf('Moving around'))
  .replace('- Screens follow one another as steps; each shows Back and which step it is.', '$&\n- Every screen except the first has a way back near its top.')
  .replace('- Each screen starts with its title, under the navigation.', '$&\n- On a laptop or a monitor, parts sit side by side and a field is no wider than what goes in it.')
if (!SEED.includes('a way back near its top') || !SEED.includes('no wider than what goes in it')) throw new Error('SEED_RULES changed: the two lines found no place')

const HOME_TRIAL = `This is the project's first screen. After the idea, write four or five rules as <meta name="rule" content="short-id: the rule">, each one sentence of at most 120 characters. Every later screen is given this screen in full and is drawn to its rules, this one too. Below are common choices, grouped by decision, as a seed: for the decisions that matter in this app take the choice that fits, or write your own.`

/** Home asked for less: fewer, shorter rules and a short screen, so Terra's Home is no slower than today's. */
const HOME_SHORT = `This is the project's first screen. After the idea, write four rules as <meta name="rule" content="short-id: the rule">, each one short sentence. Every later screen is given this screen in full and keeps to its rules. Pick from the seed below or write your own. Keep this screen short: at most about 1,500 characters.`

/** Shorter still: the screen at most about 1,200 characters. */
const HOME_TIGHT = HOME_SHORT.replace('1,500', '1,200')

type Variant = 'today' | 'trial' | 'short' | 'tight' | 'final'
const homeAsk = (v: Variant) => (v === 'tight' || v === 'final' ? HOME_TIGHT : v === 'short' ? HOME_SHORT : HOME_TRIAL)

const systemFor = (v?: Variant) => (v === 'final' ? SYSTEM_FINAL : SYSTEM)

const head = (app: string, device: Device) => `App: ${app}\nDevice: ${DEVICES[device].request}.`

function homeRequest(app: string, device: Device, v: Variant): { system: string; user: string } {
  if (v === 'today') {
    const paper = { app, device, titles: [`home: ${HOME_LINE}`], lines: [], components: [], rules: [], data: [] }
    return { system: SYSTEM_PROMPT, user: drawRequest(paper, { id: 'home', line: HOME_LINE }, null, false, true) }
  }
  return { system: systemFor(v), user: `${head(app, device)}\n\nScreens: (none yet)\n\nDraw this screen: home: the first screen\n\n${homeAsk(v)}\n\n${SEED}` }
}

// ---- A project as the trial keeps it --------------------------------------------------------------------------------

interface Mock { id: string; line: string; from: string | null; label: string; depth: number; key: string; html: string }
/** `v` "final": the rules are kept apart from Home's HTML, and a link with no line plans its screen from its label. */
interface Project { app: string; device: Device; screens: Map<string, string>; edges: Set<string>; mocks: Map<string, Mock>; v?: Variant; rules?: string[] }

const newProject = (app: string, device: Device, v?: Variant): Project => ({ app, device, screens: new Map(), edges: new Set(), mocks: new Map(), v })

/** The links of a drawn mock: screens new to the list are added with their line, and each link is a line from it. */
function learn(p: Project, id: string, html: string) {
  for (const l of linksIn(html)) {
    const ref = screenRef(l.action)
    if (!ref || ref.name === id) continue
    if (!p.screens.has(ref.name) && ref.prompt) p.screens.set(ref.name, ref.prompt)
    else if (!p.screens.has(ref.name) && p.v === 'final' && l.label) p.screens.set(ref.name, promptFromLabel(ref.name, l.label))
    if (p.screens.has(ref.name)) p.edges.add(`${id} -> ${ref.name}`)
  }
}

function paper(p: Project): string {
  const titles = [...p.screens].map(([id, line]) => `${id}: ${line}`).join('\n')
  return `${head(p.app, p.device)}\n\nScreens, the first screen first (id: what it is for):\n${titles}\n\nLines (a control on the first screen opens the second):\n${[...p.edges].join('\n') || '(none)'}`
}

const rulesText = (p: Project) => (p.v === 'final' ? `\n\nRules (every screen keeps to them):\n${p.rules?.join('\n') || '(none)'}` : '')

function laterRequest(p: Project, id: string, from: Mock, label: string): string {
  const home = p.mocks.get('home')!
  let msg = `${paper(p)}${rulesText(p)}\n\nThe first screen, home, in full:\n${home.html}`
  if (from.id !== 'home') msg += `\n\nThe screen the click came from, ${from.id}:\n${from.html}`
  return `${msg}\n\nDraw this screen: ${id}: ${p.screens.get(id)}\nThe click came from "${label}" on ${from.id}.`
}

/** An Edit, as the app's Edit asks it, with Home in full; a Redraw is an Edit with a fixed change. */
function editRequest(p: Project, m: Mock, change: string): string {
  const home = p.mocks.get('home')!
  const first = m.id === 'home' ? '' : `\n\nThe first screen, home, in full:\n${home.html}`
  return `${paper(p)}${rulesText(p)}${first}\n\nThe screen as it is now, ${m.id} (${m.line}):\n${m.html}\n\n`
    + `Reply with the HTML of this screen again with one change; keep everything else as it is, including its data-action links. The change: ${change}`
}

const REDRAW = 'The first screen changed after this screen was drawn. Change only what now disagrees with the first screen and its rules, such as the row of links; keep everything else as it is, including the changes the person asked for.'

// ---- Calls, kept and metered ---------------------------------------------------------------------------------------

interface Call { key: string; model: ModelId; html: string; ms: number; firstMs: number | null; usd: number | null; finish: string | null; fence: boolean; err?: string; at: string }
const calls: Record<string, Call> = existsSync(CALLS) ? JSON.parse(readFileSync(CALLS, 'utf8')) : {}
const save = () => writeFileSync(CALLS, JSON.stringify(calls, null, 1))
const spent = () => Object.values(calls).reduce((n, c) => n + (c.usd ?? RESERVE_USD), 0)
let held = 0
class Stop extends Error {}
/** Set by `page`: every reply comes from calls.json, and a key not drawn ends that walk. */
let offline = false

async function call(key: string, model: ModelId, system: string, user: string): Promise<Call> {
  if (calls[key] && (!calls[key].err || offline)) return calls[key]
  if (offline) throw new Stop(`not drawn: ${key}`)
  if (spent() + held + RESERVE_USD > CAP_USD) throw new Stop(`stopped at $${spent().toFixed(4)}: the next call could pass $${CAP_USD}`)
  held += RESERVE_USD
  const t0 = performance.now()
  let raw = '', firstMs: number | null = null, usd: number | null = null, finish: string | null = null, err: string | undefined
  try {
    for await (const ev of streamModel({ model, system, user, signal: AbortSignal.timeout(ABORT_MS) })) {
      if (ev.type === 'text') { firstMs ??= Math.round(performance.now() - t0); raw += ev.text } else { usd = ev.costUsd; finish = ev.finishReason }
    }
  } catch (e) { err = String((e as Error).message ?? e).slice(0, 300) } finally { held -= RESERVE_USD }
  const c: Call = { key, model, html: extractFragment(raw), ms: Math.round(performance.now() - t0), firstMs, usd, finish, fence: /```/.test(raw), at: new Date().toISOString(), ...(err && { err }) }
  if (!err && finish !== 'stop') c.err = `finish ${finish}`
  calls[key] = c
  save()
  console.log(`${c.at.slice(11, 19)} ${key.padEnd(46)} ${(c.ms / 1000).toFixed(1).padStart(5)} s ${String(c.html.length).padStart(5)} ch $${(usd ?? 0).toFixed(4)} | $${spent().toFixed(3)}${c.err ? ` ERR ${c.err}` : ''}`)
  return c
}

// ---- The row of links ----------------------------------------------------------------------------------------------

const text = (h: string) => decode(h.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()

/** The row of links: the <nav> with the most links; its items, each its text, in order (li when it has li, else a and button). */
export function rowOf(html: string): { items: string[]; current: string[] } | null {
  let best: { items: string[]; current: string[]; links: number } | null = null
  for (const m of html.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/gi)) {
    const body = m[1]!
    const parts = /<li\b/i.test(body) ? [...body.matchAll(/<li\b[^>]*>([\s\S]*?)(?=<li\b|<\/ul>|<\/ol>|$)/gi)].map((x) => x[1]!)
      : [...body.matchAll(/<(a|button)\b[^>]*>[\s\S]*?<\/\1>/gi)].map((x) => x[0])
    const items = parts.map(text).filter(Boolean)
    const current = parts.filter((x) => /aria-current/i.test(x)).map(text)
    const links = (body.match(/data-action=|aria-current/gi) ?? []).length
    if (items.length >= 2 && (!best || links > best.links)) best = { items, current, links }
  }
  return best && { items: best.items, current: best.current }
}

/** Every <nav>'s items in a mock, for "does any of them equal Home's row". */
const rowsIn = (html: string) => [...html.matchAll(/<nav\b[\s\S]*?<\/nav>/gi)].map((m) => rowOf(m[0])?.items ?? [])

const sameRow = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x.toLowerCase() === b[i]!.toLowerCase())

// ---- Walks ---------------------------------------------------------------------------------------------------------

function mockOf(p: Project, c: Call, id: string, from: Mock | null, label: string): Mock {
  const m: Mock = { id, line: id === 'home' ? screenIdea(c.html) || HOME_LINE : p.screens.get(id)!, from: from?.id ?? null, label, depth: from ? from.depth + 1 : 0, key: c.key, html: c.html }
  p.mocks.set(id, m)
  learn(p, id, c.html)
  return m
}

async function drawHome(prefix: string, model: ModelId, p: Project, v: Variant): Promise<Mock | null> {
  const { system, user } = homeRequest(p.app, p.device, v)
  const c = await call(`${prefix}/home`, model, system, user)
  if (c.err) return null
  p.screens.set('home', screenIdea(c.html) || HOME_LINE)
  const m = mockOf(p, c, 'home', null, '')
  if (p.v === 'final') {
    p.rules = screenRules(c.html).map((r) => `${r.id}: ${r.text}`)
    m.html = c.html.replace(/<meta\s+name="rule"[^>]*>\s*/gi, '')
  }
  return m
}

async function drawFrom(prefix: string, model: ModelId, p: Project, id: string, from: Mock, label: string): Promise<Mock | null> {
  const c = await call(`${prefix}/${id}`, model, systemFor(p.v), laterRequest(p, id, from, label))
  return c.err ? null : mockOf(p, c, id, from, label)
}

/** The new screens a mock links to, in its order, not yet drawn, with the link's label; `inRow`: inside its row of links. */
function newLinks(p: Project, m: Mock): { id: string; label: string; inRow: boolean }[] {
  const navs = [...m.html.matchAll(/<nav\b[\s\S]*?<\/nav>/gi)].map((x) => x[0]).join('')
  const out: { id: string; label: string; inRow: boolean }[] = []
  for (const l of linksIn(m.html)) {
    const ref = screenRef(l.action)
    if (!ref || ref.name === 'home' || p.mocks.has(ref.name) || !p.screens.has(ref.name) || out.some((o) => o.id === ref.name)) continue
    out.push({ id: ref.name, label: l.label, inRow: navs.includes(l.action) })
  }
  return out
}

/** Home and four later mocks up to two clicks deep: one from the row, one from Home's content, one from each of those. */
async function walk(prefix: string, model: ModelId, p: Project, v: Variant) {
  const home = await drawHome(prefix, model, p, v)
  if (!home) return
  const first = newLinks(p, home)
  const a = first.find((l) => l.inRow) ?? first[0]
  const b = first.find((l) => !l.inRow && l !== a) ?? first.find((l) => l !== a)
  const level1: Mock[] = []
  for (const l of [a, b]) if (l) { const m = await drawFrom(prefix, model, p, l.id, home, l.label); if (m) level1.push(m) }
  for (const from of level1) {
    const l = newLinks(p, from)[0]
    if (l) await drawFrom(prefix, model, p, l.id, from, l.label)
  }
  // Fewer than four: more from Home or from what is drawn, at most two clicks deep.
  for (const from of [home, ...level1]) while (p.mocks.size < 5) {
    const l = newLinks(p, from)[0]
    if (!l || !(await drawFrom(prefix, model, p, l.id, from, l.label))) break
  }
}

/** The 20-mock project: every new link drawn breadth first. */
/** The 20-mock project's later mocks linked only to screens already drawn after nine, so the screens the idea names
 * are drawn as if a control on a drawn mock opened them: id, line, the mock clicked from, the control's label. */
const EXTRA: [string, string, string, string][] = [
  ['prescriptions', "the patient's prescriptions, current and past", 'record', 'Prescriptions'],
  ['lab-results', "the patient's lab results", 'record', 'Lab results'],
  ['lab-result', 'one lab result with its values and reference ranges', 'lab-results', 'the first result'],
  ['schedules', "doctors' weekly schedules", 'appointments', 'Schedules'],
  ['doctor-week', "one doctor's week with booked and free slots", 'schedules', 'the first doctor'],
  ['book', 'booking a new appointment', 'appointments', 'New appointment'],
  ['rooms', 'the rooms and who is in each now', 'home', 'Rooms'],
  ['invoice', 'one invoice with its lines and payments', 'billing', 'the first invoice'],
  ['payment', 'recording a payment for an invoice', 'invoice', 'Record payment'],
  ['reports', 'monthly reports: visits, revenue, no-shows', 'home', 'Reports'],
  ['message', 'one message thread with a patient', 'messages', 'the first message'],
]

async function big(prefix: string, v: Variant, o: { model: ModelId; app: string; device: Device; mocks: number; extra?: boolean }): Promise<Project> {
  const p = newProject(o.app, o.device)
  const home = await drawHome(prefix, o.model, p, v)
  if (!home) return p
  const queue: Mock[] = [home]
  while (queue.length && p.mocks.size < o.mocks) {
    const from = queue.shift()!
    for (const l of newLinks(p, from)) {
      if (p.mocks.size >= o.mocks) break
      const m = await drawFrom(prefix, o.model, p, l.id, from, l.label)
      if (m) queue.push(m)
    }
  }
  if (o.extra) for (const [id, line, fromId, label] of EXTRA) {
    const from = p.mocks.get(fromId)
    if (p.mocks.size >= o.mocks || !from || p.mocks.has(id)) continue
    p.screens.set(id, line)
    p.edges.add(`${fromId} -> ${id}`)
    await drawFrom(prefix, o.model, p, id, from, label)
  }
  return p
}

/** Five later mocks get an Edit each; Home's row gets an item; the five are redrawn; each is checked for its Edit. */
const EDITS: { change: string; mark: string }[] = [
  { change: 'Add a line at the very end of the page, in small text: "Synced with the clinic server at 08:15".', mark: 'Synced with the clinic server at 08:15' },
  { change: 'Under the main heading, add a short note: "Only staff on duty can change this."', mark: 'Only staff on duty can change this' },
  { change: 'Add a button "Print summary" next to the main button.', mark: 'Print summary' },
  { change: 'Add a badge "Pilot" right after the main heading\'s text.', mark: 'Pilot' },
  { change: 'Rename the main button to "Save and notify".', mark: 'Save and notify' },
]
const HOME_CHANGE = 'Add an item "Help" at the end of the row of links; it opens a new screen: data-action="@help: how to use the front desk app".'

interface Redrawn { id: string; mark: string; change: string; edited: string; redrawn: string | null; keptEdit: boolean; editTook: boolean; rowNow: boolean }

async function redraws(prefix: string, p: Project): Promise<{ homeBefore: string; homeAfter: string; rows: Redrawn[] } | null> {
  const later = [...p.mocks.values()].filter((m) => m.id !== 'home')
  const picked = [...later.filter((m) => m.depth === 1).slice(0, 3), ...later.filter((m) => m.depth >= 2).slice(0, 2)]
  for (const m of later) if (picked.length < 5 && !picked.includes(m)) picked.push(m)
  const edited: { m: Mock; e: (typeof EDITS)[number]; c: Call }[] = []
  for (const [i, m] of picked.entries()) {
    const e = EDITS[i]!
    const c = await call(`${prefix}/edit/${m.id}`, BIG.model, systemFor(p.v), editRequest(p, m, e.change))
    if (!c.err) edited.push({ m: { ...m, html: c.html }, e, c })
  }
  const home = p.mocks.get('home')!
  const hc = await call(`${prefix}/edit/home`, BIG.model, systemFor(p.v), editRequest(p, home, HOME_CHANGE))
  if (hc.err) return null
  p.mocks.set('home', { ...home, html: hc.html })
  learn(p, 'home', hc.html)
  const has = (html: string, mark: string) => text(html).toLowerCase().includes(mark.toLowerCase())
  const newRow = rowOf(hc.html)?.items ?? []
  const rows: Redrawn[] = []
  for (const { m, e } of edited) {
    const c = await call(`${prefix}/redraw/${m.id}`, BIG.model, systemFor(p.v), editRequest(p, m, REDRAW))
    const r = c.err ? null : c.html
    rows.push({ id: m.id, mark: e.mark, change: e.change, edited: m.html, redrawn: r, editTook: has(m.html, e.mark), keptEdit: !!r && has(r, e.mark),
      rowNow: !!r && rowsIn(r).some((x) => sameRow(x, newRow)) })
  }
  p.mocks.set('home', home)
  return { homeBefore: home.html, homeAfter: hc.html, rows }
}

// ---- Commands ------------------------------------------------------------------------------------------------------

async function homes(v: Variant, n: number) {
  const pairs = STARTERS.flatMap((s) => SIZES.map((d) => [s, d] as const)).slice(0, n)
  for (const [s, d] of pairs) {
    const { system, user } = homeRequest(s.prompt, d, v)
    await call(`try/${v}/${s.id}/${d}`, 'gpt-6.1-terra-screens', system, user)
  }
  const done = pairs.map(([s, d]) => calls[`try/${v}/${s.id}/${d}`]!).filter((c) => !c.err)
  const ms = done.map((c) => c.ms).sort((a, b) => a - b)
  console.log(`${v}: ${done.length} Homes, median ${(median(ms) / 1000).toFixed(1)} s (today ${TODAY_HOME_S} s), ${ms.map((x) => (x / 1000).toFixed(1)).join(' ')}; chars ${done.map((c) => c.html.length).join(' ')}`)
}

/** `only`: the examples and devices to walk, and nothing else (no 20-mock project, no Redraw). */
async function run(v: Variant, only?: [string, Device][]) {
  const lane = async (model: ModelId, before?: () => Promise<void>) => {
    try {
      if (before) await before()
      for (const s of STARTERS) for (const d of SIZES) {
        if (only && !only.some(([id, dev]) => id === s.id && dev === d)) continue
        await walk(`${v}/${SHORT[model]}/${s.id}/${d}`, model, newProject(s.prompt, d, v), v)
      }
    } catch (e) { if (e instanceof Stop) console.log(`${SHORT[model]}: ${e.message}`); else throw e }
  }
  const bigFirst = async () => { const p = await big(`${v}/big`, v, { ...BIG, app: clinic }); await redraws(`${v}/big`, p) }
  const longFirst = async () => { await big(`${v}/long`, v, LONG) }
  await Promise.all([lane('gpt-6.1-terra-screens', only ? undefined : bigFirst), lane('claude-haiku-5.5', only ? undefined : longFirst), lane('deepseek-v4.1-flash')])
  console.log(`spent $${spent().toFixed(4)}`)
}

const clinic = STARTERS.find((x) => x.id === BIG.sid)!.prompt
const [cmd, arg, n] = process.argv.slice(2)
mkdirSync(ROOT, { recursive: true })
if (cmd === 'home') await homes((arg ?? 'trial') as Variant, Number(n ?? 4))
else if (cmd === 'run') await run((arg ?? 'short') as Variant)
else if (cmd === 'few') await run((arg ?? 'final') as Variant, [['plants', 'small-phone'], ['invoices', 'laptop']])
else if (cmd === 'page') page((arg ?? 'short') as Variant)
else console.log('home <today|trial|short> [n] | run [variant] | page [variant]')

function median(xs: number[]): number {
  const a = [...xs].sort((x, y) => x - y), h = a.length >> 1
  return a.length === 0 ? NaN : a.length % 2 ? a[h]! : (a[h - 1]! + a[h]!) / 2
}

// ---- The gallery and the result --------------------------------------------------------------------------------------

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const SCALE: Record<string, number> = { 'small-phone': 0.6, laptop: 0.34 }

function frame(html: string, device: Device, caption: string, bad = false): string {
  const { width, height } = DEVICES[device], k = SCALE[device] ?? 0.4
  // framePage's own script and CSS are 20 KB a frame, too much for 240 frames: the page holds the CSS once and puts it
  // into each frame as it loads (same origin), which works from a file and in the app's Browser pane alike.
  const doc = `<!doctype html><html data-theme="light"><head><meta charset="utf-8"></head><body><main>${html}</main></body></html>`
  return `<figure${bad ? ' class="bad"' : ''}><div class="f" style="width:${Math.round(width * k)}px;height:${Math.round(height * k)}px">`
    + `<iframe loading="lazy" sandbox="allow-scripts allow-same-origin" style="width:${width}px;height:${height}px;transform:scale(${k})" srcdoc="${esc(doc)}"></iframe></div>`
    + `<figcaption>${caption}</figcaption></figure>`
}

interface Checked { m: Mock; c: Call; kept: boolean | null; marked: boolean | null }

/** A later mock against Home: does one of its navs list Home's row, and is its own item the marked one. */
function check(p: Project, m: Mock): Pick<Checked, 'kept' | 'marked'> {
  const homeRow = rowOf(p.mocks.get('home')!.html)
  if (!homeRow || m.id === 'home') return { kept: null, marked: null }
  const row = [...m.html.matchAll(/<nav\b[\s\S]*?<\/nav>/gi)].map((x) => rowOf(x[0])).find((r) => r && sameRow(r.items, homeRow.items))
  const own = linksIn(p.mocks.get('home')!.html).find((l) => screenRef(l.action)?.name === m.id)
  const inRow = own && homeRow.items.some((x) => x.toLowerCase() === own.label.toLowerCase())
  return { kept: !!row, marked: !row || !inRow ? null : row.current.length === 1 && row.current[0]!.toLowerCase() === own!.label.toLowerCase() }
}

async function page(v: Variant) {
  offline = true
  const css = `${readFileSync(resolve(import.meta.dir, '../packages/web/themes/pico.css'), 'utf8')}\n${NAV_CSS}\n${SCREEN_CSS}`
  const secs = (ms: number) => (ms / 1000).toFixed(1)
  const out: string[] = [], projects: { model: ModelId; sid: string; device: Device; p: Project; checked: Checked[] }[] = []
  for (const s of STARTERS) for (const d of SIZES) for (const model of MODELS) {
    const p = newProject(s.prompt, d, v)
    try { await walk(`${v}/${SHORT[model]}/${s.id}/${d}`, model, p, v) } catch (e) { if (!(e instanceof Stop)) throw e }
    if (!p.mocks.size) continue
    const checked = [...p.mocks.values()].map((m) => ({ m, c: calls[m.key]!, ...check(p, m) }))
    projects.push({ model, sid: s.id, device: d, p, checked })
  }
  const bp = newProject(clinic, BIG.device), lp = newProject(LONG.app, LONG.device)
  let rd: Awaited<ReturnType<typeof redraws>> = null
  try { Object.assign(bp, await big(`${v}/big`, v, { ...BIG, app: clinic })); rd = await redraws(`${v}/big`, bp) } catch (e) { if (!(e instanceof Stop)) throw e }
  try { Object.assign(lp, await big(`${v}/long`, v, LONG)) } catch (e) { if (!(e instanceof Stop)) throw e }

  // The counts.
  const longChecked = [...lp.mocks.values()].map((m) => ({ m, c: calls[m.key]!, ...check(lp, m) }))
  const judgedLong = longChecked.filter((c) => c.kept !== null)
  const later = projects.flatMap((x) => x.checked.filter((c) => c.m.id !== 'home'))
  const judged = later.filter((c) => c.kept !== null), kept = judged.filter((c) => c.kept)
  const noRow = projects.filter((x) => !rowOf(x.p.mocks.get('home')!.html))
  const marks = judged.filter((c) => c.marked !== null), markedOk = marks.filter((c) => c.marked)
  const terraHomes = projects.filter((x) => x.model === 'gpt-6.1-terra-screens').map((x) => x.checked[0]!.c.ms)
  const tries = Object.values(calls).filter((c) => c.key.startsWith(`try/${v}/`)).map((c) => c.ms)
  const today = Object.values(calls).filter((c) => c.key.startsWith('try/today/')).map((c) => c.ms)
  const all = Object.values(calls)
  const past = all.filter((c) => !c.key.startsWith('try/') && c.ms > DEADLINE_MS)
  const byModel = MODELS.map((model) => {
    const l = later.filter((c) => c.c.model === model), j = l.filter((c) => c.kept !== null)
    const h = projects.filter((x) => x.model === model).map((x) => x.checked[0]!.c.ms)
    return `| ${SHORT[model]} | ${projects.filter((x) => x.model === model).length} | ${j.filter((c) => c.kept).length} of ${j.length} | ${secs(median(h))} s | ${secs(median(l.map((c) => c.c.ms)))} s | $${all.filter((c) => c.model === model).reduce((n, c) => n + (c.usd ?? 0), 0).toFixed(3)} |`
  })
  const lines = [
    `# One box, the wider trial (${new Date().toISOString().slice(0, 16)})`, '',
    `Home's request: variant "${v}". Spent: $${spent().toFixed(4)} of $${CAP_USD}, ${all.length} calls.`, '',
    `**Row of links kept:** ${kept.length} of ${judged.length} later mocks (${(100 * kept.length / Math.max(1, judged.length)).toFixed(1)}%); pass mark 95%.`,
    `Projects whose Home drew no <nav> row: ${noRow.length} (${noRow.map((x) => `${SHORT[x.model]} ${x.sid} ${x.device}`).join(', ') || 'none'}); their ${noRow.reduce((n, x) => n + x.p.mocks.size - 1, 0)} later mocks are not counted.`,
    `Own item marked: ${markedOk.length} of ${marks.length} mocks whose screen is in the row.`, '',
    `**Terra's Home:** median ${secs(median(terraHomes))} s over ${terraHomes.length} Homes in the run, ${secs(median(tries))} s over the ${tries.length} tries; today's prompt in the same hour ${secs(median(today))} s over ${today.length}; the figure from before, ${TODAY_HOME_S} s.`,
    `Calls past 20 s: ${past.length}${past.length ? ` (${past.map((c) => `${c.key} ${secs(c.ms)} s`).join(', ')})` : ''}.`, '',
    '| Model | Projects | Row kept | Home median | Later median | Spent |', '|---|---:|---:|---:|---:|---:|', ...byModel, '',
    '**Misses:**', ...later.filter((c) => c.kept === false).map((c) => `- ${c.m.key}: ${JSON.stringify(rowsIn(c.m.html))} vs Home ${JSON.stringify(rowOf(projects.find((x) => x.p.mocks.get(c.m.id) === c.m)!.p.mocks.get('home')!.html)?.items)}`), '',
    `**Redraw:** ${rd ? `${rd.rows.filter((r) => r.keptEdit).length} of ${rd.rows.length} kept their Edit (the Edit itself took on ${rd.rows.filter((r) => r.editTook).length}); ${rd.rows.filter((r) => r.rowNow).length} of ${rd.rows.length} show Home's new row.` : 'not run.'}`,
    ...(rd?.rows.map((r) => `- ${r.id}: "${r.mark}" ${r.editTook ? 'in the Edit' : 'NOT in the Edit'}, ${r.keptEdit ? 'kept' : 'LOST'} by the Redraw; new row ${r.rowNow ? 'yes' : 'no'}`) ?? []),
    '', `**The 20-mock project** (${SHORT[LONG.model]}, ${LONG.device}): ${lp.mocks.size} mocks; ${judgedLong.filter((c) => c.kept).length} of ${judgedLong.length} later mocks keep Home's row; ${[...lp.mocks.keys()].filter((id) => EXTRA.some((x) => x[0] === id)).length} of them drawn from the idea's list, because the later mocks linked only to screens already drawn; facts compared by reading facts.txt.`,
    `The Redraw's project (${BIG.sid}, ${SHORT[BIG.model]}): ${bp.mocks.size} mocks; its mocks linked only to one another after that.`,
  ]
  // Notes read by eye, written by hand into notes.md, follow the counts.
  if (existsSync(join(ROOT, 'notes.md'))) lines.push('', readFileSync(join(ROOT, 'notes.md'), 'utf8').trim())
  writeFileSync(join(ROOT, 'result.md'), lines.join('\n') + '\n')
  writeFileSync(join(ROOT, 'facts.txt'), [...lp.mocks.values()].map((m) => `=== ${m.id} (from ${m.from}, depth ${m.depth})\n${text(m.html.replace(/<(script|title|meta)\b[\s\S]*?(<\/\1>|>)/gi, ' '))}`).join('\n\n'))

  // The gallery.
  const cap = (c: Checked) => `<b>${esc(c.m.id)}</b>${c.m.from ? ` ← ${esc(c.m.from)}` : ''} · ${secs(c.c.ms)} s · ${c.c.html.length} ch${c.kept === null ? '' : c.kept ? ' · row ✓' : ' · <b>row ✗</b>'}${c.marked === false ? ' · mark ✗' : ''}`
  out.push(`<!doctype html><meta charset="utf-8"><title>One box: the wider trial</title><style>body{font:14px system-ui;margin:16px;background:#f4f4f2}h2{margin:28px 0 6px;font-size:16px}
.row{display:flex;gap:12px;overflow-x:auto;padding-bottom:8px}figure{margin:0;flex:none}.f{overflow:hidden;border:1px solid #bbb;background:#fff;position:relative}
iframe{border:0;transform-origin:0 0;position:absolute;left:0;top:0}figcaption{font-size:12px;margin-top:4px;max-width:340px}.bad .f{outline:3px solid #d33}pre{white-space:pre-wrap}</style>`)
  out.push(`<script type="text/plain" id="css">${css.replace(/<\//g, '<\\/')}</script><script>
const CSS = document.getElementById('css').textContent.replace(/<\\\//g, '</')
document.addEventListener('load', (e) => { const d = e.target.contentDocument; if (e.target.tagName === 'IFRAME' && d && !d.getElementById('t')) d.head.insertAdjacentHTML('beforeend', '<style id="t">' + CSS + '</style>') }, true)
</script>`)
  out.push(`<h1>One box: the wider trial</h1><pre>${esc(lines.join('\n'))}</pre>`)
  for (const s of STARTERS) for (const d of SIZES) {
    out.push(`<h2>${esc(s.label)}, ${d}</h2><p>${esc(s.prompt)}</p>`)
    for (const x of projects.filter((y) => y.sid === s.id && y.device === d)) {
      out.push(`<h3>${SHORT[x.model]}</h3><div class="row">${x.checked.map((c) => frame(c.m.html, d, cap(c), c.kept === false)).join('')}</div>`)
    }
  }
  out.push(`<h2>The 20-mock project: ${SHORT[LONG.model]}, ${LONG.device}</h2><p>${esc(LONG.app)}</p><div class="row" style="flex-wrap:wrap">${longChecked.map((c) => frame(c.m.html, LONG.device, cap(c), c.kept === false)).join('')}</div>`)
  out.push(`<h2>The Redraw's project: ${esc(BIG.sid)}, ${BIG.device}, ${SHORT[BIG.model]}</h2><div class="row" style="flex-wrap:wrap">${[...bp.mocks.values()].map((m) => frame(m.html, BIG.device, `<b>${esc(m.id)}</b>${m.from ? ` ← ${esc(m.from)}` : ''}`)).join('')}</div>`)
  if (rd) {
    out.push(`<h2>Redraw after Home's row changed</h2><div class="row">${frame(rd.homeBefore, BIG.device, 'Home before')}${frame(rd.homeAfter, BIG.device, 'Home after: "Help" added')}</div>`)
    for (const r of rd.rows) out.push(`<h3>${esc(r.id)}: ${esc(r.change)}</h3><div class="row">${frame(r.edited, BIG.device, 'after the Edit', !r.editTook)}${r.redrawn ? frame(r.redrawn, BIG.device, `after the Redraw: Edit ${r.keptEdit ? 'kept' : 'LOST'}, new row ${r.rowNow ? 'yes' : 'no'}`, !r.keptEdit) : '<p>no Redraw</p>'}</div>`)
  }
  writeFileSync(join(ROOT, 'gallery.html'), out.join('\n'))
  console.log(lines.join('\n'))
  console.log(`\n${join(ROOT, 'gallery.html')}`)
}
