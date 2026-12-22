// Feature: one purpose, one screen (XWZ041): of a list's items only the first links, a screen is named by its purpose,
// and one form is one screen even when Home and the item's page both link to it (cassette: one-screen). A prompt change
// forces a new recording, so this checks the new prompt.
import { afterAll, describe, expect, test } from 'bun:test'
import { DEFAULT_MODEL, ScreenCache, linksIn, screenRef, type CacheEntry, type ModelId } from '@uxwoz/core'
import { createServer } from '@uxwoz/web/src/server.ts'
import { cassette } from './cassette.ts'

const tape = cassette('one-screen')
afterAll(tape.save)

const PLANTS = ['Monstera', 'Pothos', 'Snake plant']
const APP = `An app for my three houseplants, ${PLANTS.join(', ')}: the first screen lists all three, each has a page, and a button "Log watering" is on the first screen and on a plant's page`

interface Node { parent: Node | null; text: string; ids: string[] }

/** The items with a link of their own to a screen: a link inside an element that names that item and no other. */
function linkedItems(html: string, items: string[]): string[] {
  const root: Node = { parent: null, text: '', ids: [] }
  let at = root
  const up = (n: Node, f: (n: Node) => void) => { for (let x: Node | null = n; x; x = x.parent) f(x) }
  const nodes: Node[] = []
  new HTMLRewriter()
    .on('*', { element(el) {
      const n: Node = { parent: at, text: '', ids: [] }
      nodes.push(n)
      const id = screenRef(el.getAttribute('data-action') ?? '')?.name
      if (id && id !== 'home') up(n, (x) => x.ids.push(id))
      if (!el.selfClosing && el.canHaveContent) { at = n; el.onEndTag(() => { at = n.parent! }) }
    } })
    .onDocument({ text(t) { up(at, (x) => { x.text += t.text }) } })
    .transform(html)
  const named = (n: Node) => items.filter((i) => n.text.includes(i))
  return items.filter((i) => nodes.some((n) => n.ids.length && named(n).length === 1 && named(n)[0] === i))
}

const forward = (html: string) => linksIn(html).flatMap((l) => { const r = screenRef(l.action); return r && r.name !== 'home' ? [{ id: r.name, label: l.label }] : [] })

test('linkedItems sees which rows of a list link', () => {
  const row = (p: string, link: string) => `<li><strong>${p}</strong> <button${link}>Open</button></li>`
  const page = (...links: string[]) => `<title>Plants</title><ul>${PLANTS.map((p, i) => row(p, links[i] ?? '')).join('')}</ul><nav><a data-action="@log: waterings">Log</a></nav>`
  expect(linkedItems(page(' data-action="@plant: one plant"'), PLANTS)).toEqual(['Monstera'])
  expect(linkedItems(page(' data-action="@monstera: Monstera"', ' data-action="@pothos: Pothos"', ' data-action="@snake-plant: Snake plant"'), PLANTS)).toEqual(PLANTS)
  expect(linkedItems(page(' data-action="@plant: one plant"', ' data-action="@plant"'), PLANTS)).toEqual(['Monstera', 'Pothos'])
})

describe('one purpose, one screen', () => {
  for (const model of [DEFAULT_MODEL, 'claude-haiku-5.5'] as ModelId[]) {
    test(`${model}: one row links, no screen is named after a plant, Log watering is one screen`, async () => {
      const server = createServer({ port: 0, cache: new ScreenCache(), fetch: tape.fetch, env: tape.env, log: () => {} })
      const draw = async (body: object): Promise<CacheEntry> => {
        const res = await fetch(new URL('/api/screen', server.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: APP, model, ...body }) })
        const evs = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
        const entry = evs.find((e) => e.type === 'done')?.entry
        if (!entry) throw new Error(evs.find((e) => e.type === 'error')?.message ?? 'no mock')
        return entry
      }
      try {
        const home = await draw({}), homeHtml = home.versions.at(-1)!.html
        for (const p of PLANTS) expect(homeHtml).toContain(p)
        expect(linkedItems(homeHtml, PLANTS)).toEqual([PLANTS[0]!])

        const item = linksIn(homeHtml).find((l) => /plant/.test(screenRef(l.action)?.name ?? '') && !/plants|add|new/.test(screenRef(l.action)!.name))!
        const page = await draw({ action: item.action, from: home.key, label: item.label }), pageHtml = page.versions.at(-1)!.html
        const links = [...forward(homeHtml), ...forward(pageHtml)]
        for (const { id } of links) expect(id).not.toMatch(/monstera|pothos|snake/)

        const form = (html: string) => new Set(forward(html).filter((l) => /^\W*log (a )?watering/i.test(l.label)).map((l) => l.id))
        expect(form(homeHtml).size).toBe(1)
        expect(form(pageHtml)).toEqual(form(homeHtml))
      } finally { server.stop(true) }
    }, 60_000)
  }
})
