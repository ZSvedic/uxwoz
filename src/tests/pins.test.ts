// The pins' helpers: the anchor a comment sends its frame, and the pin numbers of a screen's comments.
import { expect, test } from 'bun:test'
import type { Feedback } from '@uxwoz/core'
import { aboutOf, anchorOf, copyWay, dayOf, flash, inLayer, liftFor, numbered, partLabel, PIN, pinSpots, placeOf, playerFit, playerThemeFiles, SHARE_REFRESH_MS, tabTitle, trailOf, visit, whileOpen, withCorner } from '../packages/web/src/pins.ts'

const f = (id: string, at: string, more: Partial<Feedback> = {}): Feedback =>
  ({ id, at, visitor: 'v', name: 'Ana', screen: 's', title: 'Home', kind: 'comment', text: id, ...more })

test('an anchor is the part\'s words, tag and place; a whole-screen comment has none', () => {
  expect(anchorOf(f('a', '1', { about: 'Save', tag: 'button', nth: 2 }))).toEqual({ id: 'a', text: 'Save', tag: 'button', nth: 2 })
  expect(anchorOf(f('b', '1', { about: 'Save' }))).toEqual({ id: 'b', text: 'Save', tag: '', nth: 0 })
  expect(anchorOf(f('c', '1'))).toBeNull()
})

test('a comment\'s number is its place by time in the list given, resolved too, with no gap; thumbs get none', () => {
  const list = [f('late', '2026-11-03'), f('thumb', '2026-11-01', { kind: 'thumb', up: true }), f('first', '2026-11-01'),
    f('done', '2026-11-02', { resolved: '2026-11-04' }), f('old', '2026-11-02T01', { kind: 'dead', label: 'Pair' })]
  expect(numbered(list).map((x) => [x.f.id, x.n, x.open])).toEqual([['first', 1, true], ['done', 2, false], ['old', 3, true], ['late', 4, true]])
  // The player gives only its visitor's own, on every mock: 1, 2, 3 across the project.
  expect(numbered([f('b', '2026-11-05', { screen: 'other' }), f('a', '2026-11-04')]).map((x) => [x.f.id, x.n])).toEqual([['a', 1], ['b', 2]])
  // A deleted one is not listed; its number stays missing, also when it was the last one before the next.
  const gone = f('b', '2026-11-05', { kind: 'gone' })
  expect(numbered([f('a', '2026-11-04'), gone]).map((x) => x.n)).toEqual([1])
  expect(numbered([f('a', '2026-11-04'), gone, f('c', '2026-11-06')]).map((x) => [x.f.id, x.n])).toEqual([['a', 1], ['c', 3]])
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

test('XWZ096: a pin straddles its part\'s top edge, its right side at the part\'s, never past it towards a neighbour', () => {
  const play = { id: 'play', x: 16, y: 140, w: 82, h: 43 }, cut = { id: 'cut', x: 107, y: 140, w: 102, h: 43 }
  const low = { id: 'low', x: 20, y: 300, w: 60, h: 18 }
  const at = pinSpots([play, cut, low], 1280, 560)
  for (const p of [play, cut, low]) expect(at.get(p.id)).toEqual({ left: p.x + p.w - PIN, top: p.y - PIN / 2 })
  // A tall part, as a list's row: most of the pin is in it, so it is not taken for the row above's.
  expect(pinSpots([{ id: 'r', x: 20, y: 100, w: 300, h: 64 }], 600, 800).get('r')).toEqual({ left: 320 - PIN, top: 100 - PIN / 4 })
  // Never outside the mock: at its top, at its right, and a part scrolled half out of it.
  expect(pinSpots([{ id: 'a', x: 20, y: 4, w: 60, h: 18 }], 600, 800).get('a')).toEqual({ left: 58, top: 0 })
  expect(pinSpots([{ id: 'b', x: 550, y: -30, w: 100, h: 60 }], 600, 800).get('b')).toEqual({ left: 600 - PIN, top: 0 })
})

test('XWZ096: a line of words with room after them has its pin there, level with them, a second beside it; else on the edge', () => {
  const row = { id: 'a', x: 60, y: 460, w: 250, h: 27, room: 60 }
  const at = pinSpots([row, { ...row, id: 'b' }, { ...row, id: 'c' }, { ...row, id: 'd', y: 560, room: 20 }], 390, 700)
  expect(['a', 'b', 'c', 'd'].map((id) => at.get(id))).toEqual([
    { left: 314, top: 462.5 }, { left: 338, top: 462.5 }, { left: 288, top: 449 }, { left: 288, top: 549 }])
})

test('XWZ015: pins on one spot step left along the edge, each clickable', () => {
  const row = { id: 'row', x: 40, y: 100, w: 300, h: 40 }, cell = { id: 'cell', x: 260, y: 100, w: 80, h: 40 }
  const at = pinSpots([row, cell, { ...cell, id: 'again' }, { ...cell, id: 'more' }, { ...cell, id: 'full' }], 600, 800)
  expect(['row', 'cell', 'again', 'more'].map((id) => at.get(id))).toEqual([
    { left: 318, top: 89 }, { left: 294, top: 89 }, { left: 270, top: 89 }, { left: 318, top: 113 }]) // no room left on the edge: a row down
  expect(new Set([...at.values()].map((p) => `${p.left},${p.top}`)).size).toBe(5)
})

test('XWZ096: a comment on the whole screen, or on a part that is gone, has its pin in the mock\'s corner; one scrolled away has none', () => {
  const save = { id: 'save', x: 40, y: 100, w: 80, h: 40 }
  const spots = withCorner([save], ['whole', 'save', 'gone', 'away'], new Set(['save', 'away']), 390, 700)
  expect(spots.map((s) => s.id)).toEqual(['whole', 'gone', 'save'])
  const at = pinSpots(spots, 390, 700)
  expect([at.get('whole'), at.get('gone')]).toEqual([{ left: 390 - PIN, top: 0 }, { left: 390 - 2 * PIN - 2, top: 0 }])
})

test('XWZ096: the reviewer\'s list names the mock and the part', () => {
  expect(placeOf(f('a', '1', { about: 'Overdue' }), 'Dashboard')).toBe('Dashboard, about Overdue')
  expect(placeOf(f('b', '1'), 'Dashboard')).toBe('Dashboard, whole screen')
})

test('XWZ096: the mock moves up just enough that the part shows above the sheet, and never past the strip', () => {
  const room = { top: 70, bottom: 260 }
  expect(liftFor({ top: 100, bottom: 140 }, room)).toBe(0)
  expect(liftFor({ top: 400, bottom: 440 }, room)).toBe(180)
  expect(liftFor({ top: 200, bottom: 700 }, room)).toBe(130) // taller than the room: its top shows
  expect(liftFor({ top: 5, bottom: 25 }, room)).toBe(-65) // the keyboard moved the page: down again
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
