// The public's account button, menu and card (spec/behavior.md, The public): what each shows, given `me` and why
// the card opened, and what a refused request leads to. No DOM.
import { describe, expect, test } from 'bun:test'
import { LIVE_HINT, MODELS_HEAD, atEnd, cardOf, codeOf, fieldWords, sendWords, forget, hintOf, hintWords, liveHint, movesOnly, lineOf, modelLineOf, mocksOf, offersEdit, refusalOf, shows, sideOf, ownBefore, thanksOf, usd, type Me } from '../packages/web/src/account-ui.ts'

const fresh: Me = { role: 'new', left: 0.5, allowance: 0.5, more: 0.5 }
const visitor: Me = { role: 'visitor', left: 0.4984, allowance: 0.5, more: 0.5, may: { share: false, exportZip: false } }
const user: Me = { role: 'user', email: 'ana@example.com', left: 0, allowance: 1, may: { share: true, exportZip: true } }

describe('the account\'s line in the menu', () => {
  test('the account line shows in the public app only, never for the owner', () => {
    expect(shows({ role: 'owner' }, true)).toBe(false)
    expect(shows(visitor, false)).toBe(false)
    expect(shows(null, true)).toBe(false)
    expect(shows(fresh, true)).toBe(true)
  })

  test('a visitor: the free credit in dollars, rounded down to the cent, and Register on one line', () => {
    expect(lineOf(visitor)).toEqual([{ kind: 'register', text: '👤 $0.49 free · Register or sign in' }])
    expect(lineOf(fresh)[0]!.text).toBe('👤 $0.50 free · Register or sign in')
    expect(lineOf({ ...visitor, left: 0 })[0]!.text).toBe('👤 $0.00 free · Register or sign in')
  })

  test('a registered user\'s line: the email, the credit, Ask for more when it pays for no mock with the chosen model and none is open, Sign out, Delete my account…', () => {
    expect(lineOf(user).map((r) => r.text)).toEqual(['👤 ana@example.com', '$0.00 free credit', 'Ask for more', 'Sign out', 'Delete my account…'])
    expect(lineOf({ ...user, left: 1 }).map((r) => r.text)).toEqual(['👤 ana@example.com', '$1.00 free credit', 'Sign out', 'Delete my account…'])
    expect(lineOf({ ...user, request: { at: 1 } }).some((r) => r.kind === 'ask')).toBe(false)
    expect(lineOf({ ...user, request: { at: 1, answer: 'refused' } }).some((r) => r.kind === 'ask')).toBe(true)
    // Ask for more comes when the credit no longer pays for a mock with the chosen model.
    expect(lineOf({ ...user, left: 0.01 }, 0.0115).some((r) => r.kind === 'ask')).toBe(true)
    expect(lineOf({ ...user, left: 0.01 }, 0.008).some((r) => r.kind === 'ask')).toBe(false)
  })

  test('first in the menu: who and how much, and Ask for more; Sign out and Delete my account… are at its end (XWZ107)', () => {
    expect(lineOf(user).filter((r) => !atEnd(r)).map((r) => r.kind)).toEqual(['email', 'text', 'ask'])
    expect(lineOf(user).filter(atEnd).map((r) => r.kind)).toEqual(['signout', 'delete'])
    expect(lineOf(visitor).some(atEnd)).toBe(false)
  })

  test('dollars show two decimals, rounded down to the cent, never below $0.00', () => {
    expect([usd(0.5), usd(1), usd(0.4999), usd(0.0049), usd(0), usd(-1), usd(0.32)]).toEqual(['$0.50', '$1.00', '$0.49', '$0.00', '$0.00', '$0.00', '$0.32'])
  })
})

describe('the Model select\'s lines', () => {
  const terra = { id: 'gpt-6.1-terra-screens', label: 'GPT-6.1 Terra', mockUsd: 0.008 }
  const sol = { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol', mockUsd: 0.0115, note: 'best' }
  const haiku = { id: 'claude-haiku-5.5', label: 'Claude Haiku 5.5', mockUsd: 0.0054, note: 'fastest' }

  test('a public model\'s line: the name, the note and the mocks $1 pays for, rounded down, whatever the balance; the owner\'s: the name', () => {
    expect(modelLineOf(terra)).toBe('GPT-6.1 Terra · 125 mocks per $1')
    expect(modelLineOf(sol)).toBe('GPT-6.2 Sol · best · 86 mocks per $1')
    expect(modelLineOf(haiku)).toBe('Claude Haiku 5.5 · fastest · 185 mocks per $1')
    expect(MODELS_HEAD).not.toMatch(/left|free mocks/)
    expect([mocksOf(0.2, 0.008), mocksOf(1, 0.0115), mocksOf(0.0114, 0.0115)]).toEqual([25, 86, 0])
    // The owner and the private app: the plain name.
    expect(modelLineOf({ id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' })).toBe('Gemini 4 Hydrogen')
  })
})

describe('the account card', () => {
  test('a visitor: why it opened in dollars, the email, Send the code, the line on the code with Privacy', () => {
    const c = cardOf(visitor, 'allowance', 'email', '')
    expect(c.lead).toBe('You have used your free credit. Register for $0.50 more.')
    expect(cardOf(visitor, 'register', 'email', '').lead).toBe('Register, it is free')
    expect(cardOf({ ...fresh, more: undefined }, 'allowance', 'email', '').lead).toBe('You have used your free credit. Register for $0.50 more.')
    expect(cardOf(visitor, 'guests', 'email', '').lead).toBe('Today\'s free credit for guests is used up. Register to carry on.')
    expect([c.field?.kind, c.send, c.note, c.privacy, c.again]).toEqual(['email', 'Send the code', 'No password: we email you a six-digit code. Have an account? The same email signs you in.', true, false])
    expect(cardOf(visitor, 'share', 'email', '').lead).toBe('Register to share a project.')
    expect(cardOf(visitor, 'export', 'email', '').lead).toBe('Register to export it.')
    expect(cardOf(visitor, 'address', 'email', '').lead).toBe('This network has used today\'s free credit. Register to carry on.')
    expect(cardOf(fresh, 'register', 'email', '').field?.kind).toBe('email')
  })

  test('what an account gives, under the first line, but what that line has said already (XWZ107)', () => {
    const gets = (why: Parameters<typeof cardOf>[1], me = visitor) => cardOf(me, why, 'email', '').gets.map((g) => `${g.icon} ${g.text}`)
    const share = '🔗 Share your mocks with a link and get comments', zip = '⇩ Export them for your coding agent', credit = '👤 $0.50 more free credit'
    for (const why of ['register', 'ask', 'address', 'guests'] as const) expect([why, gets(why)]).toEqual([why, [share, zip, credit]])
    expect(gets('allowance')).toEqual([share, zip]) // its first line has the amount
    expect(gets('share')).toEqual(['⇩ Export your mocks for your coding agent', credit])
    expect(gets('export')).toEqual([share, credit])
    // The amount is the server's; none when a new account adds nothing.
    expect(gets('register', { ...visitor, more: 1.5 })[2]).toBe('👤 $1.50 more free credit')
    expect(gets('register', { ...visitor, more: 0 })).toEqual([share, zip])
    // Only a visitor's, at the email.
    expect(cardOf(visitor, 'register', 'code', 'ana@example.com').gets).toEqual([])
    expect(cardOf(user, 'ask', 'email', '').gets).toEqual([])
    expect(cardOf(user, 'ask', 'delete', '').gets).toEqual([])
  })

  test('signed in meanwhile in another tab: says so, with no form that asks for credit (XWZ107)', () => {
    for (const why of ['register', 'share', 'export', 'address', 'guests'] as const) for (const step of ['email', 'code'] as const) {
      const c = cardOf({ ...user, left: 0.99 }, why, step, 'ana@example.com')
      expect([why, c.lead, c.field, c.send, c.gets]).toEqual([why, 'You are signed in.', null, null, []])
    }
  })

  test('a new account that adds no credit: no amount is offered (XWZ107)', () => {
    const c = cardOf({ ...visitor, more: 0 }, 'allowance', 'email', '')
    expect([c.lead, c.gets]).toEqual(['You have used your free credit. Register to share or export.', []])
  })

  test('then the code, Verify and Send a new one', () => {
    const c = cardOf(visitor, 'allowance', 'code', 'ana@example.com')
    expect(c.lead).toBe('We sent a code to ana@example.com.')
    expect([c.field?.kind, c.send, c.again, c.privacy]).toEqual(['code', 'Verify', true, false])
  })

  test('verified into a new account: thanks with the balance it has now, nothing to fill in, no word of waiting', () => {
    const c = cardOf({ ...user, left: 0.9912 }, 'allowance', 'thanks', 'ana@example.com')
    expect(c.lead).toBe('Thanks. You now have $0.99.')
    expect(thanksOf(1)).toBe('Thanks. You now have $1.00.')
    expect([c.field, c.send]).toEqual([null, null])
  })

  test('Delete my account: the words, the email once more, Delete and Cancel', () => {
    const c = cardOf(user, 'ask', 'delete', '')
    expect(c.lead).toBe('Delete your account? Its projects and its links go at once, for good. Type your email once more.')
    expect([c.field?.kind, c.send, c.cancel, c.again]).toEqual(['confirm', 'Delete', true, false])
  })

  test('a registered user with none left asks for more, once', () => {
    const c = cardOf(user, 'allowance', 'email', '')
    expect([c.lead, c.field?.label, c.send]).toEqual(['You have used your free credit.', 'What are you building?', 'Ask for more'])
    expect(cardOf({ ...user, request: { at: 1 } }, 'ask', 'email', '').lead).toBe('Asked. The answer comes by email.')
    expect(cardOf({ ...user, request: { at: 1, answer: 'refused' } }, 'ask', 'email', '').send).toBe('Ask for more')
    // Answered while the card is open (XWZ077): the credit there is now, or the form again.
    expect(cardOf({ ...user, left: 0.5, request: { at: 1, answer: 'approved' } }, 'ask', 'asked', '')).toMatchObject({ lead: 'You now have $0.50.', field: null, send: null })
    expect(cardOf({ ...user, request: { at: 1, answer: 'refused' } }, 'ask', 'asked', '').send).toBe('Ask for more')
    // A later card, that credit used too.
    expect(cardOf({ ...user, request: { at: 1, answer: 'approved' } }, 'allowance', 'email', '').send).toBe('Ask for more')
  })
})

describe('a refused request', () => {
  test('402 allowance, address or guests, and 403 register, open the card; paused and blocked are the red pill in the server\'s words', () => {
    expect(refusalOf(402, { error: 'Your free credit is used up.', reason: 'allowance' })).toEqual({ card: 'allowance' })
    expect(refusalOf(402, { error: 'x', reason: 'address' })).toEqual({ card: 'address' })
    expect(refusalOf(402, { error: 'Live designs are paused for now. The examples still work.', reason: 'paused' })).toEqual({ pill: 'Live designs are paused for now. The examples still work.' })
    expect(refusalOf(402, { error: 'This account is closed.', reason: 'blocked' })).toEqual({ pill: 'This account is closed.' })
    expect(refusalOf(403, { error: 'Register first.', reason: 'register' })).toEqual({ card: 'register' })
    expect(refusalOf(402, { error: 'Today\'s free credit for guests is used up. Register to carry on.', reason: 'guests' })).toEqual({ card: 'guests' })
  })

  test('a side the meter refused offers Register to a visitor, Ask for more to a user, nothing to the owner', () => {
    expect(sideOf('Your free credit is used up.', visitor)).toEqual({ text: 'Register', why: 'allowance' })
    expect(sideOf('Today\'s free credit for guests is used up. Register to carry on.', fresh)).toEqual({ text: 'Register', why: 'guests' })
    expect(sideOf('This network has used today\'s free credit. Register to carry on.', visitor)).toEqual({ text: 'Register', why: 'address' })
    expect(sideOf('Your free credit is used up.', user)).toEqual({ text: 'Ask for more', why: 'ask' })
    expect(sideOf('the model timed out', visitor)).toBeNull()
    expect(sideOf('Your free credit is used up.', { role: 'owner' })).toBeNull()
  })

  test('any other refusal opens no account card', () => {
    expect(refusalOf(401, { error: 'x', reason: 'new' })).toBeNull()
    expect(refusalOf(403, { error: 'That model is not open to the public.' })).toBeNull()
    expect(refusalOf(409, { error: 'One at a time: wait for this one.' })).toBeNull()
    expect(refusalOf(500, null)).toBeNull()
  })
})

test('Share offers Edit to the owner and on a private app, to nobody else (XWZ073)', () => {
  expect([user, visitor, fresh, null].map((m) => offersEdit(m, true))).toEqual([false, false, false, false])
  expect(offersEdit({ role: 'owner' }, true)).toBe(true)
  expect(offersEdit(null, false)).toBe(true)
})

describe('a field left empty or not right says so (XWZ020)', () => {
  test('New project\'s box, the email, the code, the note', () => {
    expect(fieldWords('prompt', '  ')).toBe('Type what your product does first, or pick an example.')
    expect(fieldWords('prompt', 'a cat app')).toBe('')
    expect(fieldWords('email', '')).toBe('Type your email first.')
    expect(fieldWords('email', 'ana@example')).toBe('That email does not look right.')
    expect(fieldWords('email', 'ana example.com')).toBe('That email does not look right.')
    expect(fieldWords('email', ' ana@example.com ')).toBe('')
    expect(fieldWords('confirm', 'nope')).toBe('That email does not look right.')
    expect(fieldWords('code', '')).toBe('Type the six-digit code from the email.')
    expect(fieldWords('code', '12a')).toBe('The code is six digits.')
    expect(fieldWords('code', '123456')).toBe('')
    expect(fieldWords('note', ' ')).toBe('Say in a line what you are building.')
  })

  test('a code pasted or typed with spaces or dashes keeps its six digits, and never more than six (XWZ073)', () => {
    for (const typed of ['001361', ' 001361', '001 361 ', '001-361', '001\u2013361\n', '0013617']) expect(codeOf(typed).code).toBe('001361')
  })
  test('a full code takes no more keys, and one mended in the middle keeps the caret there (XWZ073)', () => {
    expect(codeOf('1283456', 3)).toEqual({ code: '123456', caret: 2 })
    expect(codeOf('12-3456', 3)).toEqual({ code: '123456', caret: 2 })
    expect(codeOf('123456', 4)).toEqual({ code: '123456', caret: 4 })
    expect(codeOf('1 2 3 456', 5)).toEqual({ code: '123456', caret: 3 })
  })

  test('each send checks what it sends, whatever field shows: Send a new one on the code step checks the email, not the code', () => {
    const typed = { email: 'ana@example.com', code: '', note: '', confirm: '' }
    expect(sendWords('signin', typed)).toBe('')
    expect(sendWords('signin', { ...typed, email: 'ana' })).toBe('That email does not look right.')
    expect(sendWords('verify', typed)).toBe('Type the six-digit code from the email.')
    expect(sendWords('verify', { ...typed, code: '123456' })).toBe('')
    expect(sendWords('ask', { ...typed, note: 'a vet app' })).toBe('')
    expect(sendWords('delete', typed)).toBe('Type your email first.')
  })
})

describe('after Delete my account', () => {
  test('Delete my account forgets every uxwoz: key but arrived; other keys stay', () => {
    const m = new Map([['uxwoz:app', 'x'], ['uxwoz:hints', '{}'], ['other', '1'], ['uxwoz:arrived', '1'], ['uxwoz:current:a', 'k']])
    const s = { get length() { return m.size }, key: (i: number) => [...m.keys()][i] ?? null, removeItem: (k: string) => void m.delete(k) }
    forget(s)
    expect([...m.keys()]).toEqual(['other', 'uxwoz:arrived'])
  })
})

describe('the live hint', () => {
  test('a visitor\'s offers Register, in a project of their own and deep in an example; a registered user\'s does not (XWZ107)', () => {
    for (const me of [visitor, fresh]) {
      expect(hintWords(hintOf(me, true))).toBe('Your first own mock used some of your free credit. Register to share or export it.')
      expect(hintWords(hintOf(me, false))).toBe(`${LIVE_HINT} Register to share or export it.`)
      expect(hintOf(me, true).register?.button).toBe('Register')
    }
    for (const own of [true, false]) expect(hintOf(user, own)).toEqual({ text: LIVE_HINT })
  })

  test('the keys that lead to its Register leave it, any other ends it', () => {
    expect(['Tab', 'Shift', 'Control', 'Alt', 'Meta'].every(movesOnly)).toBe(true)
    expect(['a', 'Enter', ' ', 'Escape', 'ArrowRight'].some(movesOnly)).toBe(false)
  })

  test('the live hint comes with the first live design, ends for good at the next act, never for a browser that came with mockups', () => {
    expect(LIVE_HINT).toBe('This design was drawn fresh for you, so it used some of your free credit.')
    expect(liveHint(null, 'live')).toBe('due')
    expect(liveHint('due', 'live')).toBe('due')
    // A reload ends one left on show: the next live design is not the first.
    expect(liveHint('due', 'start')).toBe('done')
    expect(liveHint(null, 'start')).toBeNull()
    expect(liveHint('done', 'start')).toBe('done')
    expect(liveHint('due', 'act')).toBe('done')
    expect(liveHint('done', 'live')).toBe('done') // only the first time
    expect(liveHint(null, 'act')).toBeNull()
    // A browser first seen with mockups in Recent never shows it.
    expect(liveHint(null, 'veteran')).toBe('done')
    expect(liveHint('due', 'veteran')).toBe('due')
  })

  test('examples opened first do not use the hint up; a project of one\'s own does', () => {
    const examples = ['A plant care app.', 'A recipe box.']
    expect(ownBefore([], examples)).toBe(false)
    expect(ownBefore(['a recipe box'], examples)).toBe(false)
    expect(ownBefore(['A recipe box. [small-phone]'], examples)).toBe(false) // the same example at a second size
    expect(ownBefore(['A recipe box.', 'A cat app'], examples)).toBe(true)
  })
})
