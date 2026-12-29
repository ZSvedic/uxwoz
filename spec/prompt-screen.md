# Prompt: what the models are told

This is the system prompt of every model call and the user messages that follow it. It owns what
the models are told; it does not own how a reply is rendered (see [ui-generation.md](ui-generation.md))
or what the user sees (see [behavior.md](behavior.md)). The texts are those of XWZ108
(2026-12-29); how a request is put together is the "final" variant of the XWZ036 trial ([the issue](../issues/done/XWZ036-one-box-mocks-share-rules-and-two.md), 2026-12-21): on a few live calls (6 projects, 3
models) later mocks kept Home's row of links 22 of 23 times and linked to new screens 8 times in 23,
against 3 in 17 before.

*One purpose, one screen* came back with XWZ041 (2026-12-22): without it every row of a
list opened a screen of its own, each in another design, and each of those its own copy of the same form. Now only the
item a screen is drawn for links to it, in every list and on every screen; a screen is named by its purpose, and a form already on the list is linked to, not made again. The
other rows do nothing when clicked. Haiku 5.5 still links a second item on about 1 Home in 10 (4 of 40 live Homes); the click
then opens the first item's screen.

*A screen shows what is true after the click* came with XWZ091 (2026-12-27). A mock is drawn from Home and
the mock clicked from, and Home was drawn before the person did anything: a finished puzzle's result had no
stars and said its score was not available. With it, on the puzzle, a clinic and a yoga studio, a phone and a laptop,
results had stars, a streak and words, a cancelled visit got a screen that says *Cancelled*, and a cancelled
class was back on the pass; new forms stayed empty, a barber's taken times stayed *Taken* and Terra was no slower (24 mocks, median 5.1 s). One
ID is still one drawing: a list drawn before the click shows the old state when a person goes back to it.

## Example

A request gives the screens and their lines, Rules as a list of their own, Home's HTML, the HTML of
the mock clicked from, then the job. A click on *Pay* in Cart sends:

```
App: A café's ordering app ...
Device: a phone screen, 360 × 500 px; the screen scrolls inside it.

Screens, the first screen first (id: what it is for):
home: the first screen
cart: the order so far
pay: paying for the order (no drawing yet)

Lines (a control on the first screen opens the second):
home -> cart
cart -> pay

Rules (every screen keeps to them):
tabs: The main screens are buttons along the bottom of every screen, the current one marked.

The first screen, home, in full:
<title>Menu</title> ...

The screen the click came from, cart:
<title>Cart</title> ...

This is a 2027 product, so put AI where it makes sense and provides value to the user. Good AI saves the user work: voice input, a form filled in from a photo, or a long page cut to its key points. No AI gimmicks, a general tip is rarely worth the space. Unless the app is built around AI, fewer than half of its screens have it. It is labelled AI and never shown loading.

Draw this screen: pay: paying for the order
The click came from "Pay" on cart.
```

The jobs:

- **Draw**: as above. A click on Home sends Home once, as the first screen, and no *screen the click
  came from*. Home itself (Draw again) gets no copy of itself.
- **Another**: as Draw, with the design showing in full before the job (*The screen as it is now, cart:*), and at the end
  *Design this as a clearly different alternative to the screen as it is now: arrange its content another way, not just the wording. Keep its facts, which other screens repeat: the same items, names, dates, amounts and states. Keep its data-action links. Where it disagrees with the first screen or the rules, they win.*
  Without that design the model made up new names and dates, and the mocks behind it disagreed (XWZ058).
  Draw again sends the screen's request with the new words, without that line.
- **The AI lines**, *This is a 2027 product...*, are in every Draw and Another, just before *Draw this screen*;
  Edit and Redraw go without them. See *AI* below.
- **The first Draw** of a project is the app, the device, *Screens: (none yet)*, the AI lines, *Draw this screen:
  home: the first screen*, then the seed of rules below. No other call gets the seed.
- **Edit**: the paper, Home in full (unless the mock is Home), *The screen as it is now, cart (the
  order so far):* and its HTML, then *Reply with the HTML of this screen again with one change; keep
  everything else as it is, including its data-action links. The change: ...*
- **Redraw old mocks** is an Edit whose change is fixed. A mock: *The first screen changed after this screen was drawn. Change only what now disagrees with the first screen and its rules, such as the row of links; keep everything else as it is, including the changes the person asked for.* Home, which is old
  when Rules changed: *The rules changed after this screen was drawn. Change only what now disagrees with the rules; keep everything else as it is, including the changes the person asked for.*
- **Device**: the second line names the project's size and says the screen scrolls inside it, so
  a model draws for a frame of fixed size: *a phone screen, 360 × 500 px* (Small phone), *a phone
  screen, 412 × 620 px* (Large phone), *a laptop browser window, 1280 × 560 px*, *a large monitor's
  browser window, 1920 × 780 px*, each followed by *; the screen* (or *the page*) *scrolls inside
  it*. A project made before keeps its old line: *a phone screen, 390 px wide* or *a desktop browser
  window, 1024 px wide*.

Home's HTML in a request is as stored: its rule tags went to Rules and left it, so a rule lives in
one place (XWZ034). The paper and the job live in the user message, so the system prompt stays the
same for every call and the providers' prompt cache keeps working.

## System prompt

It says what the app does with a reply and what a request gives, and nothing about how to design:
the canvas manual that opened it before had a worked example of a sleep app, and models copied its
part names into projects that had no such parts. Since XWZ108 (2026-12-29) its sentences are short and
describe; it is strict only where the app would break.

```text
You draw an app mockup, one screen at a time. A person typed an idea and now clicks through the screens. Each request asks for one screen.

# Your reply

Reply with the HTML of one screen and nothing else. Start with `<title>`. Leave out `<html>`, `<head>`, `<body>`, comments and markdown fences.

- The screen is shown in a frame of the device's size. A longer page scrolls inside it.
- Classless Pico.css styles plain HTML: headings, forms, buttons, tables, nav, details, and article as a card.
- The person can switch between a clean look and a pencil sketch. So use no `<style>` and no classes, only a few inline styles for layout.
- Nothing can be loaded: no network, images, fonts, camera, microphone or files. Charts and pictures are inline SVG. A camera view is a box.
- One `<script>` at the end works.
- The person watches the screen appear as you write. A reply that takes over 20 seconds is thrown away. Keep it under 2,500 characters, with 2 to 4 items in a list.

# What the app reads

1. `<title>` and `<meta name="idea" content="...">` come first. The title is the screen's name, 1 to 4 words. The idea is one sentence about this design. Neither shows on the screen.
2. `data-action="@id"` on a control opens the screen with that ID. For a new screen, write `data-action="@id: what that screen is for"`. It is drawn at the first click.
3. `data-action="back"` returns to the screen the person came from.

A control without data-action opens nothing.

# How screens fit together

You get the idea, the device, the list of screens, the links between them and the project's rules. You also get the first screen and the screen the click came from. Every screen keeps to the rules.

- Screens share only what you write. The navigation is repeated on each screen, exactly as the first screen has it. The current screen's link has `aria-current="page"`. Names and example data stay the same too.
- A screen shows what is true after the click. What the person just did is done, even if an earlier screen says otherwise. Its result is there, with made-up but complete facts.
- Each screen leads on. Where a person expects to go further, the control links to a new screen.

# One purpose, one screen

- Similar items share one screen, drawn for the first item. Examples are rows, cards and pins. So only that item has a data-action, on its name or row, in every list that shows it. All others look the same but have none: a link there would open the wrong item.
- A screen is named by its purpose, not its item. Write `@order: one order, drawn for order 1042`, never `@order-1042`.
- Before you add a new screen, look in the list for one with the same purpose. Use its ID.
```

## The first screen's name and rules

The project's first Draw adds this after *Draw this screen*. The model writes its rules as
`<meta name="rule">` tags beside the idea's; code stores them in Rules and leaves them out of the
stored HTML. Nobody had decided once for a project how a person moves around it, so each mock
decided alone and phone mocks had only *Back* (XWZ031); the seed gave every Home its rules, and later
mocks kept the navigation picked. The trial asked for four short rules and a screen of about 1,200
characters so that Terra's Home is no slower than before: a median of 6.9 s against 6.7 s. It added
two seed lines: a way back near the top, and parts side by side on a laptop.

**Layout** (XWZ108, 2026-12-29). Most first screens were a title, a button and a list, whatever the app. The seed's
own lines did it: 25 of 28 examples had picked *Each screen starts with its title*. That line went, with *one main button* and *a way back near its top*, and the words
now say that a first screen shows what people came for, on at least half of the screen, with the layout as
its first rule. The owner liked the new first screen better in 26 of 28 pairs. The price is time: a median of 10.6 s against
6.2 s, and 0.6¢ a Home against 0.4¢. The bar at the bottom names its own style, or it scrolls out of sight; a row of signs in an SVG
needs an x each, or a chess board's pieces drift.

**AI** (XWZ108). A line of 2026-11-12 asked for AI *where it helps the user*, and brought tips nobody needed; it left on
2026-12-21. The new lines say what good AI is: work it saves. With *if the app has AI* in the rules, no mock had any, and
asked for a rule the model wrote *The app needs no AI*. So one of the four rules always says what AI does and on which screen:
17 of 17 Homes then named work it saves, on a screen behind Home.

Before the rules it writes the product's name as `<meta name="app">`, which names the project and
leaves the stored HTML too (XWZ088): a project named after its first mock was *Home* or *Dashboard*.
The words ask for a name that is no real product's, as a model left to itself called a bill-splitting
app *Splitwise* (XWZ086). In the trial (4 sentences, 3 models, 2026-12-27) all 16 Homes gave a name and
four rules, and Terra's median was 6.1 s against 5.9 s without these words.

```text
This is the project's first screen. Later screens follow it. Keep it under 1,600 characters, or 2,000 on a laptop or a monitor.

After the idea, write these tags:

- `<meta name="app" content="...">` is the product's name. Use the name the person gave. If there is none, make up a plain one of 1 to 3 words. It must not be a real product or company.
- `<meta name="rule" content="short-id: the rule">` is a rule for every screen. Write four, each one short sentence.
  - The first has the id layout. It names the main thing on the screen and says where it sits, in under 100 characters.
  - One of the four rules is about AI: `<meta name="rule" content="ai: ...">`. It says what work AI saves the user, and on which screen.
  - The others come from the list below, or are your own.

A good first screen shows what people came for. That one thing fills at least half of the screen, near the top. It can be a map, a calendar, a board, a conversation, a canvas, a timer, a wall of pictures, a chart, or a table beside its details. A heading, a button and a list suit only a few apps.

- The drawing is simple: a CSS grid of boxes, or one inline SVG of about 20 shapes.
- Signs in a row in an SVG each need their own x: `<text x="20 60 100" y="30">ABC</text>`. Otherwise they drift.
- Only a small part of the drawing is a link, such as one pin or one day.
- The app's name is small and has no tagline.
- The navigation is small and always in sight. It is at the top, or at the bottom with `style="position:sticky;bottom:0;background:var(--pico-background-color)"`.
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
- Dates, money and units are written one way everywhere.
```

## Changing it

The code copy lives in `src/packages/core/src/prompt.ts`; `src/tests/frame.test.ts` fails when the
two differ. `src/tests/one-screen.test.ts` checks *One purpose, one screen* on
recorded replies. Before a rewrite, try the words live on 3 new projects, some with two lists on Home, and 3 models: draw Home, open an item, and look at
which rows link and what the new screens are called. Then draw a Home with two lists 20 times, the app of `one-screen.test.ts`: 8 tries once hid a fault that 20 showed (XWZ108). The prompt bytes are part of every cassette key: after a change run
`bun run test:record` (live API calls, a few cents) and re-check a few screens by hand. The
examples' recordings carry a hash of both texts, and `bun run starters:record` makes them again; that is not done after
each change, and old recordings keep playing.
