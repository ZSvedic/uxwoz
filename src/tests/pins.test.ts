// The pins' helpers: the anchor a comment sends its frame, and the pin numbers of a screen's comments.
import { expect, test } from 'bun:test'
import type { Feedback } from '@uxwoz/core'
import { aboutOf, anchorOf, bubbleAt, copyWay, dayOf, flash, inLayer, liftFor, numbered, numbers, partLabel, PIN, pinAt, pinSpots, sideOf, playerFit, playerThemeFiles, SHARE_REFRESH_MS, tabTitle, trailOf, visit, whileOpen } from '../packages/web/src/pins.ts'

const f = (id: string, at: string, more: Partial<Feedback> = {}): Feedback =>
  ({ id, at, visitor: 'v', name: 'Ana', screen: 's', title: 'Home', kind: 'comment', text: id, ...more })

test('an anchor is the part\'s words, tag and place; a whole-screen comment has none', () => {
  expect(anchorOf(f('a', '1', { about: 'Save', tag: 'button', nth: 2 }))).toEqual({ id: 'a', text: 'Save', tag: 'button', nth: 2 })
  expect(anchorOf(f('b', '1', { about: 'Save' }))).toEqual({ id: 'b', text: 'Save', tag: '', nth: 0 })
  expect(anchorOf(f('c', '1'))).toBeNull()
})

test('a comment\'s number is its place by time among its mock\'s comments, resolved too; thumbs get none; a number the server sent is kept', () => {
  const list = [f('late', '2026-11-03'), f('thumb', '2026-11-01', { kind: 'thumb', up: true }), f('first', '2026-11-01'),
    f('done', '2026-11-02', { resolved: '2026-11-04' }), f('old', '2026-11-02T01', { kind: 'dead', label: 'Pair' })]
  expect(numbered(list).map((x) => [x.f.id, x.n, x.open])).toEqual([['first', 1, true], ['done', 2, false], ['old', 3, true], ['late', 4, true]])
  // The player has only its visitor's own, numbered as the owner sees them.
  expect(numbered([{ ...f('mine', '2026-11-05'), n: 7 } as any]).map((x) => x.n)).toEqual([7])
  expect(numbers([...list, f('x', '2026-11-01', { screen: 'other' })]).get('x')).toBe(1)
})

test('a part\'s words are joined by one space and cut at about 40 characters with …', () => {
  expect(partLabel('  Desk 1\n Desk 2   Desk 3 ')).toBe('Desk 1 Desk 2 Desk 3')
  const long = partLabel('Desk 1 Desk 2 Desk 3 Desk 4 Desk 5 Desk 6 Desk 7 Desk 8')
  expect(long.length).toBeLessThanOrEqual(40)
  expect(long).toBe('Desk 1 Desk 2 Desk 3 Desk 4 Desk 5 Desk…')
  expect(aboutOf({ about: 'x'.repeat(60) })).toBe(`${'x'.repeat(39)}…`)
})

test('the player\'s trail shows once it says more than the name, back pops to it; a link\'s day reads Nov 12', () => {
  expect(trailOf(['home'])).toEqual([])
  expect(trailOf(['home', 'stats'])).toEqual(['home', 'stats'])
  // Home → stats → its own `back` (Home): Home again, with no ← Back and no trail; a link to a mock before pops to it.
  expect(visit(visit(['home'], 'stats', 'home'), 'home', 'home')).toEqual(['home'])
  expect(visit(['home', 'stats', 'day'], 'stats', 'home')).toEqual(['home', 'stats'])
  expect(visit(['home', 'stats'], 'day', 'home')).toEqual(['home', 'stats', 'day'])
  const now = new Date('2026-11-12T15:00:00')
  expect(dayOf('2026-11-12T12:01:00', now)).toBe('Nov 12')
  expect(dayOf('2025-03-04T12:01:00', now)).toBe('Mar 4, 2025')
})

test('the Share page reads its links again every 10 s, only while it is open', () => {
  let open = false, loads = 0
  const tick = whileOpen(() => open, () => { loads++ })
  tick()
  open = true
  tick(); tick()
  expect(loads).toBe(2)
  expect(SHARE_REFRESH_MS).toBe(10_000)
})

test('a pin hides while its part is outside the frame and shows when any of it is inside', () => {
  const spot = (y: number, h = 40) => ({ id: 'a', x: 10, y, w: 100, h })
  expect(inLayer(spot(100), 360, 500)).toBe(true)
  expect(inLayer(spot(480), 360, 500)).toBe(true) // half in view at the bottom
  expect(inLayer(spot(-30), 360, 500)).toBe(true) // half in view at the top
  expect(inLayer(spot(-40), 360, 500)).toBe(false) // scrolled above the frame
  expect(inLayer(spot(500), 360, 500)).toBe(false) // still below it
  expect(inLayer({ id: 'b', x: 400, y: 10, w: 20, h: 20 }, 360, 500)).toBe(false)
})

test('the player\'s frame has the mock\'s size, old sizes too; a mock wider than the window shrinks to fit', () => {
  expect(playerFit('small-phone', 1248)).toEqual({ w: 360, h: 500, k: 1 })
  expect(playerFit('laptop', 1248)).toEqual({ w: 1280, h: 560, k: 1248 / 1280 })
  expect(playerFit('laptop', 358).k).toBeCloseTo(358 / 1280)
  expect(playerFit('phone', 1000)).toEqual({ w: 390, h: 844, k: 1 })
  expect(playerFit('desktop', 512)).toEqual({ w: 1024, h: 768, k: 0.5 })
  expect(playerFit(undefined, 1000)).toEqual({ w: 800, h: 800, k: 1 })
  // No taller than the window has room for, in the window's own pixels; a shorter mock keeps its height.
  expect(playerFit('phone', 1000, 600)).toEqual({ w: 390, h: 600, k: 1 })
  expect(playerFit('desktop', 512, 300)).toEqual({ w: 1024, h: 600, k: 0.5 })
  expect(playerFit('small-phone', 1000, 600).h).toBe(500)
  expect(playerFit('phone', 1000, 50).h).toBe(240)
})

test('XWZ025: a pin sits outside its part, its sharp corner on the corner the frame chose; none is top left', () => {
  // "Dr. Patel" is an h2 as wide as its column: a pin at its top left covers none of its words.
  const heading = { id: 'a', x: 40, y: 120, w: 240, h: 30 }
  const at = pinAt(heading, 600, 800) // a frame made before corners sends no side
  expect(at).toEqual({ left: 40 - PIN + 2, top: 120 - PIN + 2, side: 'tl' })
  expect(pinAt({ ...heading, side: 'tr' }, 600, 800)).toEqual({ left: 40 + 240 - 2, top: 120 - PIN + 2, side: 'tr' })
  expect(pinAt({ ...heading, side: 'bl' }, 600, 800)).toEqual({ left: 40 - PIN + 2, top: 150 - 2, side: 'bl' })
  expect(pinAt({ ...heading, side: 'br' }, 600, 800)).toEqual({ left: 278, top: 148, side: 'br' })
  // Kept inside the layer at its edges.
  expect(pinAt({ id: 'b', x: 0, y: 0, w: 50, h: 20 }, 600, 800)).toEqual({ left: 0, top: 0, side: 'tl' })
  expect(pinAt({ id: 'c', x: 650, y: 850, w: 50, h: 20 }, 600, 800)).toEqual({ left: 600 - PIN, top: 800 - PIN, side: 'tl' })
  expect(sideOf('br')).toBe('br')
  expect(sideOf('left')).toBeUndefined()
  expect(sideOf(undefined)).toBeUndefined()
})

test('XWZ015: pins the frame put on one spot (all four corners taken, or no side) step aside, both clickable', () => {
  const row = { id: 'row', x: 40, y: 100, w: 300, h: 40 }, cell = { id: 'cell', x: 40, y: 100, w: 80, h: 40 }, far = { id: 'far', x: 300, y: 400, w: 50, h: 20 }
  const at = pinSpots([row, cell, far], 600, 800)
  expect(at.get('row')).toEqual({ left: 40 - PIN + 2, top: 100 - PIN + 2, side: 'tl' })
  expect(at.get('cell')).toEqual({ left: 40 + 4, top: 100 - PIN + 2, side: undefined }) // stepped aside: a plain circle
  expect(at.get('far')).toEqual(pinAt(far, 600, 800))
  // The frame's own choice for the cell (its top right) is kept: it covers no pin.
  expect(pinSpots([row, { ...cell, side: 'tr' }], 600, 800).get('cell')).toEqual({ left: 40 + 80 - 2, top: 100 - PIN + 2, side: 'tr' })
  // At the right edge, the next one goes back left, a row lower: never on top of another.
  const edge = pinSpots([{ id: 'a', x: 600, y: 50, w: 10, h: 10 }, { id: 'b', x: 600, y: 50, w: 10, h: 10 }], 600, 800)
  expect(edge.get('b')).toEqual({ left: 0, top: 50 - PIN + 2 + PIN + 2, side: undefined })
  expect(pinSpots([{ ...row, side: 'tr' }, { ...row, id: 'r2', side: 'tr' }], 600, 800).get('r2')!.side).toBeUndefined()
})

test('XWZ096: the mock moves up just enough that the part shows above the sheet, and never past the strip', () => {
  const room = { top: 70, bottom: 260 }
  expect(liftFor({ top: 100, bottom: 140 }, room)).toBe(0)
  expect(liftFor({ top: 400, bottom: 440 }, room)).toBe(180)
  expect(liftFor({ top: 200, bottom: 700 }, room)).toBe(130) // taller than the room: its top shows
  expect(liftFor({ top: 5, bottom: 25 }, room)).toBe(-65) // the keyboard moved the page: down again
})

test('XWZ096: a pin\'s words go under its part, over it at the bottom, inside the mock; a pin in the strip has them at the top right', () => {
  const box = { w: 200, h: 60 }
  expect(bubbleAt({ x: 40, y: 100, w: 300, h: 40 }, box, 360, 500)).toEqual({ left: 52, top: 148 })
  expect(bubbleAt({ x: 300, y: 440, w: 50, h: 40 }, box, 360, 500)).toEqual({ left: 152, top: 372 })
  expect(bubbleAt({ x: 0, y: 0, w: 360, h: 500 }, box, 360, 500)).toEqual({ left: 12, top: 432 })
  expect(bubbleAt(null, box, 360, 500)).toEqual({ left: 152, top: 8 })
})

test('XWZ022: Copied ✓ shows for a moment, and a second click inside it still gives the button its own word back', async () => {
  const b = { textContent: 'Copy' as string | null }
  flash(b, 'Copied ✓', 20)
  expect(b.textContent).toBe('Copied ✓')
  await Bun.sleep(10)
  flash(b, 'Copied ✓', 20)
  await Bun.sleep(15)
  expect(b.textContent).toBe('Copied ✓') // the moment started again
  await Bun.sleep(20)
  expect(b.textContent).toBe('Copy')
})

test('XWZ022: the player\'s tab says the mock and Home, never the sentence the project began with', () => {
  expect(tabTitle('Stats', 'Habits')).toBe('Stats · Habits')
  expect(tabTitle('Today', 'Today')).toBe('Today · UXWoz')
  expect(tabTitle('Today', '')).toBe('Today · UXWoz')
})

test('XWZ022: Copy uses a phone\'s share sheet, else the clipboard, else selects the link', () => {
  const share = async () => {}
  expect(copyWay({ share, clipboard: {} }, true)).toBe('share')
  expect(copyWay({ share, clipboard: {} }, false)).toBe('clipboard')
  expect(copyWay({ clipboard: {} }, true)).toBe('clipboard')
  expect(copyWay({}, false)).toBe('select')
})

test('the player\'s frame takes the owner\'s theme: Clean is Pico alone, Mockup or none adds mockup.css', () => {
  expect(playerThemeFiles('clean')).toEqual(['pico'])
  expect(playerThemeFiles('mockup')).toEqual(['pico', 'mockup'])
  expect(playerThemeFiles(undefined)).toEqual(['pico', 'mockup'])
})
