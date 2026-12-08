// One judge's vote on one pair (process/plans/2026-12-08-design-benchmark.md, The judge's instructions): the
// instructions word for word, the pictures as PNG data URLs (A first, A page, B first, B page, then H for a
// follow-up), one OpenRouter chat completion with its cost, the seven lines parsed. A reply that does not parse is
// asked once more, then stored as an error. Retries only on HTTP 429 or 5xx (or no answer at all), after 5, 20, 60 s.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { STARTERS } from '../../packages/core/src/starters.ts'
import { readMock, shotPng, voteId, type Pair, type Verdict, type Vote } from './pairs.ts'
import type { Ledger } from './spend.ts'

export interface Judge {
  id: string
  model: string
  family: string
  reasoning: Record<string, unknown>
  providerOrder?: string[]
  /** Thinking cannot be switched off on any of the three: max_tokens leaves room for it. Doubled once on a cut reply. */
  maxTokens: number
  /** The worst a call at `maxTokens` can cost: five pictures and the text in, max_tokens out, at a generous price. */
  reserveUsd: number
}

export const JUDGES: Record<string, Judge> = {
  sonnet: { id: 'sonnet', model: 'anthropic/claude-sonnet-5.5', family: 'claude', reasoning: { effort: 'minimal' }, providerOrder: ['anthropic'], maxTokens: 1000, reserveUsd: 0.06 },
  // Its thinking ate 1,000 tokens twice in the pilot's 34 votes.
  hydrogen: { id: 'hydrogen', model: 'google/gemini-4-hydrogen', family: 'gemini', reasoning: { effort: 'minimal' }, maxTokens: 3000, reserveUsd: 0.1 },
  sol: { id: 'sol', model: 'openai/gpt-6.2-sol', family: 'gpt', reasoning: { effort: 'low' }, providerOrder: ['openai'], maxTokens: 1000, reserveUsd: 0.06 },
}

const DEVICE_WORDS: Record<string, string> = {
  'small-phone': 'a phone screen, 360 × 500 px',
  laptop: 'a laptop browser window, 1280 × 560 px',
}

const SEVEN = `Reply with exactly these seven lines, nothing else:
1: A|B|same
2: A|B|same
3: A|B|same
4: A|B|same
5: A|B|same
verdict: A|B|same
why: one sentence naming the deciding difference`

/** The judge's instructions for a brief, `{…}` filled in. */
export function instructions(o: { product: string; device: string; follow?: { name: string; line: string; label: string } | null }): string {
  const device = DEVICE_WORDS[o.device]
  if (!device) throw new Error(`no words for the device ${o.device}`)
  const mock = o.follow
    ? `This mock: ${o.follow.name}, "${o.follow.line}", opened from "${o.follow.label}" on Home, which is shown as picture H; judge point 1 against this line, not the whole product.
For point 5, also judge whether the parts it shares with Home (bars, names, labels) match H. A follow-up with no visible way back to Home has failed part of its job: count it under point 1. Under point 5, a blue control earns credit only where a person would expect to go elsewhere; a button that finishes this mock's own task, such as Save or Book, may be black.`
    : 'This mock: Home, the first screen a person sees.'
  return `You are a senior product designer comparing two low-fidelity wireframes, A and B, drawn for the same brief.

Product: ${o.product}
Device: ${device}. For each side you get two pictures: the first view, then the scrolling page with a line where the first view ends. The line marks only where the first view ends; content just below it is one short scroll away.
${mock}

Both sides use one fixed sketch theme: handwriting font, black ink on cream paper, wobbly borders, all colours turned grey. Blue controls open another mock; black controls act within this one. The theme is identical by design: do not judge font, colour, neatness or polish. Judge only the design decisions.

Compare on five points; earlier points weigh more.
1. Job: the parts this mock needs are there, and its main task is reachable in the first view.
2. Hierarchy: the most important thing reads first, one main action stands out, related things sit together.
3. Device and components: layout and controls suit this device, and each input uses a fitting control.
4. Content: believable data and labels a real product would use, as dense as the task needs.
5. Ways on: the controls a person expects to lead elsewhere are blue; nothing important is a dead end.

More is not better. A longer page, more sections, more components or more text earn nothing unless they serve the job; a short page that does the job clearly beats a long one that buries it. Which side comes first means nothing.

Answer "same" only if you can name no difference a designer would act on. The verdict weighs the points in order; it need not follow their count.

${SEVEN}`
}

// The word counts only when the line ends there or punctuation follows: "a clear win for B" is no A.
const VERDICT = /^(a|b|same)\s*(?:$|[.,;:!?()[\]—–-])/i
const asVerdict = (s: string): Verdict | null => {
  const m = VERDICT.exec(s.trim().replace(/^[*_`"']+/, ''))
  return m ? (m[1]!.toLowerCase() === 'same' ? 'same' : (m[1]!.toUpperCase() as Verdict)) : null
}

/** The seven lines read, markdown and code fences forgiven; null when one is missing or unreadable. */
export function parseReply(text: string): { marks: Verdict[]; verdict: Verdict; why: string } | null {
  const marks: (Verdict | null)[] = [null, null, null, null, null]
  let verdict: Verdict | null = null, why = ''
  for (const raw of text.split('\n')) {
    const line = raw.replace(/[*_`]/g, '').trim()
    // "1: A", and "1. Job: A" with the point's name.
    const mark = /^([1-5])\s*[:.)]\s*(?:[a-z][a-z &/-]*:\s*)?(.*)$/i.exec(line)
    if (mark) { marks[Number(mark[1]) - 1] ??= asVerdict(mark[2]!); continue }
    const v = /^verdict\s*:\s*(.*)$/i.exec(line)
    if (v) { verdict ??= asVerdict(v[1]!); continue }
    const w = /^why\s*:\s*(.*)$/i.exec(line)
    if (w && !why) why = w[1]!.trim()
  }
  if (!verdict || !why || marks.some((m) => !m)) return null
  return { marks: marks as Verdict[], verdict, why }
}

const dataUrl = (file: string) => `data:image/png;base64,${readFileSync(file).toString('base64')}`

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }

/** The user message for a pair: the instructions, then the pictures, each named. Throws when a picture is missing. */
export function message(dir: string, p: Pair): Part[] {
  const [project, device, slot] = p.brief.split('.') as [string, string, string]
  const starter = STARTERS.find((s) => s.id === project)
  if (!starter) throw new Error(`no example ${project}`)
  const mock = readMock(dir, p.a, p.brief) ?? readMock(dir, p.b, p.brief)
  const follow = slot === 'home' ? null : mock?.brief
  if (slot !== 'home' && !follow) throw new Error(`${p.brief}: no follow-up brief in the mock`)
  const parts: Part[] = [{ type: 'text', text: instructions({ product: starter.prompt, device, follow }) }]
  const picture = (label: string, file: string) => {
    if (!existsSync(file)) throw new Error(`no picture ${file}`)
    parts.push({ type: 'text', text: label }, { type: 'image_url', image_url: { url: dataUrl(file) } })
  }
  picture('A, first view:', shotPng(dir, p.a, p.brief, 'first'))
  picture('A, the page:', shotPng(dir, p.a, p.brief, 'page'))
  picture('B, first view:', shotPng(dir, p.b, p.brief, 'first'))
  picture('B, the page:', shotPng(dir, p.b, p.brief, 'page'))
  if (follow) {
    const home = `${project}.${device}.home`
    const h = [join(dir, 'shots', 'frozen', `${home}.first.png`), shotPng(dir, '_orig', home, 'first')].find(existsSync)
    picture('H, Home\'s first view:', h ?? join(dir, 'shots', 'frozen', `${home}.first.png`))
  }
  return parts
}

export class Throttled extends Error {}

export interface CallIo {
  fetch?: typeof fetch
  apiKey?: string
  sleep?: (ms: number) => Promise<void>
  ledger?: Ledger
  run?: string
  log?: (m: string) => void
}

export const RETRY_MS = [5_000, 20_000, 60_000]

/** One chat completion, retried on 429, 5xx or no answer; the ledger reserves before each send. */
async function complete(judge: Judge, messages: unknown[], io: CallIo, maxTokens = judge.maxTokens): Promise<{ text: string; usd: number | null; finish: string | null }> {
  const f = io.fetch ?? fetch
  const sleep = io.sleep ?? ((ms: number) => Bun.sleep(ms))
  const apiKey = io.apiKey ?? process.env.OPENROUTER_API_KEY
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set')
  const body = JSON.stringify({
    model: judge.model, messages, max_tokens: maxTokens, reasoning: judge.reasoning, usage: { include: true },
    ...(judge.providerOrder ? { provider: { order: judge.providerOrder, allow_fallbacks: false } } : {}),
  })
  // The worst case grows with the tokens allowed.
  const worst = judge.reserveUsd * Math.max(1, maxTokens / judge.maxTokens)
  for (let attempt = 0; ; attempt++) {
    const id = await io.ledger?.reserve('vote', judge.id, worst)
    let res: Response
    try {
      res = await f('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST', body,
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'http://localhost/uxwoz', 'X-Title': 'uxwoz bench' },
      })
    } catch (err) {
      // Nothing came back: the call may have run, so its reservation stays.
      if (id) io.ledger!.settle(id, 'vote', judge.id, worst, null)
      if (attempt >= RETRY_MS.length) throw new Throttled(`${judge.id}: no answer (${(err as Error).message})`)
      await sleep(RETRY_MS[attempt]!)
      continue
    }
    if (res.status === 429 || res.status >= 500) {
      if (id) io.ledger!.settle(id, 'vote', judge.id, worst, 0)
      if (attempt >= RETRY_MS.length) throw new Throttled(`${judge.id}: HTTP ${res.status} after ${RETRY_MS.length} retries`)
      io.log?.(`${judge.id}: HTTP ${res.status}, again in ${RETRY_MS[attempt]! / 1000} s`)
      await sleep(RETRY_MS[attempt]!)
      continue
    }
    const raw = await res.text()
    if (!res.ok) {
      if (id) io.ledger!.settle(id, 'vote', judge.id, worst, 0)
      throw new Error(`${judge.id}: HTTP ${res.status}: ${raw.slice(0, 300)}`)
    }
    let json: { choices?: { message?: { content?: string | null }; finish_reason?: string | null }[]; usage?: { cost?: number } }
    try { json = JSON.parse(raw) } catch { json = {} }
    const usd = typeof json.usage?.cost === 'number' ? json.usage.cost : null
    if (id) io.ledger!.settle(id, 'vote', judge.id, worst, usd)
    return { text: json.choices?.[0]?.message?.content ?? '', usd, finish: json.choices?.[0]?.finish_reason ?? null }
  }
}

const NUDGE = 'Reply with exactly the seven lines asked for, nothing else.'

/**
 * One vote. A reply cut by the token limit (finish_reason `length`) is asked once more with double the tokens; a
 * reply that does not parse is asked once more to keep to the seven lines. Returns the vote line, with `error` if it
 * never parsed.
 */
export async function judgePair(dir: string, judge: Judge, p: Pair, io: CallIo = {}): Promise<Vote> {
  const t0 = Date.now()
  const content = message(dir, p)
  const messages: unknown[] = [{ role: 'user', content }]
  let usd: number | null = 0
  const add = (x: number | null) => { usd = usd == null || x == null ? null : usd + x }
  let tokens = judge.maxTokens
  let reply = await complete(judge, messages, io, tokens)
  add(reply.usd)
  if (reply.finish === 'length') {
    tokens *= 2
    io.log?.(`${judge.id} ${voteId(p, judge.id)}: cut at the token limit, again with ${tokens}`)
    reply = await complete(judge, messages, io, tokens)
    add(reply.usd)
  }
  let parsed = parseReply(reply.text), text = reply.text
  if (!parsed && reply.finish !== 'length') {
    messages.push({ role: 'assistant', content: reply.text || '(empty)' }, { role: 'user', content: NUDGE })
    const again = await complete(judge, messages, io, tokens)
    add(again.usd)
    parsed = parseReply(again.text)
    text = again.text
  }
  const base = { id: voteId(p, judge.id), judge: judge.id, brief: p.brief, a: p.a, b: p.b, swap: p.swap, ...(p.planted ? { planted: p.planted } : {}) }
  const end = { usd, ms: Date.now() - t0, at: new Date().toISOString() }
  if (!parsed) return { ...base, marks: [], verdict: null, why: '', ...end, error: `no seven lines: ${text.slice(0, 300)}` }
  return { ...base, ...parsed, ...end }
}
