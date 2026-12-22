// Keys: a sentence's normal form never changes (stored projects and recordings are found by it).
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { STARTERS, loadRecordings, normalizePrompt, screenRef } from '@uxwoz/core'

/** The normal form stored keys were made with, written as patterns. */
const stored = (s: string) => s.normalize('NFKC').toLowerCase().replace(/»/g, '>').replace(/\s+/g, ' ').trim().replace(/[\s.!?;:,]+$/, '')
const same = (s: string) => { if (normalizePrompt(s) !== stored(s)) expect([s, normalizePrompt(s)]).toEqual([s, stored(s)]) }

describe('keys', () => {
  test('normalizePrompt gives the stored form for random strings', () => {
    const parts = [...' .!?;:,\t\n\r\v\f»>@-_aZ09İßςéﬁ…！？；：，．。', '\u00a0', '\u2003', '\u2028', '\u3000', '\ufeff', '\u200b', '\u0085', '\u0301', '\u0323', '\ud800', '😀', '한', 'word', ' the ', '...', '?! ']
    let seed = 7
    const next = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    for (let i = 0; i < 50_000; i++) same(Array.from({ length: next(24) }, () => parts[next(parts.length)]!).join(''))
    // Every single character of the basic plane, at the end and alone.
    for (let c = 0; c < 65_536; c++) { const ch = String.fromCharCode(c); same(ch); same(`a${ch}`); same(`a.${ch} !`) }
  })

  test('and for every starter, recording and text of the demo project', () => {
    let n = 0
    const walk = (v: unknown): void => {
      if (typeof v === 'string') { same(v); n++ }
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { same(k); walk(x) }
    }
    walk(STARTERS)
    walk(JSON.parse(readFileSync(join(import.meta.dir, 'fixtures/demo-cache.json'), 'utf8')))
    for (const r of loadRecordings().values()) { walk(r.prompt); for (const s of Object.values(r.screens)) walk(s.action) }
    expect(n).toBeGreaterThan(100)
  })

  test('long text', () => {
    expect(normalizePrompt('…'.repeat(20_000) + 'a')).toHaveLength(60_001)
    expect(normalizePrompt('a' + ' .'.repeat(32_000))).toBe('a')
    expect(screenRef('@a' + ' '.repeat(64_000) + 'b')).toBeNull()
  }, 1000)
})
