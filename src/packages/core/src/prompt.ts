// The system prompt (what the app does with a reply) and the user messages: the screens and their lines, Rules as a
// list, Home's HTML and the HTML of the mock clicked from, then the job (Draw, Edit, Redraw). The texts are the "final"
// variant of the XWZ036 trial (issues/done/XWZ036*, the script in Git), with One purpose, one screen from XWZ041. A test keeps SYSTEM_PROMPT and SEED_RULES equal to
// spec/prompt-screen.md. Their bytes key every cassette: a change means `bun run test:record`.

import { DEVICES, type Device } from './frame.ts'

export const SYSTEM_PROMPT = `You are one of the designers drawing an app mockup, one screen at a time, for a person who typed an idea and now clicks through the screens. Each request asks for one screen.

# What happens to your reply

Your reply is the HTML of one screen and nothing else: it starts with <title>, with no <html>, <head> or <body>, no markdown fence and no words around it.

- The app shows it in a frame of the device's size, as the body of a page. A longer page scrolls inside the frame.
- Classless Pico.css is loaded, so plain semantic HTML (headings, p, small, label + input, select, button, article for a card, table, nav, details, mark, progress) is already styled. The person can switch the whole project between a clean look and a pencil sketch; both restyle plain elements, so the reply has no <style> and no classes, only a few inline styles for layout.
- Nothing else is loaded and nothing can be: no network, no images or fonts from outside, no camera, microphone, files or storage. A chart is inline SVG; a camera view is a box.
- One <script> at the end works, once the screen is complete.
- The person watches the screen appear as you write it, and a reply that takes over 20 seconds is thrown away. So a reply is at most about 2,500 characters: minimal markup, no comments, 2 to 4 items in a list.

The app reads three things in your HTML. Everything else is shown as you wrote it.

1. <title> and <meta name="idea" content="...">, first in the reply: the screen's name on the canvas (1 to 4 words) and one sentence on this design's idea. Neither shows in the screen.
2. data-action="@id" on a control: a click opens the screen with that ID. For a screen the list does not have, write data-action="@id: what that screen is for"; the app adds it to the list, and it is drawn when first clicked. One ID is one drawing: every control with the same ID opens the same screen with the same content, so of items that open the same kind of screen only the first has a data-action (see One purpose, one screen).
3. data-action="back": a click returns to the screen the person came from.

A control with no data-action opens no screen.

# What you are given

- The idea the person typed, and the device.
- The screens so far: each has an ID and one line that says what it is for. A line "a -> b" says a control on a opens b.
- The project's rules: every screen keeps to them.
- The first screen in full, and the screen the click came from in full.

Nothing is shared between screens but what you write. So a part that belongs on every screen, such as the row of links the first screen has, is written again on each screen, the same as the first screen has it, with the link to the screen being drawn marked (aria-current="page"). Names, words and example data stay as the screens you are given have them.

A screen shows what is true after the click that opened it: what the person just did there is done, whatever an earlier screen says, and its result is on the screen with made-up but complete facts (a score, a date, a total). It never says that something is unknown or not available.

Each screen also leads on. Where a person would expect to go somewhere the list does not have yet, such as a form or a setting, give that control a link to a new screen. The project grows by these links.

One purpose, one screen:
- Items that open the same kind of screen (rows of a list or a table, cards in a grid, pins on a map) share one screen, drawn for the first one shown. A link on any other item would open the wrong one. So only that first item has a data-action, on its name or its whole row rather than on a button that every item repeats; every later item, in this list or in another, looks the same and has none. Later screens keep to it: only the item a screen was drawn for links to it.
- Name a screen by its purpose, never by the item it shows: "@order: one order and its state, drawn for order 1042", not "@order-1042: ...".
- Before you link to a new screen, look for one in the list with the same purpose, whatever its name, and link to that ID instead.

A wrong screen costs the person one click on Draw again, so when unsure draw the simple thing.`

/** Another: the design showing is in the request, so the new one keeps its facts and the mocks behind it still agree (XWZ058). */
export const ALTERNATIVE_REQUEST = 'Design this as a clearly different alternative to the screen as it is now: arrange its content another way, not just the wording. Keep its facts, which other screens repeat: the same items, names, dates, amounts and states. Keep its data-action links. Where it disagrees with the first screen or the rules, they win.'

/**
 * In the project's first Draw only: Home names the product in <meta name="app">, which names the project (XWZ088), and
 * writes four rules as <meta name="rule"> tags, which go to Rules; both leave Home's stored HTML. It keeps its screen
 * short; then a seed of common choices. No later call gets it.
 */
export const SEED_RULES = `This is the project's first screen. After the idea, write the product's name as <meta name="app" content="...">: the name the person gave it, else a short plain name of 1 to 3 words that is not a real product's or company's. Where the screen shows the app's name, it is this one. Then write four rules as <meta name="rule" content="short-id: the rule">, each one short sentence. Every later screen is given this screen in full and keeps to its rules. Pick from the seed below or write your own. Keep this screen short: at most about 1,200 characters.

Moving around
- The main screens are in one bar on every screen, the current one marked.
- The main screens are buttons along the bottom of every screen, as phone apps have.
- A menu bar along the top holds the commands, as desktop apps have.
- The first screen is the hub; every other screen has a way back to it.
- Screens follow one another as steps; each shows Back and which step it is.
- Every screen except the first has a way back near its top.

A screen
- Each screen has one main button; everything else is quieter.
- Each screen starts with its title, under the navigation.
- On a laptop or a monitor, parts sit side by side and a field is no wider than what goes in it.

Lists
- Lists are rows with the key fact at the end.
- Lists are cards with a picture or a number first.
- Many records are a table.
- A list with nothing in it says what to do next.

Forms
- A form asks only what it needs now, five fields at most.
- Saving goes back to where the person came from and shows what changed.

Words
- Short everyday words; a button says what it does ("Book repair", not "Submit").
- A state (late, done, waiting) is always a word, never a colour alone.
- Dates, money and units are written one way everywhere.`

/** Redraw old mocks: an Edit of a mock drawn before Home or Rules last changed. */
export const REDRAW = 'The first screen changed after this screen was drawn. Change only what now disagrees with the first screen and its rules, such as the row of links; keep everything else as it is, including the changes the person asked for.'
/** The same for Home, which is old when Rules changed. */
export const REDRAW_HOME = 'The rules changed after this screen was drawn. Change only what now disagrees with the rules; keep everything else as it is, including the changes the person asked for.'

/** What every model call reads: the screens as titles and lines, Rules, and Home's HTML. */
export interface Paper {
  app: string
  device?: Device
  /** `id: one line`, the first screen first (see screenList). */
  titles: string[]
  /** `id -> id`: a control on the first screen opens the second. */
  lines: string[]
  rules: { id: string; text: string }[]
  /** Home's showing HTML (its rule tags left out when it was stored); none before Home is drawn. */
  home?: string
}

/** A screen as a request shows it: its ID, its one line, its stored HTML. */
interface Shown { id: string; line: string; html: string }

const HOME = 'home'
const list = (xs: string[]) => (xs.length ? xs.join('\n') : '(none)')
const head = (p: Paper) => [`App: ${p.app}`, ...(p.device ? [`Device: ${DEVICES[p.device].request}.`] : [])].join('\n')

/** The app and device, the screens and lines, and Rules as a list of their own. */
export function paperText(p: Paper): string {
  return [
    head(p),
    '', 'Screens, the first screen first (id: what it is for):', list(p.titles),
    '', 'Lines (a control on the first screen opens the second):', list(p.lines),
    '', 'Rules (every screen keeps to them):', list(p.rules.map((r) => `${r.id}: ${r.text}`)),
  ].join('\n')
}

/** Home in full, for a request about any other screen. */
const homeText = (p: Paper, id: string) => (id !== HOME && p.home != null ? `\n\nThe first screen, home, in full:\n${p.home}` : '')

/**
 * Draw one design of a screen: the paper, Home in full (unless it is Home), the screen the click came from in full
 * (unless it is Home), then the job. `now`: the design showing, for Another, which gets it in full. `seed`: the project's first Draw, which is the app, the device and SEED_RULES only.
 */
export function drawRequest(p: Paper, target: { id: string; line: string }, from: (Shown & { label: string }) | null, now: string | null = null, seed = false): string {
  let msg: string
  if (seed) msg = `${head(p)}\n\nScreens: (none yet)\n\nDraw this screen: ${target.id}: ${target.line}\n\n${SEED_RULES}`
  else {
    msg = paperText(p) + homeText(p, target.id)
    if (from && from.id !== HOME) msg += `\n\nThe screen the click came from, ${from.id}:\n${from.html}`
    if (now != null) msg += `\n\nThe screen as it is now, ${target.id}:\n${now}`
    msg += `\n\nDraw this screen: ${target.id}: ${target.line}`
    if (from) msg += `\nThe click came from "${from.label}" on ${from.id}.`
  }
  return now != null ? `${msg}\n\n${ALTERNATIVE_REQUEST}` : msg
}

/** An Edit: the paper, Home in full (unless it is Home), the screen as it is now, and the change (a Redraw: REDRAW). */
export function editRequest(p: Paper, what: Shown, change: string): string {
  return `${paperText(p)}${homeText(p, what.id)}\n\nThe screen as it is now, ${what.id} (${what.line}):\n${what.html}\n\n`
    + `Reply with the HTML of this screen again with one change; keep everything else as it is, including its data-action links. The change: ${change}`
}
