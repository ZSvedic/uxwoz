// PENDING, delete with its line in bunfig.toml once the examples are recorded again (XWZ085, XWZ086): the recordings of
// 2026-12-22 are for the starters' old words, so the app plays none of them. Until the first new file lands, the tests
// that need any recording (replay, share, journey, reader) play the old ones as if made for today's words. With one new
// file this does nothing, so a half-done recording fails.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { RECORDINGS_DIR, STARTERS, normalizePrompt, setRecordings, type Recording } from '@uxwoz/core'

const all = readdirSync(RECORDINGS_DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(RECORDINGS_DIR, f), 'utf8')) as Recording)
export const RECORDINGS_PENDING = all.every((r) => r.recordedAt < '2026-12-23')
if (RECORDINGS_PENDING) setRecordings(new Map(all.map((r) => {
  const prompt = STARTERS.find((s) => s.id === r.starter)!.prompt
  return [`${normalizePrompt(prompt)}\n${r.device}`, { ...r, prompt }]
})))
