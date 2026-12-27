// New project's two panels (spec/behavior.md, New project), with no page: which one opens, what the box holds
// through draws that work, fail or are left, the closed examples' line, where the list is cut; and the page's headings, which a screen reader reads.
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { STARTERS } from '@uxwoz/core'
import { NewProject, cutHeight, examplesLine, isThere } from '../packages/web/src/new-project.ts'
import { HoldToTalk, type Recognition } from '../packages/web/src/voice.ts'
import { PROMPT_CHARS, fieldWords } from '../packages/web/src/account-ui.ts'

const browser = () => {
  const kept = new Map<string, string>()
  return { get: (k: string) => kept.get(k) ?? null, set: (k: string, v: string) => { kept.set(k, v) } }
}

const rig = (store = browser()) => { const box = { value: '' }; return { box, store, p: new NewProject(box, store) } }
/** Type a sentence and press Draw it. */
const sendIt = ({ box, p }: ReturnType<typeof rig>, text: string) => { box.value = text; return p.send() }
const PLANTS = STARTERS[0]!.prompt, BILL = STARTERS[1]!.prompt

describe('the panel New project opens on', () => {
  test('the examples the first time, then the one opened last in this browser', () => {
    const { p, store } = rig()
    expect(p.panel).toBe('examples')
    p.press('own')
    expect([p.panel, rig(store).p.panel]).toEqual(['own', 'own'])
    p.press('examples')
    expect([p.panel, rig(store).p.panel]).toEqual(['examples', 'examples'])
  })

  test('projects made or samples opened do not matter', () => {
    const { p, store } = rig()
    p.drawn(PLANTS)
    store.set('uxwoz:app', PLANTS)
    expect([p.panel, rig(store).p.panel]).toEqual(['examples', 'examples'])
  })

  test('with the browser\'s storage blocked, the last one is remembered within the page', () => {
    const { p } = rig({ get: () => null, set: () => {} })
    p.press('own')
    expect(p.panel).toBe('own')
    p.press('examples')
    expect(p.panel).toBe('examples')
  })

  test('one a failure opened stays until its text is drawn or the other is pressed; a reload forgets it', () => {
    const r = rig()
    sendIt(r, 'A cat app')
    r.p.failed('A cat app', false)
    expect([r.p.panel, r.p.panel, r.box.value]).toEqual(['own', 'own', 'A cat app']) // closed and opened again
    expect(rig(r.store).p.panel).toBe('examples')
    sendIt(r, 'A cat app, in blue') // corrected, then drawn
    expect(r.p.panel).toBe('own')
    r.p.drawn('A cat app, in blue')
    expect(r.p.panel).toBe('examples')
    sendIt(r, 'A dog app')
    r.p.failed('A dog app', false)
    r.p.press('examples')
    expect([r.p.panel, r.box.value]).toEqual(['examples', 'A dog app'])
  })
})

describe('the box holds only what the person typed', () => {
  test('Draw it takes the sentence out at once; drawn, it is gone for good', () => {
    const r = rig()
    expect(sendIt(r, ' A cat app ')).toBe('A cat app')
    expect([r.box.value, r.p.opening(null), r.p.opening('A cat app')]).toEqual(['', true, false]) // New project opened while it draws
    r.p.drawn('A cat app')
    expect(r.box.value).toBe('')
    r.p.left('A cat app') // the end of the same draw; its project deleted since
    expect([r.box.value, r.p.opening(null)]).toEqual(['', false])
  })

  test('a failed Start over brings its sentence back, its project being gone; a draft waits, never joined', () => {
    for (const next of ['emptied', 'drawn'] as const) {
      const r = rig()
      r.box.value = 'A dog app'
      r.p.failed('A cat app', false)
      expect([r.box.value, r.p.panel]).toEqual(['A cat app', 'own'])
      if (next === 'emptied') { r.box.value = ''; r.p.emptied() } else { r.p.send(); r.p.drawn('A cat app') }
      expect(r.box.value).toBe('A dog app')
    }
  })

  test('a Start over left for another project puts its sentence in the box, after a draft', () => {
    for (const draft of ['', 'A dog app']) {
      const r = rig()
      r.box.value = draft
      r.p.startOver('A cat app')
      expect(r.box.value).toBe(draft)
      r.p.left('A cat app')
      expect(r.box.value).toBe(draft || 'A cat app')
      r.box.value = ''
      r.p.emptied()
      expect(r.box.value).toBe(draft ? 'A cat app' : '')
    }
  })

  test('failed examples open the examples and leave the box alone, one or two in a row', () => {
    const r = rig()
    r.p.press('own')
    for (const draft of ['', 'A dog app']) {
      r.box.value = draft
      for (const ex of [PLANTS, BILL]) { r.p.failed(ex, true); expect([r.box.value, r.p.panel]).toEqual([draft, 'examples']) }
    }
    r.p.drawn(BILL)
    expect([r.box.value, r.p.panel]).toEqual(['A dog app', 'own'])
  })

  test('words typed while it drew wait when it fails, and come back when the box is emptied: never joined', () => {
    const r = rig()
    sendIt(r, 'A cat app')
    r.box.value = 'A cat app for vets'
    r.p.failed('A cat app', false)
    expect(r.box.value).toBe('A cat app')
    r.box.value = ''
    r.p.emptied()
    expect(r.box.value).toBe('A cat app for vets')
    r.box.value = ''
    r.p.emptied()
    expect(r.box.value).toBe('')
  })

  test('or when its sentence is drawn, however often it failed; not while it draws, so a second Enter sends nothing', () => {
    const r = rig()
    sendIt(r, 'A cat app')
    r.box.value = 'A dog app'
    r.p.failed('A cat app', false)
    r.p.send()
    expect(r.box.value).toBe('')
    r.p.failed('A cat app', false)
    expect(r.box.value).toBe('A cat app')
    r.p.send()
    r.p.drawn('A cat app')
    expect(r.box.value).toBe('A dog app')
  })

  test('the same words typed again while it drew are not doubled', () => {
    const r = rig()
    sendIt(r, 'A cat app')
    r.box.value = 'A cat app'
    r.p.failed('A cat app', false)
    r.box.value = ''
    r.p.emptied()
    expect(r.box.value).toBe('')
  })

  test('a draw left for another project gives its sentence back, after what the box holds', () => {
    const r = rig()
    sendIt(r, 'A cat app')
    r.p.left('A cat app')
    expect(r.box.value).toBe('A cat app')
    r.p.send()
    r.box.value = 'A dog app'
    r.p.left('A cat app')
    expect(r.box.value).toBe('A dog app')
    r.p.send()
    r.p.drawn('A dog app')
    expect(r.box.value).toBe('A cat app')
  })

  test('a voice: Draw it takes the words shown, nothing heard later lands in the box, a failure neither', () => {
    const box = { value: '' }
    const heard: Rec[] = []
    class Rec implements Recognition {
      continuous = false; interimResults = false; lang = ''
      onresult: Recognition['onresult'] = null; onerror: Recognition['onerror'] = null; onend: Recognition['onend'] = null
      constructor() { heard.push(this) }
      start() {}
      stop() {}
      say(t: string) { this.onresult!({ results: [[{ transcript: t }]] }) }
    }
    const v = new HoldToTalk((t) => { box.value = t }, () => {}, Rec)
    const p = new NewProject(box, browser(), () => v.drop())
    v.press(box.value)
    heard[0]!.say('a cat app')
    v.release()
    expect(p.send()).toBe('a cat app')
    heard[0]!.say('a cat app please')
    expect(box.value).toBe('')
    v.press(box.value) // New project opened again while it draws
    heard[0]!.say('a cat app please') // the first hold, late
    expect(box.value).toBe('')
    heard[1]!.say('a dog')
    p.failed('a cat app', false)
    heard[1]!.say('a dog app')
    expect(box.value).toBe('a cat app')
    box.value = ''
    p.emptied()
    expect(box.value).toBe('a dog')
  })

  test('a sentence whose project is not there outlives its page: reloaded in a draw or after one failed, and again', () => {
    for (const failed of [false, true]) {
      let r = rig()
      sendIt(r, 'A cat app')
      if (failed) { r.p.failed('A cat app', false); r.p.left('A cat app') } // `left` is the end of the same draw
      for (let i = 0; i < 2; i++) {
        r = rig(r.store)
        r.p.back(r.p.kept!)
        expect([r.box.value, r.p.panel, r.p.mine?.seen]).toEqual(['A cat app', 'own', false])
      }
      r.p.drawn('A cat app')
      expect([r.box.value, r.p.kept]).toEqual(['', null])
    }
  })

  test('a draw left for another project keeps nothing, nor does one that another took over from end the newer one', () => {
    const r = rig()
    sendIt(r, 'A cat app')
    r.p.left('A cat app')
    expect(r.p.kept).toBeNull()
    sendIt(r, 'A cat app')
    sendIt(r, 'A dog app')
    r.p.left('A cat app')
    expect(r.p.kept?.text).toBe('A dog app')
  })

  test('back in the box, it is what the person makes of it, or gone with it; closed on it, it is quiet; not another tab\'s', () => {
    const r = rig()
    sendIt(r, 'A cat app')
    const other = rig(r.store)
    other.box.value = 'A bee app'
    other.p.edited()
    other.p.closed()
    r.p.closed() // while it draws
    expect([r.p.kept?.text, r.p.kept?.seen, other.p.mine]).toEqual(['A cat app', false, null])
    r.p.failed('A cat app', false)
    r.box.value = 'A cat app, in blue'
    r.p.edited()
    r.p.closed()
    expect([r.p.kept?.text, r.p.kept?.seen]).toEqual(['A cat app, in blue', true])
    r.box.value = ''
    r.p.edited()
    expect(r.p.kept).toBeNull()
  })

  test('a sentence over 2,000 characters is not sent, and the box takes it whole: no limit of its own cuts a paste', () => {
    expect(readFileSync(new URL('../packages/web/src/index.html', import.meta.url), 'utf8').match(/<textarea id="prompt"[^>]*>/)![0]).not.toContain('maxlength')
    expect(fieldWords('prompt', 'x'.repeat(PROMPT_CHARS))).toBe('')
    expect(fieldWords('prompt', 'x'.repeat(PROMPT_CHARS + 1))).toBe('That is over 2,000 characters: make it shorter.')
  })
})

describe('one sentence at two sizes is two projects', () => {
  const sized = (store = browser()) => {
    const box = { value: '' }, at = { size: 'laptop' }
    return { box, at, store, p: new NewProject(box, store, undefined, undefined, () => at.size, (s) => { at.size = s }) }
  }

  test('the end of the first size\'s draw leaves the sentence sent since at another alone, drawn or stopped', () => {
    for (const end of ['drawn', 'left'] as const) {
      const r = sized()
      sendIt(r, 'A cat app')
      r.at.size = 'small-phone'
      sendIt(r, 'A cat app')
      r.p[end]('A cat app', 'laptop')
      expect([r.box.value, r.p.kept?.text, r.p.kept?.size]).toEqual(['', 'A cat app', 'small-phone'])
      expect([r.p.sent('A cat app', 'laptop'), r.p.sent('A cat app', 'small-phone')]).toEqual([false, true])
      r.p.drawn('A cat app', 'small-phone')
      expect([r.box.value, r.p.kept, r.p.opening(null)]).toEqual(['', null, false])
    }
  })

  test('with its laptop project open, a second Enter while the phone one opens is no news', () => {
    const r = sized()
    r.at.size = 'small-phone'
    sendIt(r, 'A cat app')
    expect([r.p.opening('A cat app', 'laptop'), r.p.opening('A cat app', 'small-phone'), r.p.opening('A cat app')]).toEqual([true, false, false])
  })

  test('the kept sentence is there only at its size; one with no size, or a project with none, is at every size', () => {
    const k = { text: 'A cat app', size: 'small-phone' }
    expect(isThere(k, [{ app: 'a cat app.', device: 'laptop' }])).toBe(false)
    expect(isThere(k, [{ app: 'a cat app.', device: 'laptop' }, { app: 'A cat app [small-phone]', device: 'small-phone' }])).toBe(true)
    expect(isThere(k, [{ app: 'A cat app' }])).toBe(true)
    expect(isThere({ text: 'A cat app' }, [{ app: 'A cat app [laptop]', device: 'laptop' }])).toBe(true)
    expect(isThere(k, [{ app: 'A dog app', device: 'small-phone' }])).toBe(false)
  })

  test('its size stays with it over reloads, and follows Design for once it is back in the box', () => {
    let r = sized()
    r.at.size = 'small-phone'
    sendIt(r, 'A cat app')
    r = sized(r.store) // a new page starts at the window's size
    r.p.back(r.p.kept!)
    r.p.closed()
    expect([r.p.mine?.size, r.p.mine?.seen]).toEqual(['small-phone', true])
    r.at.size = 'monitor'
    r.p.edited()
    expect(r.p.mine?.size).toBe('monitor')
  })

  test('a Start over left for another project brings its size back with the sentence, at once or after what the box holds', () => {
    for (const draft of ['', 'A dog app']) {
      const r = sized()
      r.box.value = draft
      r.p.startOver('A cat app', 'small-phone')
      expect(r.at.size).toBe('laptop')
      r.p.left('A cat app', 'small-phone')
      expect([r.box.value, r.at.size]).toEqual(draft ? [draft, 'laptop'] : ['A cat app', 'small-phone'])
      r.box.value = ''
      r.p.emptied()
      if (draft) expect([r.box.value, r.at.size]).toEqual(['A cat app', 'small-phone'])
    }
  })

  test('a sentence sent before another one comes back at its own size once that is drawn', () => {
    const r = sized()
    r.at.size = 'small-phone'
    sendIt(r, 'A cat app')
    r.at.size = 'monitor'
    sendIt(r, 'A dog app')
    r.p.left('A cat app', 'small-phone')
    expect(r.at.size).toBe('monitor')
    r.p.drawn('A dog app', 'monitor')
    expect([r.box.value, r.at.size]).toEqual(['A cat app', 'small-phone'])
  })

  test('a Start over that failed or was left has its project\'s size, an example\'s too; one drawn changes nothing', () => {
    for (const [text, example] of [['A cat app', false], [PLANTS, true]] as const) for (const end of ['failed', 'left', 'drawn'] as const) {
      const r = sized()
      r.p.startOver(text, 'small-phone', example)
      expect(r.p.sent(text, 'small-phone')).toBe(true)
      if (end === 'failed') r.p.failed(text, example)
      else r.p[end](text, 'small-phone')
      expect([r.at.size, r.box.value, r.p.sent(text)]).toEqual([end === 'drawn' ? 'laptop' : 'small-phone', example || end === 'drawn' ? '' : text, false])
      if (end === 'failed') expect(r.p.panel).toBe(example ? 'examples' : 'own')
    }
  })

  test('an example\'s Start over left leaves a size picked since', () => {
    const r = sized()
    r.p.startOver(PLANTS, 'small-phone', true)
    r.at.size = 'monitor'
    r.p.left(PLANTS, 'small-phone')
    expect(r.at.size).toBe('monitor')
  })

  test('after a reload its size is there before any answer of the server, and typing keeps it', () => {
    const first = sized()
    first.at.size = 'small-phone'
    sendIt(first, 'A cat app')
    // Typed before the sizes are there to choose from: the kept one stays.
    const early = sized(first.store)
    early.p.back(early.p.kept!)
    early.at.size = ''
    early.box.value = 'A cat app, in blue'
    early.p.edited()
    expect([early.p.mine?.text, early.p.mine?.size]).toEqual(['A cat app, in blue', 'small-phone'])
    // And after.
    const r = sized(first.store)
    r.p.back(r.p.kept!)
    expect(r.at.size).toBe('small-phone')
    r.box.value = 'A cat app, in red'
    r.p.edited()
    expect(r.p.mine?.size).toBe('small-phone')
  })

  test('Start over keeps the project\'s name for the Home drawn in its place, once, also after a try that failed', () => {
    const r = sized()
    r.p.startOver('A cat app', 'small-phone', false, 'Purr')
    r.p.failed('A cat app', false)
    expect([r.p.takeName('A dog app', 'small-phone'), r.p.takeName('A cat app', 'laptop')]).toEqual(['', ''])
    expect([r.p.takeName('A cat app', 'small-phone'), r.p.takeName('A cat app', 'small-phone')]).toEqual(['Purr', ''])
    r.p.startOver('A cat app', 'small-phone', false, 'Purr')
    r.p.startOver('A cat app', 'small-phone')
    expect(r.p.takeName('A cat app', 'small-phone')).toBe('')
  })

  test('a size typed as an id has it is no part of the sentence', () => {
    expect(sendIt(rig(), 'A cat app [laptop]')).toBe('A cat app')
  })
})

test('the closed examples say what is in them', () => {
  expect(examplesLine(STARTERS.map((s) => s.label))).toBe('Plant care, Recipe box and 5 more')
})

describe('the list of examples', () => {
  const bottoms = [100, 200, 300]
  test('is cut through a row, never between two', () => {
    expect(cutHeight(150, bottoms)).toBe(150)
    for (const room of [181, 200, 210, 225]) expect(cutHeight(room, bottoms)).toBe(180)
    expect(cutHeight(290, bottoms)).toBe(280)
  })
  test('is whole where all of it fits', () => {
    expect(cutHeight(300, bottoms)).toBe(300)
    expect(cutHeight(900, bottoms)).toBe(900)
    expect(cutHeight(bottoms.at(-1)! - 1, bottoms)).toBe(bottoms.at(-1)! - 1) // rounded edges
  })
  test('shows two lines of a sentence, and fades where there is more, by the rule mocks and Rules use (XWZ094)', () => {
    const read = (f: string) => readFileSync(new URL(`../packages/web/src/${f}`, import.meta.url), 'utf8')
    expect(read('design/panel.css')).toMatch(/\.starter span span \{[^}]*-webkit-line-clamp: 2/)
    expect(read('menu.ts')).toContain("watchEdges($('starters'))")
    for (const edge of ['.above', '.below', '.above.below']) expect(read('design/canvas.css')).toContain(`:is(.box-body, .starters)${edge})`)
  })
})

test('each panel is a heading\'s button that says if it is open and names what it opens; one is open', () => {
  const html = readFileSync(new URL('../packages/web/src/index.html', import.meta.url), 'utf8')
  const heads = [...html.matchAll(/<h3><button type="button" id="(\w+)" class="fold-head" aria-expanded="(\w+)" aria-disabled="(\w+)" aria-controls="(\w+)"/g)].map((m) => m.slice(1))
  expect(heads).toEqual([['examplesHead', 'true', 'true', 'examplesBody'], ['ownHead', 'false', 'false', 'ownBody']])
  for (const [head, , , body] of heads) expect(html).toMatch(new RegExp(`id="${body}" class="fold-body" role="region" aria-labelledby="${head}"`))
})
