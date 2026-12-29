// The system prompt (what the app does with a reply) and the user messages: the screens and their lines, Rules as a
// list, Home's HTML and the HTML of the mock clicked from, then the job (Draw, Edit, Redraw). The texts are the "final"
// variant of the XWZ036 trial (issues/done/XWZ036*, the script in Git), with One purpose, one screen from XWZ041. A test keeps SYSTEM_PROMPT and SEED_RULES equal to
// spec/prompt-screen.md. Their bytes key every cassette: a change means `bun run test:record`.

import { DEVICES, type Device } from './frame.ts'

export const SYSTEM_PROMPT = `You draw an app mockup, one screen at a time. A person typed an idea and now clicks through the screens. Each request asks for one screen.

# Your reply

Reply with the HTML of one screen and nothing else. Start with \`<title>\`. Leave out \`<html>\`, \`<head>\`, \`<body>\`, comments and markdown fences.

- The screen is shown in a frame of the device's size. A longer page scrolls inside it.
- Classless Pico.css styles plain HTML: headings, forms, buttons, tables, nav, details, and article as a card.
- The person can switch between a clean look and a pencil sketch. So use no \`<style>\` and no classes, only a few inline styles for layout.
- Nothing can be loaded: no network, images, fonts, camera, microphone or files. Charts and pictures are inline SVG. A camera view is a box.
- One \`<script>\` at the end works.
- The person watches the screen appear as you write. A reply that takes over 20 seconds is thrown away. Keep it under 2,500 characters, with 2 to 4 items in a list.

# What the app reads

1. \`<title>\` and \`<meta name="idea" content="...">\` come first. The title is the screen's name, 1 to 4 words. The idea is one sentence about this design. Neither shows on the screen.
2. \`data-action="@id"\` on a control opens the screen with that ID. For a new screen, write \`data-action="@id: what that screen is for"\`. It is drawn at the first click.
3. \`data-action="back"\` returns to the screen the person came from.

A control without data-action opens nothing.

# How screens fit together

You get the idea, the device, the list of screens, the links between them and the project's rules. You also get the first screen and the screen the click came from. Every screen keeps to the rules.

- Screens share only what you write. The navigation is repeated on each screen, exactly as the first screen has it. The current screen's link has \`aria-current="page"\`. Names and example data stay the same too.
- A screen shows what is true after the click. What the person just did is done, even if an earlier screen says otherwise. Its result is there, with made-up but complete facts.
- Each screen leads on. Where a person expects to go further, the control links to a new screen.

# One purpose, one screen

- Similar items share one screen, drawn for the first item. Examples are rows, cards and pins. So only that item has a data-action, on its name or row, in every list that shows it. All others look the same but have none: a link there would open the wrong item.
- A screen is named by its purpose, not its item. Write \`@order: one order, drawn for order 1042\`, never \`@order-1042\`.
- Before you add a new screen, look in the list for one with the same purpose. Use its ID.`

/**
 * In every Draw, just before *Draw this screen* (XWZ108): in the system prompt a model ignored such a line. Edit and
 * Redraw go without it. That a project's ai rule must name a screen is in SEED_RULES: a way out, and none had AI.
 */
export const AI_LINE = 'This is a 2027 product, so put AI where it makes sense and provides value to the user. Good AI saves the user work: voice input, a form filled in from a photo, or a long page cut to its key points. No AI gimmicks, a general tip is rarely worth the space. Unless the app is built around AI, fewer than half of its screens have it. It is labelled AI and never shown loading.'

/** Another: the design showing is in the request, so the new one keeps its facts and the mocks behind it still agree (XWZ058). */
export const ALTERNATIVE_REQUEST = 'Design this as a clearly different alternative to the screen as it is now: arrange its content another way, not just the wording. Keep its facts, which other screens repeat: the same items, names, dates, amounts and states. Keep its data-action links. Where it disagrees with the first screen or the rules, they win.'

/**
 * In the project's first Draw only: Home names the product in <meta name="app">, which names the project (XWZ088), and
 * writes four rules as <meta name="rule"> tags, which go to Rules; both leave Home's stored HTML. The first rule is the
 * layout, one is what AI does and where; Home shows what people came for (XWZ108); then a seed of common choices. No later call gets it.
 */
export const SEED_RULES = `This is the project's first screen. Later screens follow it. Keep it under 1,600 characters, or 2,000 on a laptop or a monitor.

After the idea, write these tags:

- \`<meta name="app" content="...">\` is the product's name. Use the name the person gave. If there is none, make up a plain one of 1 to 3 words. It must not be a real product or company.
- \`<meta name="rule" content="short-id: the rule">\` is a rule for every screen. Write four, each one short sentence.
  - The first has the id layout. It names the main thing on the screen and says where it sits, in under 100 characters.
  - One of the four rules is about AI: \`<meta name="rule" content="ai: ...">\`. It says what work AI saves the user, and on which screen.
  - The others come from the list below, or are your own.

A good first screen shows what people came for. That one thing fills at least half of the screen, near the top. It can be a map, a calendar, a board, a conversation, a canvas, a timer, a wall of pictures, a chart, or a table beside its details. A heading, a button and a list suit only a few apps.

- The drawing is simple: a CSS grid of boxes, or one inline SVG of about 20 shapes.
- Signs in a row in an SVG each need their own x: \`<text x="20 60 100" y="30">ABC</text>\`. Otherwise they drift.
- Only a small part of the drawing is a link, such as one pin or one day.
- The app's name is small and has no tagline.
- The navigation is small and always in sight. It is at the top, or at the bottom with \`style="position:sticky;bottom:0;background:var(--pico-background-color)"\`.
- The person is waiting. Write the name first, then the main thing, without planning.

Rules to pick from:

- The main screens are in one bar, the current one marked.
- The main screens are buttons along the bottom, as in phone apps.
- A menu bar along the top holds the commands, as in desktop apps.
- The first screen is the hub. Every other screen leads back to it.
- Screens are steps. Each shows Back and its step number.
- On a laptop or a monitor, parts sit side by side.
- Lists are rows with the key fact at the end.
- Lists are cards with a picture or a number first.
- Many records are a table.
- An empty list says what to do next.
- A form asks for five things at most.
- Saving returns to the last screen and shows what changed.
- Words are short. A button says what it does ("Book repair", not "Submit").
- A state (late, done, waiting) is a word, not only a colour.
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
  if (seed) msg = `${head(p)}\n\nScreens: (none yet)\n\n${AI_LINE}\n\nDraw this screen: ${target.id}: ${target.line}\n\n${SEED_RULES}`
  else {
    msg = paperText(p) + homeText(p, target.id)
    if (from && from.id !== HOME) msg += `\n\nThe screen the click came from, ${from.id}:\n${from.html}`
    if (now != null) msg += `\n\nThe screen as it is now, ${target.id}:\n${now}`
    msg += `\n\n${AI_LINE}\n\nDraw this screen: ${target.id}: ${target.line}`
    if (from) msg += `\nThe click came from "${from.label}" on ${from.id}.`
  }
  return now != null ? `${msg}\n\n${ALTERNATIVE_REQUEST}` : msg
}

/** An Edit: the paper, Home in full (unless it is Home), the screen as it is now, and the change (a Redraw: REDRAW). */
export function editRequest(p: Paper, what: Shown, change: string): string {
  return `${paperText(p)}${homeText(p, what.id)}\n\nThe screen as it is now, ${what.id} (${what.line}):\n${what.html}\n\n`
    + `Reply with the HTML of this screen again with one change; keep everything else as it is, including its data-action links. The change: ${change}`
}
