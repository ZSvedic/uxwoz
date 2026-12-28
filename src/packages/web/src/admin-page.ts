// The admin's page at /admin: reads GET /api/admin, draws its tables, and sends each button's op to POST /api/admin,
// whose answer is the page's next state and the words said beside the button. Every text from the database goes in as
// text, never as HTML.

interface Person { id: string; name: string; email: string | null; created: number; seen: number; allowance: number; spent: number; drawn: number; mockups: number; blocked: boolean }
interface Req { id: number; person: string; email: string | null; note: string; at: number; answer: 'approved' | 'refused' | null; usd: number | null }
interface Admin {
  spent: { today: number; month: number }; drawn: { today: number; month: number }; caps: Record<string, number>; mode: 'open' | 'starters'
  steps: ({ day: string } & Record<string, number>)[]; people: Person[]; requests: Req[]
  address: string; mailToday: number; startersCurrent: boolean; screenUsd: number
}

const CAP_LABELS: Record<string, string> = {
  visitor: 'A visitor\'s free allowance ($)', topup: 'The top-up at sign-up ($)',
  addressUsd: 'Visitors\' spend per IP address a day ($)', addressVisitors: 'New visitors per IP address a day',
  addressAccounts: 'New accounts per IP address a day', dayUsd: 'The public\'s spend a day ($; guests stop at 70%)', monthUsd: 'The public\'s spend a month ($)',
  mailPerDay: 'Emails a day',
}
const STEP_LABELS: [string, string][] = [['arrived', 'Arrived'], ['toured', 'Tour finished'], ['starter', 'Example opened'], ['picked', 'Mock clicked'],
  ['own', 'Own prompt'], ['limit', 'Hit the limit'], ['verified', 'Registered']]

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
/** Dollars; an amount under ten cents keeps its tenths of a cent, since a design costs about $0.001. */
const money = (usd: number) => `$${usd.toFixed(usd !== 0 && Math.abs(usd) < 0.1 ? 3 : 2)}`
/** What one mock is taken to cost, from GET /api/admin; nothing until it answers. */
let screenUsd = 0
const mocks = (n: number) => `${n} mock${n === 1 ? '' : 's'}`
/** About how many mocks an amount would make; nothing while the price is not known. */
const screens = (usd: number) => { if (!screenUsd) return ''; const n = Math.floor(Math.round(usd * 1e6) / Math.round(screenUsd * 1e6)); return `about ${mocks(n)}` }
/** Dollars and the mocks they would make: a cap, a gift. */
const worth = (usd: number) => { const n = screens(usd); return n ? `${money(usd)} (${n})` : money(usd) }
/** Dollars spent and the mocks drawn with them, counted. */
const paid = (usd: number, drawn: number) => `${money(usd)} (${mocks(drawn)})`
const spentOf = (p: Person) => `${paid(p.spent, p.drawn)} of ${money(p.allowance)}`
/** `2026-12-27 17:59` in the browser's time zone, whatever its language: Sweden writes it so. */
const when = (ms: number) => el('span', { className: 'nowrap' }, new Date(ms).toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' }))

type Child = Node | string
function el(tag: string, props: Record<string, any> = {}, ...kids: Child[]) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) (e as any)[k] = v
  e.append(...kids)
  return e
}
const row = (...cells: Child[]) => el('tr', {}, ...cells.map((c) => el('td', {}, c)))
/** A visitor's name or email, which wraps anywhere: a long one has no spaces. */
const nameCell = (name: string) => el('div', { className: 'name' }, name)
const head = (...cells: string[]) => el('tr', {}, ...cells.map((c) => el('th', {}, c)))
const button = (text: string, onclick: () => void, cls = '') => el('button', { type: 'button', className: cls, onclick }, text)

/** A field by its id: a redraw keeps the one on the page, so what is typed, selected or half typed in it stays. One
 * with nothing typed takes the new saved value. */
function numberField(id: string, defaultValue: string, props: Record<string, any>) {
  const input = (document.getElementById(id) ?? el('input', { id, type: 'number', ...props })) as HTMLInputElement
  const untouched = input.value === input.defaultValue
  input.defaultValue = defaultValue
  if (untouched && input.value !== defaultValue) input.value = defaultValue
  return input
}

/** A dollar amount: `$` before it, `after` (a button) beside it, the mocks it makes under it, kept up as it is typed. */
function amountField(id: string, defaultValue: string, min = '-100', ...after: Child[]) {
  const input = numberField(id, defaultValue, { step: '0.01', min, max: '100', className: 'amount', ariaLabel: 'Amount in dollars' })
  const hint = el('div', { className: 'muted' })
  const show = () => { hint.textContent = input.value !== '' && Number.isFinite(Number(input.value)) ? screens(Math.abs(Number(input.value))) : '' }
  input.oninput = show
  show()
  return { input, field: el('div', {}, el('span', { className: 'row nowrap' }, '$', input, ...after), hint) }
}

/** A row's ⋯ and the buttons behind it, in the browser's top layer: the table's box, which scrolls, cannot cut them off.
 * A press on one closes it, and so do Escape, a press elsewhere and a scroll. */
function moreMenu(id: string, name: string, ...buttons: HTMLElement[]) {
  const menu = el('div', { id: `menu-${id}`, className: 'more', popover: 'auto' }, ...buttons)
  const dots = el('button', { type: 'button', id: `more-${id}`, ariaLabel: `More for ${name}`, popoverTargetElement: menu }, '⋯')
  menu.addEventListener('beforetoggle', (e) => {
    const b = dots.getBoundingClientRect()
    // Under the button, or over it when the window ends there.
    if ((e as ToggleEvent).newState === 'open') Object.assign(menu.style, { right: `${document.documentElement.clientWidth - b.right}px`, ...(b.bottom + 90 > innerHeight ? { top: 'auto', bottom: `${innerHeight - b.top + 4}px` } : { top: `${b.bottom + 4}px`, bottom: 'auto' }) })
  })
  menu.addEventListener('click', () => menu.hidePopover(), true)
  return [dots, menu]
}
addEventListener('scroll', () => document.querySelector<HTMLElement>('.more:popover-open')?.hidePopover(), true)

/** GET /api/admin, or an op: the page's next state, or why not, in words. */
async function ask(body?: Record<string, unknown>): Promise<{ state?: Admin; said?: string; error?: string }> {
  try {
    const r = await fetch('/api/admin', body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const b = await r.json()
    if (r.ok) return { state: b, said: b.said }
    // The gate's own words are for a visitor of the app.
    if (r.status === 401 || r.status === 403) return { error: 'You are no longer signed in as the owner: open your owner link, then try again.' }
    return { error: `${b.cap ? `${CAP_LABELS[b.cap] ?? b.cap}: ` : ''}${b.error ?? 'The server had a problem, try again.'}` }
  } catch { return { error: 'No answer from the server, try again.' } }
}

/** The last op's answer on the page, until the next press. */
let answer: HTMLElement | null = null
/**
 * A button's op, its answer said in `spot`, the element that holds the button (by id: a redraw makes a new one); in the
 * place of the button's row when that is gone (a person deleted, a request answered). `sent`: the fields the op sends;
 * once it worked they are no longer typed and not saved. One the owner went back into meanwhile is left alone.
 */
async function op(spot: string, body: Record<string, unknown>, ...sent: HTMLInputElement[]) {
  answer?.remove()
  const line = $(spot).closest('tr'), table = line?.parentElement, at = line?.sectionRowIndex ?? 0
  const values = sent.map((i) => i.value)
  const { state, said, error } = await ask(body)
  if (state) {
    sent.forEach((i, n) => { if (i.value === values[n] && i !== document.activeElement) i.value = i.defaultValue })
    draw(state)
  }
  answer?.remove()
  const words = el('span', { className: error ? 'err' : '', role: error ? 'alert' : 'status' }, error ?? said ?? 'Done.')
  const there = document.getElementById(spot)
  answer = there ? words : el('tr', {}, el('td', { colSpan: 7 }, words))
  if (there) there.append(' ', answer)
  else table?.insertBefore(answer, table.children[at] ?? null)
  words.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

/** The page for a state. What was typed and not saved stays, and so does the field being typed in; from an open ⋯ the focus goes to its button. */
function draw(a: Admin) {
  const focus = document.activeElement?.closest('.more')?.id.replace('menu-', 'more-') ?? document.activeElement?.id
  screenUsd = a.screenUsd || screenUsd
  $('spend').textContent = `Today ${paid(a.spent.today, a.drawn.today)} of ${worth(a.caps.dayUsd!)}; this month ${paid(a.spent.month, a.drawn.month)} of ${worth(a.caps.monthUsd!)}.`
  $('modeOpen').className = a.mode === 'open' ? 'primary' : ''
  $('modeStarters').className = a.mode === 'starters' ? 'primary' : ''
  $('modeOpen').setAttribute('aria-pressed', String(a.mode === 'open'))
  $('modeStarters').setAttribute('aria-pressed', String(a.mode === 'starters'))

  $('capRows').replaceChildren(...Object.entries(CAP_LABELS).map(([k, label]) => {
    const input = numberField(`cap-${k}`, String(a.caps[k] ?? ''), { step: 'any', min: '0', name: k })
    return el('tr', {}, el('td', {}, el('label', { htmlFor: `cap-${k}` }, label)), el('td', {}, input),
      el('td', { className: 'muted' }, label.includes('($') ? screens(a.caps[k] ?? 0) : ''))
  }))

  $('stepHead').replaceChildren(head('Date', ...STEP_LABELS.map(([, l]) => l)))
  $('stepRows').replaceChildren(...(a.steps.length ? a.steps.map((d) => row(d.day, ...STEP_LABELS.map(([k]) => String(d[k] ?? 0))))
    : [row('No steps in the last 30 days.')]))

  $('requests').replaceChildren(...(a.requests.length
    ? [head('Visitor', 'Note', 'Spent', 'Amount', ''), ...a.requests.map((r) => {
        const p = a.people.find((x) => x.id === r.person)
        const spent = p ? spentOf(p) : '', who = nameCell(r.email ?? 'gone')
        if (r.answer) return row(who, r.note, spent, r.usd ? worth(r.usd) : '', r.answer === 'approved' ? 'Approved' : 'Refused')
        const amount = amountField(`answer-usd-${r.id}`, '0.50', '0.01')
        return row(who, r.note, spent, amount.field, el('span', { id: `answer-${r.id}`, className: 'row' },
          button('Approve', () => op(`answer-${r.id}`, { op: 'answer', request: r.id, approved: true, usd: Number(amount.input.value) }), 'primary'),
          button('Refuse', () => op(`answer-${r.id}`, { op: 'answer', request: r.id, approved: false }))))
      })]
    : [row('No requests.')]))

  $('people').replaceChildren(...(a.people.length
    ? [head('Visitor', 'Since', 'Last seen', 'Spent', 'Projects', 'Give more', ''), ...a.people.map((p) => {
        const amount = amountField(`give-usd-${p.id}`, '0.15', undefined,
          button('Give', () => op(`give-${p.id}`, { op: 'give', id: p.id, usd: Number(amount.input.value) }, amount.input)))
        return row(nameCell(p.blocked ? `${p.name} (blocked)` : p.name), when(p.created), when(p.seen), spentOf(p), String(p.mockups),
          el('span', { id: `give-${p.id}` }, amount.field),
          el('span', { id: `person-${p.id}` }, ...moreMenu(p.id, p.name,
            button(p.blocked ? 'Unblock' : 'Block', () => op(`person-${p.id}`, { op: 'block', id: p.id, blocked: !p.blocked })),
            button('Delete', () => { if (confirm(`Delete ${p.name}, their projects and links? This cannot be undone.`)) op(`person-${p.id}`, { op: 'delete', id: p.id }) }, 'danger'))))
      })]
    : [row('Nobody yet.')]))

  $('address').textContent = `Your IP address as the server sees it: ${a.address}`
  $('starters').textContent = a.startersCurrent ? 'The examples were recorded with today\'s prompt.'
    : 'The examples were recorded with an older prompt: run bun run starters:record.'
  $('mail').textContent = `Emails sent today: ${a.mailToday} of ${a.caps.mailPerDay}.`

  if (focus) document.getElementById(focus)?.focus({ preventScroll: true })
}

$('modeOpen').onclick = () => op('mode', { op: 'mode', mode: 'open' })
$('modeStarters').onclick = () => op('mode', { op: 'mode', mode: 'starters' })
$<HTMLFormElement>('caps').onsubmit = (e) => {
  e.preventDefault()
  const inputs = [...$('capRows').querySelectorAll('input')]
  // An emptied field is no number (null): the server says so, by its label.
  op('capsSave', { op: 'caps', caps: Object.fromEntries(inputs.map((i) => [i.name, i.value === '' ? null : Number(i.value)])) }, ...inputs)
}
ask().then(({ state, error }) => {
  if (state) return draw(state)
  $('err').textContent = error!
  $('err').hidden = false
})
