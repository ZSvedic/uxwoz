// The public's account button, menu and card (spec/behavior.md, The public): what each shows, given `me` and why
// the card opened, and what a refused request leads to. No DOM.
import { describe, expect, test } from 'bun:test'
import { LIVE_HINT, cardOf, forget, liveHint, lineOf, modelLineOf, mocksOf, refusalOf, shows, sideOf, type Me } from '../packages/web/src/account-ui.ts'

const fresh: Me = { role: 'new', left: 0.1, allowance: 0.1, screensLeft: 14 }
const visitor: Me = { role: 'visitor', left: 0.0984, allowance: 0.1, screensLeft: 14, more: 30, may: { share: false, exportZip: false } }
const user: Me = { role: 'user', email: 'ana@example.com', left: 0, allowance: 0.25, screensLeft: 0, may: { share: true, exportZip: true } }

describe('the account\'s line in the menu', () => {
  test('only in the public app, and never for the owner', () => {
    expect(shows({ role: 'owner' }, true)).toBe(false)
    expect(shows(visitor, false)).toBe(false)
    expect(shows(null, true)).toBe(false)
    expect(shows(fresh, true)).toBe(true)
  })

  test('a visitor: the free mocks and Register on one line; at none, no free mocks left', () => {
    expect(lineOf(visitor)).toEqual([{ kind: 'register', text: '👤 14 free mocks · Register' }])
    expect(lineOf({ ...visitor, screensLeft: 1 })[0]!.text).toBe('👤 1 free mock · Register')
    expect(lineOf({ ...visitor, screensLeft: 0 })[0]!.text).toBe('👤 No free mocks left · Register')
  })

  test('a registered user: the email, the screens left, Ask for more at none, Sign out and Delete my account…', () => {
    expect(lineOf(user).map((r) => r.text)).toEqual(['👤 ana@example.com', 'No free mocks left', 'Ask for more', 'Sign out', 'Delete my account…'])
    expect(lineOf({ ...user, screensLeft: 5 }).map((r) => r.text)).toEqual(['👤 ana@example.com', '5 free mocks left', 'Sign out', 'Delete my account…'])
    expect(lineOf({ ...user, request: { at: 1 } }).some((r) => r.kind === 'ask')).toBe(false)
    expect(lineOf({ ...user, request: { at: 1, answer: 'refused' } }).some((r) => r.kind === 'ask')).toBe(true)
  })
})

describe('the Model select\'s lines', () => {
  const terra = { id: 'gpt-6.1-terra-screens', label: 'GPT-6.1 Terra', mockUsd: 0.008 }
  const sol = { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol', mockUsd: 0.0115, note: 'best' }
  const haiku = { id: 'claude-haiku-5.5', label: 'Claude Haiku 5.5', mockUsd: 0.0054, note: 'fastest' }

  test('the public: the name, the note and the mocks the balance still pays for, rounded down', () => {
    expect(modelLineOf(terra, 0.2)).toBe('GPT-6.1 Terra · 25 mocks left')
    expect(modelLineOf(sol, 0.2)).toBe('GPT-6.2 Sol · best, 17 mocks left')
    expect(modelLineOf(haiku, 0.2)).toBe('Claude Haiku 5.5 · fastest, 37 mocks left')
    expect(modelLineOf(sol, 0.0115)).toBe('GPT-6.2 Sol · best, 1 mock left')
    expect(modelLineOf(sol, 0.0114)).toBe('GPT-6.2 Sol · best, 0 mocks left')
    expect(modelLineOf(terra, 0)).toBe('GPT-6.1 Terra · 0 mocks left')
  })

  test('the owner and the private app: the plain name; no balance known yet, the plain name too', () => {
    expect(modelLineOf({ id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' }, 0.2)).toBe('Gemini 4 Hydrogen')
    expect(modelLineOf(sol, undefined)).toBe('GPT-6.2 Sol')
  })

  test('the menu\'s line counts with the chosen model, so the two agree', () => {
    expect(mocksOf(0.2, 0.008)).toBe(25)
    expect(lineOf({ ...visitor, left: 0.2 }, sol.mockUsd)[0]!.text).toBe('👤 17 free mocks · Register')
    expect(lineOf({ ...user, left: 0.2 }, haiku.mockUsd)[1]!.text).toBe('37 free mocks left')
  })
})

describe('the account card', () => {
  test('a visitor: why it opened, the email, Send the code, the line on the code with Privacy', () => {
    const c = cardOf(visitor, 'allowance', 'email', '')
    expect(c.lead).toBe('You have used your free mocks. Register to get about 30 more.')
    expect(cardOf(visitor, 'register', 'email', '').lead).toBe('Register to get about 30 more free mocks.')
    expect(cardOf(fresh, 'allowance', 'email', '').lead).toBe('You have used your free mocks. Register to get about 21 more.')
    expect(cardOf(visitor, 'guests', 'email', '').lead).toBe('Today\'s free mocks for guests are used up. Register to carry on.')
    expect([c.field?.kind, c.send, c.note, c.privacy, c.again]).toEqual(['email', 'Send the code', 'No password: we email you a six-digit code.', true, false])
    expect(cardOf(visitor, 'share', 'email', '').lead).toBe('Register to share a project.')
    expect(cardOf(visitor, 'export', 'email', '').lead).toBe('Register to export it.')
    expect(cardOf(visitor, 'address', 'email', '').lead).toBe('This network has used today\'s free mocks. Register to carry on.')
    expect(cardOf(fresh, 'register', 'email', '').field?.kind).toBe('email')
  })

  test('then the code, Verify and Send a new one', () => {
    const c = cardOf(visitor, 'allowance', 'code', 'ana@example.com')
    expect(c.lead).toBe('We sent a code to ana@example.com.')
    expect([c.field?.kind, c.send, c.again, c.privacy]).toEqual(['code', 'Verify', true, false])
  })

  test('verified into a new account: thanks with the screens the card promised, nothing to fill in, no word of waiting', () => {
    const c = cardOf({ ...user, screensLeft: 52 }, 'allowance', 'thanks', 'ana@example.com', 37)
    expect(c.lead).toBe('Thanks. You have about 37 more free mocks.')
    expect([c.field, c.send]).toEqual([null, null])
  })

  test('Delete my account: the words, the email once more, Delete and Cancel', () => {
    const c = cardOf(user, 'ask', 'delete', '')
    expect(c.lead).toBe('Delete your account? Its projects and its links go at once, for good. Type your email once more.')
    expect([c.field?.kind, c.send, c.cancel, c.again]).toEqual(['confirm', 'Delete', true, false])
  })

  test('a registered user with none left asks for more, once', () => {
    const c = cardOf(user, 'allowance', 'email', '')
    expect([c.lead, c.field?.label, c.send]).toEqual(['You have used your free mocks.', 'What are you building?', 'Ask for more'])
    expect(cardOf(user, 'ask', 'asked', '').lead).toBe('Asked. The answer comes by email.')
    expect(cardOf({ ...user, request: { at: 1 } }, 'ask', 'email', '').lead).toBe('Asked. The answer comes by email.')
    expect(cardOf({ ...user, request: { at: 1, answer: 'refused' } }, 'ask', 'email', '').send).toBe('Ask for more')
  })
})

describe('a refused request', () => {
  test('402 for free screens opens the card; paused and blocked are the red pill with the server\'s words', () => {
    expect(refusalOf(402, { error: 'Your free mocks are used up.', reason: 'allowance' })).toEqual({ card: 'allowance' })
    expect(refusalOf(402, { error: 'x', reason: 'address' })).toEqual({ card: 'address' })
    expect(refusalOf(402, { error: 'Live designs are paused for now. The starters still work.', reason: 'paused' })).toEqual({ pill: 'Live designs are paused for now. The starters still work.' })
    expect(refusalOf(402, { error: 'This account is closed.', reason: 'blocked' })).toEqual({ pill: 'This account is closed.' })
    expect(refusalOf(403, { error: 'Register first.', reason: 'register' })).toEqual({ card: 'register' })
  })

  test('402 for the guests\' day opens the card too', () => {
    expect(refusalOf(402, { error: 'Today\'s free mocks for guests are used up. Register to carry on.', reason: 'guests' })).toEqual({ card: 'guests' })
  })

  test('a side of an A OR B the meter refused: Register for a visitor, Ask for more for a user', () => {
    expect(sideOf('Your free mocks are used up.', visitor)).toEqual({ text: 'Register', why: 'allowance' })
    expect(sideOf('Today\'s free mocks for guests are used up. Register to carry on.', fresh)).toEqual({ text: 'Register', why: 'guests' })
    expect(sideOf('This network has used today\'s free mocks. Register to carry on.', visitor)).toEqual({ text: 'Register', why: 'address' })
    expect(sideOf('Your free mocks are used up.', user)).toEqual({ text: 'Ask for more', why: 'ask' })
    expect(sideOf('Your free mocks are used up.', user)).toEqual({ text: 'Ask for more', why: 'ask' })
    expect(sideOf('the model timed out', visitor)).toBeNull()
    expect(sideOf('Your free mocks are used up.', { role: 'owner' })).toBeNull()
  })

  test('anything else is not the account\'s', () => {
    expect(refusalOf(401, { error: 'x', reason: 'new' })).toBeNull()
    expect(refusalOf(403, { error: 'That model is not open to the public.' })).toBeNull()
    expect(refusalOf(409, { error: 'One at a time: wait for this one.' })).toBeNull()
    expect(refusalOf(500, null)).toBeNull()
  })
})

describe('after Delete my account', () => {
  test('every uxwoz: key is gone from a storage but arrived (counted once per browser); the others stay', () => {
    const m = new Map([['uxwoz:app', 'x'], ['uxwoz:hints', '{}'], ['other', '1'], ['uxwoz:arrived', '1'], ['uxwoz:current:a', 'k']])
    const s = { get length() { return m.size }, key: (i: number) => [...m.keys()][i] ?? null, removeItem: (k: string) => void m.delete(k) }
    forget(s)
    expect([...m.keys()]).toEqual(['other', 'uxwoz:arrived'])
  })
})

describe('the live hint', () => {
  test('a live design brings it, in plain words; the next click or key ends it for good', () => {
    expect(LIVE_HINT).toBe('This design was drawn fresh for you, so it used one of your free mocks.')
    expect(liveHint(null, 'live')).toBe('due')
    expect(liveHint('due', 'live')).toBe('due') // still due after a reload: the next live design shows it
    expect(liveHint('due', 'act')).toBe('done')
    expect(liveHint('done', 'live')).toBe('done') // only the first time
    expect(liveHint(null, 'act')).toBeNull()
  })

  test('a browser first seen with mockups in Recent never shows it', () => {
    expect(liveHint(null, 'veteran')).toBe('done')
    expect(liveHint('done', 'live')).toBe('done')
    expect(liveHint('due', 'veteran')).toBe('due')
  })
})
