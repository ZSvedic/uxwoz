import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { ScreenCache, screenKey, type Version } from '@uxwoz/core'
import { SCREEN_CSS } from '@uxwoz/core/frame'
import { CHROME, Chrome, FRAME_SRC, HANGS, TRIES, Timeout, WIDE_PX, brokenWhy, checker, drawWhole, dropNewest, hostServer, saysUnknown, measureTwice, showMock, sleep, themeCss, type Measured } from '../scripts/mock-check.ts'

test('a mock is broken by a script error at load, or by a page wider than its device by more than WIDE_PX', () => {
  expect(brokenWhy({ scriptErrors: [], overflowX: 0 })).toBeNull()
  expect(brokenWhy({ scriptErrors: [], overflowX: WIDE_PX })).toBeNull()
  expect(brokenWhy({ scriptErrors: [], overflowX: WIDE_PX + 1 })).toBe(`${WIDE_PX + 1} px wider than its device`)
  expect(brokenWhy({ scriptErrors: [], overflowX: 256 })).toBe('256 px wider than its device')
  expect(brokenWhy({ scriptErrors: ['TypeError: name.addEventListener is not a function\n    at about:srcdoc:9:7'], overflowX: 256 }))
    .toBe('script error: TypeError: name.addEventListener is not a function')
  expect(brokenWhy({ scriptErrors: [], overflowX: 0, textOver: '"· 2" on checkbox' })).toBe('text over a control: "· 2" on checkbox')
})

test('a mock that says the person\'s result is not known is found; a slot or a seat may be unavailable (XWZ091)', () => {
  for (const said of ["Your stars and word count aren't available on this screen.", 'Your score isn’t currently available', "Your score isn&#39;t shown here", '<p>STREAK</p><p>🔥 Unavailable</p>', 'TODAY\'S STARS ☆ ☆ ☆ Not available', 'Total: not yet known'])
    expect(saysUnknown(`<h1>Result</h1><p>${said}</p>`), said).toStartWith('says it does not know the result: "')
  for (const fine of ['3 stars, 5 words', 'Tue 9:00 Unavailable', 'Seat B4 is not available', '4 stars · Hotel Mira · Unavailable', 'Your score: 240. Tuesday is unavailable.', 'Your balance: 20 coins. Hint pack not available', "Not played yet, so it's your turn", '<script>say("Your score is not available")</script>'])
    expect(saysUnknown(`<h1>Result</h1><p>${fine}</p>`), fine).toBeNull()
})

test('a broken design is dropped and drawn again, a whole one kept; three broken fail the example with the mock\'s name', async () => {
  const designs = ['wide', 'ok'], dropped: string[] = [], logs: string[] = []
  const d = await drawWhole('plants (small-phone) @schedule', async () => designs.shift()!,
    async (x) => (x === 'wide' ? '154 px wider than its device' : null), (x) => dropped.push(x), (m) => logs.push(m))
  expect(d).toBe('ok')
  expect(dropped).toEqual(['wide'])
  expect(logs).toEqual(['  plants (small-phone) @schedule: broken (154 px wider than its device), try 1 of 3'])
  let draws = 0
  const droppedN: number[] = []
  const run = drawWhole('podcast (small-phone) @new-episode', async () => ++draws,
    async () => 'script error: TypeError: x', (n) => droppedN.push(n), () => {})
  await expect(run).rejects.toThrow('podcast (small-phone) @new-episode broken 3 times: script error: TypeError: x')
  expect(TRIES).toBe(3)
  expect(draws).toBe(3)
  expect(droppedN).toEqual([1, 2, 3])
})

test('a dropped design leaves no trace: Another goes, a first design takes its screen with it', () => {
  const ver = (html: string, createdAt: string): Version => ({ html, model: 'claude-haiku-5.5', servedModel: null, createdAt, costUsd: 0, costEstimated: false, firstChunkMs: 1, totalMs: 1, finishReason: 'stop' })
  const cache = new ScreenCache()
  const home = cache.addScreen('Plant app', null, ver('<h1>A</h1>', '2026-12-09T00:00:00Z'))!.key
  cache.addVersion(home, ver('<h1>B</h1>', '2026-12-09T00:00:01Z'))
  dropNewest(cache, home)
  expect(cache.get(home)!.versions.map((v) => v.html)).toEqual(['<h1>A</h1>'])
  expect(cache.get(home)!.draws).toBe(1)
  expect(cache.get(home)!.redo).toBeUndefined()
  // The next Another follows the first design, not the dropped one.
  cache.addVersion(home, ver('<h1>C</h1>', '2026-12-09T00:00:02Z'))
  expect(cache.get(home)!.versions.map((v) => v.html)).toEqual(['<h1>A</h1>', '<h1>C</h1>'])
  const plan = cache.addScreen('Plant app', '@schedule: the week', ver('<h1>S</h1>', '2026-12-09T00:00:03Z'), { key: home, label: 'Schedule' })!.key
  expect(plan).toBe(screenKey('Plant app', '@schedule: the week'))
  dropNewest(cache, plan)
  expect(cache.get(plan)).toBeUndefined()
  expect(cache.get(home)).toBeDefined()
})

test('a mock whose retry times out too hangs at load, and so is broken', async () => {
  const whole: Measured = { scriptErrors: [], overflowX: 0, pageHeight: 800, cutOffText: 0, hasText: true, font: true }
  let restarts = 0
  const restart = async () => { restarts++ }
  const timesOut = async (): Promise<Measured> => { throw new Timeout('Runtime.evaluate: no answer in 20 s') }
  expect(await measureTwice(timesOut, restart)).toBe(HANGS)
  expect(restarts).toBe(1)
  expect(brokenWhy(HANGS)).toBe('hangs at load')
  // A first try that times out and a retry that answers: the retry's measure.
  let n = 0
  expect(await measureTwice(async () => { if (n++ === 0) throw new Timeout('x'); return whole }, restart)).toBe(whole)
  // Another error on the retry is not a hang: it escapes.
  await expect(measureTwice(async () => { throw new Error('Chrome is gone') }, restart)).rejects.toThrow('Chrome is gone')
})

test('SCREEN_CSS keeps a small text after a checkbox or a radio in its line (XWZ045)', () => {
  expect(SCREEN_CSS).toContain(':where([type=checkbox], [type=radio]) + small { display: inline; width: auto; margin: 0; }')
})

// Layout needs a browser: these run where Chrome is (a Mac), and are skipped elsewhere.
describe.skipIf(!existsSync(CHROME))('text over a control, in headless Chrome', () => {
  let c: Awaited<ReturnType<typeof checker>>
  beforeAll(async () => { c = await checker() }, 30_000)
  afterAll(() => c?.close())
  const list = (small: string) => `<title>Shopping</title><h1>Shopping</h1><fieldset><label><input type="checkbox"> Lemons ${small}</label></fieldset>`
  // Where Pico puts a <small> after an input: on its own line, pulled up.
  const PULLED = '<small style="display:block;width:100%;margin-top:-.75rem">· 2</small>'

  test('a mock fills its frame; a limit the model gives its own part stays (XWZ066)', async () => {
    const host = hostServer(), chrome = await Chrome.start()
    try {
      const tab = await chrome.tab(host.url)
      for (const device of ['laptop', 'monitor'] as const) {
        const { inFrame } = await showMock(tab, '<main id="own" style="max-width:1000px;margin:auto"><h1>Clinic</h1></main>', device, themeCss())
        expect(await inFrame('innerWidth - document.querySelector("body > main").offsetWidth')).toBe(0)
        expect(await inFrame('document.querySelector("#own").offsetWidth')).toBe(1000)
      }
    } finally { chrome.kill(); host.stop() }
  }, 30_000)

  test('a bar\'s name is level with its links, links and headings have room, a field stands under its label (XWZ067)', async () => {
    const host = hostServer(), chrome = await Chrome.start()
    try {
      const tab = await chrome.tab(host.url)
      const { inFrame } = await showMock(tab, `<nav><strong id="name">Clinic</strong><ul><li><a href="#" id="link">Today</a></li></ul></nav>
        <main><nav id="tabs"><a href="#">Today</a><a href="#">Week</a></nav><a href="#" id="back">← Back</a><h1 id="title">Gym clothes</h1>
        <p id="p">Words</p><a href="#">More</a><h2 id="far">Next</h2>
        <label id="label">Email <input id="field"></label><label>Guests <input id="own" style="width:5rem"></label>
        <button id="b1">Add</button><label id="l1">Search <input></label><div style="display:flex"><button id="b2">Log</button></div><article id="card">Card</article>
        <div><button type="button" id="b3">Typed</button></div><article id="card3">Card</article><label id="ask"><input type="checkbox"> Remind me <input id="min" style="width:5rem"> minutes before</label>
        <div style="display:flex"><a href="#">Edit</a><h3 id="row">Row</h3></div>
        <nav id="column" style="flex-direction:column"><a href="#" id="first">One</a><a href="#">Two, longer</a></nav></main>`, 'laptop', themeCss())
      const box = (id: string): Promise<{ left: number; top: number; bottom: number }> => inFrame(`document.getElementById('${id}').getBoundingClientRect().toJSON()`)
      const middle = async (id: string) => { const b = await box(id); return (b.top + b.bottom) / 2 }
      expect(Math.abs(await middle('name') - await middle('link'))).toBeLessThan(3)
      expect((await box('back')).top - (await box('tabs')).bottom).toBeGreaterThan(8)
      expect((await box('title')).top - (await box('back')).bottom).toBeGreaterThan(8)
      expect((await box('field')).top - (await box('label')).top).toBeGreaterThan(20)
      // What stays: Pico's own, larger space; a width the model gave; its own rows and columns.
      const top = (id: string) => inFrame(`getComputedStyle(document.getElementById('${id}')).marginTop`)
      expect(parseFloat(await top('far'))).toBeGreaterThan(20)
      expect([await top('row'), await inFrame('document.getElementById("own").offsetWidth')]).toEqual(['0px', 80])
      // A short field stands under its words too, as the others of its form; a label and a card keep off the button above (XWZ082).
      expect((await box('own')).top - (await inFrame('document.getElementById("own").parentElement.getBoundingClientRect().top'))).toBeGreaterThan(20)
      expect([(await box('l1')).top - (await box('b1')).bottom, (await box('card')).top - (await box('b2')).bottom].every((n) => n > 8)).toBe(true)
      // A button with a type has that room already; a field in a checkbox's line stays in its line.
      expect((await box('card3')).top - (await box('b3')).bottom).toBeLessThan(16)
      expect((await box('min')).top - (await box('ask')).top).toBeLessThan(10)
      expect((await box('first')).left).toBe((await box('column')).left)
    } finally { chrome.kill(); host.stop() }
  }, 30_000)

  test('room is given once, and not inside a row, nor to what the model places itself (XWZ067)', async () => {
    const host = hostServer(), chrome = await Chrome.start()
    try {
      const tab = await chrome.tab(host.url)
      const { inFrame } = await showMock(tab, `<main><a href="#" id="back">← Back</a><p id="crumb">Step 1</p>
        <ul><li><a href="#" id="linked">Anna</a><p id="linkedLine">See you</p></li><li><strong id="plain">Ben</strong><p id="plainLine">OK</p></li></ul>
        <form><button type="submit" id="book">Book</button><p id="cancel">Cancel</p></form><form><button id="save">Save</button><p id="undo">Cancel</p></form>
        <article style="position:relative"><button>Bell</button><div id="badge" style="position:absolute;top:0">3</div></article>
        <label id="label">Name <input id="field" style="max-width:20rem"></label></main>`, 'laptop', themeCss())
      const gap = (a: string, b: string) => inFrame(`Math.round(document.getElementById('${b}').getBoundingClientRect().top - document.getElementById('${a}').getBoundingClientRect().bottom)`)
      expect(await gap('back', 'crumb')).toBeGreaterThan(8)
      expect(await gap('linked', 'linkedLine')).toBe(await gap('plain', 'plainLine'))
      expect([await gap('book', 'cancel'), await gap('save', 'undo')]).toEqual([12, 12])
      expect(await inFrame('getComputedStyle(document.getElementById("badge")).marginTop')).toBe('0px')
      expect(await inFrame('document.getElementById("field").getBoundingClientRect().top - document.getElementById("label").getBoundingClientRect().top')).toBeGreaterThan(20)
    } finally { chrome.kill(); host.stop() }
  }, 30_000)

  test('what a checkbox\'s label puts at its right edge gets there, and a list with no bullets has none (XWZ059)', async () => {
    const host = hostServer(), chrome = await Chrome.start()
    try {
      const tab = await chrome.tab(host.url)
      const { inFrame } = await showMock(tab, `<title>Shopping</title><main>
        <label id="flex" style="display:flex;justify-content:space-between"><span><input type="checkbox"> Lemons</span><small>2</small></label>
        <label id="float">Maya <input type="radio" style="float:right"></label>
        <ul style="list-style:none;padding:0"><li id="bare">Acme</li></ul><ul><li id="plain">Acme</li></ul></main>`, 'small-phone', themeCss())
      const gap = (id: string, last: string) => inFrame(`document.querySelector('main').getBoundingClientRect().right - document.querySelector('#${id} ${last}').getBoundingClientRect().right`)
      expect(await gap('flex', 'small')).toBeLessThan(30)
      expect(await gap('float', 'input')).toBeLessThan(30)
      const bullet = (id: string) => inFrame(`getComputedStyle(document.getElementById('${id}')).listStyleType`)
      expect([await bullet('bare'), await bullet('plain')]).toEqual(['none', 'square'])
    } finally { chrome.kill(); host.stop() }
  }, 30_000)

  test('a small text after a checkbox or a radio stays beside its words (XWZ045)', async () => {
    expect(await c.check(list('<small>· 2</small>'), 'large-phone')).toBeNull()
    expect(await c.check(list('<small>· 2</small>').replace('checkbox', 'radio'), 'large-phone')).toBeNull()
  }, 30_000)

  test('text pulled over a checkbox is broken; in a closed <details>, or hidden, it is not', async () => {
    expect(await c.check(list(PULLED), 'large-phone')).toBe('text over a control: "· 2" on checkbox')
    expect(await c.check(`<title>S</title><details open><summary>More</summary>${list(PULLED)}</details>`, 'large-phone')).toStartWith('text over a control')
    expect(await c.check(`<title>S</title><details><summary>More</summary>${list(PULLED)}</details><button>Save</button>`, 'large-phone')).toBeNull()
    expect(await c.check(`<title>S</title><div hidden>${list(PULLED)}</div><button>Save</button>`, 'large-phone')).toBeNull()
  }, 30_000)

  const LONG = 'A very long name of a recipe that never fits in the width of one row on a phone, however large'
  const ROWS = Array.from({ length: 20 }, (_, i) => `<p>Row ${i}</p>`).join('')
  const BUTTONS = Array.from({ length: 20 }, (_, i) => `<button>Pick ${i}</button>`).join('')
  for (const [what, html] of [
    ['a row cut with an ellipsis beside a button', `<div style="display:flex"><span style="flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${LONG}</span><button>Save</button></div>`],
    ['a scrolling box of text with a button under it', `<div style="height:100px;overflow:auto">${ROWS}</div><button>Save</button>`],
    ['a scrolling box of buttons with text under it', `<div style="height:100px;overflow:auto">${BUTTONS}</div><p>Words under the box</p><p>${LONG}</p>`],
    ['a panel folded to no height', `<div style="max-height:0;overflow:hidden">${ROWS}</div><button>Save</button>`],
    ['transparent text', list(PULLED.replace('style="', 'style="color:transparent;'))],
  ] as const) test(`${what} is no text over a control`, async () => {
    expect(await c.check(`<title>S</title>${html}`, 'large-phone')).toBeNull()
  }, 30_000)

  test('the same shapes with nothing cut are; so is text over a link or a role=button', async () => {
    const under = (style: string, control: string) => `<title>S</title><div style="height:100px${style}">${ROWS}</div>${control}`
    expect(await c.check(under('', '<button>Save</button>'), 'large-phone')).toStartWith('text over a control')
    expect(await c.check(under(';overflow:auto', '<button>Save</button>'), 'large-phone')).toBeNull()
    expect(await c.check(under('', '<a href="#" data-action="@x: x">Open it now</a>'), 'large-phone')).toEndWith(' on link')
    expect(await c.check(under('', '<div role="button">Open it now</div>'), 'large-phone')).toEndWith(' on div')
  }, 30_000)

  test('a bar pinned over the page and a button\'s own words are no text over a control', async () => {
    const rows = Array.from({ length: 30 }, (_, i) => `<p>Row ${i}</p>`).join('')
    expect(await c.check(`<title>S</title>${rows}<nav style="position:fixed;bottom:0;left:0;right:0"><button>Home</button></nav>`, 'small-phone')).toBeNull()
  }, 30_000)
})

test.skipIf(!existsSync(CHROME))('a mock\'s page runs its script and shows the theme\'s font and a data: image, and reaches no other address', async () => {
  const hits: string[] = []
  const other = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch(req) {
    hits.push(new URL(req.url).pathname)
    return new Response('x', { headers: { 'Access-Control-Allow-Origin': '*' } })
  } })
  const host = hostServer(), chrome = await Chrome.start(), at = `http://127.0.0.1:${other.port}`
  try {
    const { m, inFrame } = await showMock(await chrome.tab(host.url), `<title>S</title><h1>S</h1>
      <img id="dot" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
      <img src="${at}/img"><link rel="stylesheet" href="${at}/css"><script src="${at}/js"></script><div style="background:url(${at}/bg)">a</div>
      <script>document.querySelector('h1').textContent = 'ran'
      fetch('${at}/fetch').catch(() => {}); navigator.sendBeacon('${at}/beacon')</script>`, 'laptop', themeCss())
    await sleep(500)
    expect(await inFrame(`document.querySelector('h1').textContent + document.querySelector('#dot').naturalWidth`)).toBe('ran1')
    expect(m.font).toBe(true)
    expect(hits).toEqual([])
  } finally { chrome.kill(); host.stop(); other.stop(true) }
}, 30_000)

test('the app\'s and the player\'s pages keep their frames on this site, as the page checked below does', () => {
  for (const page of ['index', 'player']) expect(readFileSync(new URL(`../packages/web/src/${page}.html`, import.meta.url), 'utf8')).toContain(FRAME_SRC)
})

test.skipIf(!existsSync(CHROME))('a mock\'s frame does not leave for another address: by script, link, refresh or form', async () => {
  const hits: string[] = []
  const other = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch(req) { hits.push(new URL(req.url).pathname); return new Response('x') } })
  const host = hostServer(), chrome = await Chrome.start(), at = `http://127.0.0.1:${other.port}`
  try {
    const tab = await chrome.tab(host.url)
    for (const [html, js] of [
      ['', `location.href = '${at}/script'`],
      // Outside the page, so the frame's own click listener does not see it.
      ['', `Object.assign(document.createElement('a'), { href: '${at}/link', target: '_self' }).click()`],
      ['', `document.head.insertAdjacentHTML('beforeend', '<meta http-equiv="refresh" content="0;url=${at}/refresh">')`],
      [`<form action="${at}/form"><input name="a"></form>`, `document.querySelector('form').submit()`],
    ]) {
      await showMock(tab, `<title>S</title><h1>S</h1>${html}<script>setTimeout(() => { ${js} }, 300)</script>`, 'laptop', '')
      await sleep(700)
    }
    expect(hits).toEqual([])
  } finally { chrome.kill(); host.stop(); other.stop(true) }
}, 30_000)
