// Feature: one purpose, one screen (XWZ041): only the item a screen is drawn for links to it, on Home (in every list
// there) and on later screens; a screen is named by its purpose; one form is one screen even when Home and the item's
// page both link to it (cassette: one-screen). A prompt change forces a new recording, so this checks the new prompt.
import { afterAll, describe, expect, test } from 'bun:test'
import { DEFAULT_MODEL, ScreenCache, screenRef, type CacheEntry, type ModelId } from '@uxwoz/core'
import { createServer } from '@uxwoz/web/src/server.ts'
import { cassette } from './cassette.ts'

const tape = cassette('one-screen')
afterAll(tape.save)

const PLANTS = ['Monstera', 'Pothos', 'Snake plant']
const LOG = /^\W*log (a )?watering/i

/** `item`: the plant the link belongs to: the one it names itself, else the last one named before it. */
interface Control { id: string; action: string; label: string; item: string | null }

/** Every link to a screen other than Home, in page order. Reads flat markup and nested markup alike. */
function controls(html: string): Control[] {
  const out: Control[] = []
  let before = '', open: Control[] = [], off = false
  const last = (s: string) => PLANTS.map((p) => ({ p, at: s.lastIndexOf(p) })).filter((x) => x.at >= 0).sort((a, b) => b.at - a.at)[0]?.p ?? null
  new HTMLRewriter()
    .on('*', { element(el) {
      if (/^(title|script)$/.test(el.tagName)) { off = true; el.onEndTag(() => { off = false }); return }
      const action = el.getAttribute('data-action') ?? '', id = screenRef(action)?.name
      if (!id || id === 'home') return
      const c: Control = { id, action, label: '', item: last(before) }
      out.push(c)
      open.push(c)
      el.onEndTag(() => {
        open = open.filter((x) => x !== c)
        c.label = c.label.replace(/\s+/g, ' ').trim()
        c.item = last(c.label) ?? c.item
      })
    } })
    .onDocument({ text(t) { if (off) return; before += t.text; for (const c of open) c.label += t.text } })
    .transform(html)
  return out
}

/** The first link that belongs to a plant and is not the form's: it opens the item's screen. */
const itemLink = (home: string) => controls(home).find((c) => c.item && !LOG.test(c.label))

/**
 * What is wrong with Home and the item's page, one line each. The app has three screens, so the forward IDs are the
 * item's and the form's and no other. `lists`: how many lists on Home may show the item, each with one link to it.
 */
function problems(home: string, page: string, lists = 1): string[] {
  const out: string[] = [], onHome = controls(home), all = [...onHome, ...controls(page)]
  const item = itemLink(home), form = onHome.find((c) => LOG.test(c.label))
  if (!item) return ['no item links']
  if (!form) return ['no Log watering on Home']
  const toItem = onHome.filter((c) => c.id === item.id)
  if (toItem.length > lists) out.push(`${toItem.length} controls on Home open @${item.id}`)
  const items = [...new Set(all.filter((c) => c.id === item.id).map((c) => c.item))]
  if (items.length > 1) out.push(`@${item.id} opens from ${items.join(' and ')}`)
  const ids = [...new Set(all.map((c) => c.id))].sort(), expected = [...new Set([item.id, form.id])].sort()
  if (expected.length < 2) out.push('the item and the form are one screen')
  if (ids.join() !== expected.join()) out.push(`screens ${ids.join(', ')}; expected ${expected.join(', ')}`)
  for (const id of ids) if (/monstera|pothos|snake/.test(id)) out.push(`@${id} is named after an item`)
  if (!controls(page).some((c) => c.id === form.id)) out.push('the page does not open the form')
  return out
}

describe('the check itself: a good reply passes, each bad one fails', () => {
  const FORM = '<button data-action="@log-watering: log a watering">Log watering</button>'
  const page = `<title>Monstera</title><h1>Monstera</h1><button data-action="@log-watering">Log watering</button><a data-action="back">Back</a>`
  const PLANT = ' data-action="@plant: one plant, drawn for Monstera"'
  const shapes: Record<string, (link: (i: number) => string) => string> = {
    'rows': (link) => `<ul>${PLANTS.map((p, i) => `<li><strong>${p}</strong> <button${link(i)}>Open</button></li>`).join('')}</ul>`,
    'flat h3 and button': (link) => PLANTS.map((p, i) => `<h3>${p}</h3><button${link(i)}>Open</button>`).join(''),
    'dt and dd': (link) => `<dl>${PLANTS.map((p, i) => `<dt>${p}</dt><dd><a${link(i)}>Open</a></dd>`).join('')}</dl>`,
    'linked names': (link) => PLANTS.map((p, i) => `<p><a${link(i)}>${p}</a></p>`).join(''),
  }
  for (const [name, shape] of Object.entries(shapes)) test(name, () => {
    const home = (link: (i: number) => string) => `<title>Plants</title><h1>My plants</h1>${shape(link)}${FORM}`
    expect(problems(home((i) => (i ? '' : PLANT)), page)).toEqual([])
    // Two rows, both to @plant.
    expect(problems(home((i) => (i < 2 ? PLANT : '')), page)).toEqual(['2 controls on Home open @plant', '@plant opens from Monstera and Pothos'])
    // A screen for each row.
    const each = problems(home((i) => ` data-action="@${PLANTS[i]!.toLowerCase().replace(' ', '-')}: ${PLANTS[i]}"`), page)
    expect(each).toContain('screens log-watering, monstera, pothos, snake-plant; expected log-watering, monstera')
    expect(each).toContain('@monstera is named after an item')
  })

  const good = `<title>Plants</title>${shapes['rows']!((i) => (i ? '' : PLANT))}${FORM}`
  test('a second form under another name', () => {
    const other = page.replace('@log-watering', '@water-plant: water one plant')
    expect(problems(good, other)).toEqual(['screens log-watering, plant, water-plant; expected log-watering, plant', 'the page does not open the form'])
    expect(problems(good, `${page}<button data-action="@water-plant: water one plant">Water now</button>`)).toEqual(['screens log-watering, plant, water-plant; expected log-watering, plant'])
  })
  test('a second list whose first row links another item', () => {
    const card = (p: string) => `<article><h2>Due today</h2><h3>${p}</h3><a data-action="@plant: one plant, drawn for ${p}">Open</a></article>`
    expect(problems(card('Pothos') + good, page, 2)).toEqual(['@plant opens from Pothos and Monstera'])
    expect(problems(card('Monstera') + good, page, 2)).toEqual([])
    expect(problems(card('Monstera') + good, page)).toEqual(['2 controls on Home open @plant'])
  })
})

const SCREENS = 'It has three screens and no more: the first screen, a plant\'s page, and the form that logs a watering. There is no menu and no bar of links. A button "Log watering" is on the first screen and on a plant\'s page.'
const APPS = [
  { what: 'one list', lists: 1, app: `An app for my three houseplants, ${PLANTS.join(', ')}. The first screen lists all three. ${SCREENS}` },
  { what: 'two lists', lists: 2, app: `An app for my three houseplants, ${PLANTS.join(', ')}. The first screen has a list "Due today" with Pothos and Snake plant, then a list "All plants" with all three, Monstera first. ${SCREENS}` },
]
describe('one purpose, one screen, on recorded replies', () => {
  // Not Haiku 5.5: it links a second item on about 1 Home in 10 whatever the words (2026-12-22, 40 Homes), so its
  // recording would pass or fail by luck and say nothing about the prompt.
  for (const model of [DEFAULT_MODEL, 'gpt-6.2-sol'] as ModelId[]) for (const { what, lists, app } of APPS) {
    test(`${model}, ${what} on Home`, async () => {
      const server = createServer({ port: 0, cache: new ScreenCache(), fetch: tape.fetch, env: tape.env, log: () => {} })
      const draw = async (body: object): Promise<{ entry: CacheEntry; html: string }> => {
        const res = await fetch(new URL('/api/screen', server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app, model, ...body }) })
        const evs = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
        const entry = evs.find((e) => e.type === 'done')?.entry
        if (!entry) throw new Error(evs.find((e) => e.type === 'error')?.message ?? 'no mock')
        return { entry, html: entry.versions.at(-1)!.html }
      }
      try {
        const home = await draw({})
        for (const p of PLANTS) expect(home.html).toContain(p)
        const link = itemLink(home.html)!
        expect(link).toBeDefined()
        const page = await draw({ action: link.action, from: home.entry.key, label: link.label })
        expect(problems(home.html, page.html, lists)).toEqual([])
        // The page is drawn for the item that links to it.
        expect(page.html).toContain(link.item!)
      } finally { server.stop(true) }
    }, 60_000)
  }
})
