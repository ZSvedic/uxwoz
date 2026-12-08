import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { failure, listJobs, pageCut, sizes, todo } from '../scripts/bench/shoot.ts'

test('every mock of every setting is shot, then the frozen Homes as setting frozen, slot home; a written .json is skipped', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bench-shoot-'))
  try {
    const put = (p: string) => { mkdirSync(join(dir, p, '..'), { recursive: true }); writeFileSync(join(dir, p), '{}') }
    put('mocks/haiku/plants.laptop.home.json'); put('mocks/haiku/plants.laptop.f1.json'); put('mocks/sonnet/notes.small-phone.f2.json')
    put('mocks/haiku/readme.txt'); put('frozen/plants.small-phone.json')
    const jobs = listJobs(dir)
    expect(jobs.map((j) => [j.setting, j.out.slice(dir.length + 1)])).toEqual([
      ['haiku', 'shots/haiku/plants.laptop.f1'], ['haiku', 'shots/haiku/plants.laptop.home'],
      ['sonnet', 'shots/sonnet/notes.small-phone.f2'], ['frozen', 'shots/frozen/plants.small-phone.home'],
    ])
    expect(jobs[3]!.src).toBe(join(dir, 'frozen/plants.small-phone.json'))
    put('shots/haiku/plants.laptop.f1.json')
    expect(todo(jobs).map((j) => j.out)).not.toContain(join(dir, 'shots/haiku/plants.laptop.f1'))
    expect(todo(jobs)).toHaveLength(3)
    expect(listJobs(join(dir, 'none'))).toEqual([])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('a phone is shot at 2x and cut at 3 views, a laptop at 1x and 2 views; a short page is one view tall', () => {
  expect(sizes('small-phone')).toEqual({ width: 360, height: 500, scale: 2, views: 3 })
  expect(sizes('laptop')).toEqual({ width: 1280, height: 560, scale: 1, views: 2 })
  expect(pageCut(726, 'small-phone')).toEqual({ height: 726, cut: false })
  expect(pageCut(1500, 'small-phone')).toEqual({ height: 1500, cut: false })
  expect(pageCut(1501, 'small-phone')).toEqual({ height: 1500, cut: true })
  expect(pageCut(3000, 'laptop')).toEqual({ height: 1120, cut: true })
  expect(pageCut(300, 'laptop')).toEqual({ height: 560, cut: false })
})

test('a mock fails on a refused reply, then a script error, then no text', () => {
  expect(failure({ ok: false, error: 'cut off' }, ['x'], false)).toBe('refused: cut off')
  expect(failure({ ok: false }, [], true)).toBe('refused: no reason given')
  expect(failure({ ok: true }, ['TypeError: x is null\n    at about:srcdoc:3:1'], true)).toBe('script error: TypeError: x is null')
  expect(failure({ ok: true }, [], false)).toBe('shows no text')
  expect(failure({ ok: true }, [], true)).toBeNull()
})
