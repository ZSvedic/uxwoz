import { describe, expect, test } from 'bun:test'
import { copyFileSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ScreenCache, plannedScreens } from '@uxwoz/core'
import { DEMO_APP, DEMO_FILE, DEMO_TOKENS, DEMO_VISITOR } from '../scripts/make-demo-cache.ts'

describe('the demo cache', () => {
  const copy = join(mkdtempSync(join(tmpdir(), 'uxwoz-demo-')), 'cache.json')
  copyFileSync(DEMO_FILE, copy)
  const cache = new ScreenCache(copy)

  test('loads, and a load and save writes it back unchanged', () => {
    expect(cache.warning).toBeNull()
    cache.save()
    expect(readFileSync(copy, 'utf8')).toBe(readFileSync(DEMO_FILE, 'utf8'))
  })

  test('has the screens, two designs of History, a planned screen and versions to undo', () => {
    const { entries, boxes } = cache.map(DEMO_APP)
    const screens = entries
    expect(screens.filter((e) => e.versions.length).map((e) => e.name)).toEqual(['home', 'habit-detail', 'add-habit', 'stats', 'reminders', 'history'])
    expect(screens.some((e) => e.proposals)).toBe(false)
    expect(screens.find((e) => e.name === 'history')!).toMatchObject({ draws: 2, versions: [{ idea: 'Weeks as a table' }, { idea: 'Weeks as cards with a bar each' }] })
    expect(plannedScreens(entries).map((e) => e.name)).toEqual(['settings'])
    expect(cache.find(DEMO_APP, '@habit-detail')!.versions).toHaveLength(2)
    expect(boxes.rules.map((r) => [r.id, r.by])).toEqual([['one-tap-check', 'filing'], ['streak-reset', 'user']])
    expect(cache.past(DEMO_APP).rules).toHaveLength(2)
  })

  test('has the three share links, a pinned comment, a resolved one and a trip', () => {
    for (const [role, token] of Object.entries(DEMO_TOKENS)) {
      expect(cache.share(token)?.share.role).toBe(role as 'view')
      // The app finds an edit link's token in its path only when it is hex.
      expect(token).toMatch(/^[a-f0-9]{32}$/)
    }
    const s = cache.sharedOf(DEMO_APP)
    expect(s.feedback.find((f) => f.visitor === DEMO_VISITOR && f.about && !f.resolved)).toBeDefined()
    expect(s.feedback.some((f) => f.resolved)).toBe(true)
    expect(s.trips).toHaveLength(1)
  })

  test('stays small', () => {
    expect(readFileSync(DEMO_FILE).length).toBeLessThan(40_000)
  })
})
