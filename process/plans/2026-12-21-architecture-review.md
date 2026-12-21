# How little can mocks share?

Many of the patches in UX Woz sit in code that moves pieces of a model's reply into a shared store. This page argues that most of the store can go: a model that is shown the first mock and the mock you came from draws one that fits, and a mock that does not fit is cheap to redraw. It is a review and changes no code.

How it is written: Part 1 is an essay for you, with one picture, one table of options, and no code names. It starts from the least design and adds a piece only when a failing case forces it. Part 2 is for the agent that builds. Four review agents read it first (a student, an editor, a builder who checked the claims against the code, and a last reader), and what they found is fixed here.

## Part 1: for you

### The problem

You type "a plant app" and click through four mocks. A separate call to a model draws each mock, and that call has never seen the others. For the four to look like one app, something must carry over from call to call: the row of links at the bottom (Plants, Schedule), the Monstera that is watered on Mondays, a date written as "Mon 3 June".

Today four boxes carry it. A box is a panel next to the first mock, and every call reads what is in it. Rules holds lines, such as the date format. Components holds parts, such as the row of links. Data holds tables, such as the plants. Fixer holds a tidying model's notes. The first mock, which we call Home, fills the boxes with its reply. Two background models keep writing. Filing reads each mock after you click on from it, and copies its shared parts into Components and its example data into Data. The fixer tidies the boxes after every five mocks. You edit them too.

To move things from a reply into a box, the app searches the reply's text for marks, such as the tag that opens a shared part, and the background models must answer in lines of a fixed form. I counted 144 defects in the project's history that came from prompting a model or handling its reply. 119 were fixed with a patch for one case. More than half are of three kinds:

1. A search is fooled by a reply it did not expect. In the open issue XWZ035, a click on a calendar's *today* cell opens Home, because the app turns every highlighted item of a shared part into a link.
2. A thing is copied into a box and also stays in the mock, and the two disagree. In the open issue XWZ034, you change a rule in Rules and its old wording lives on in Home.
3. A background model's answer arrives after you have moved on.

All three have one cause: the boxes are a store that models write to. So before tidying the store, I asked how much of it the mocks need.

### From nothing, one step at a time

Start with mocks that share nothing: each call gets what you typed and the names of the screens. The app worked this way at the start, and it failed. On a project of 22 screens, every screen invented its own row of links.

The least thing to add is what a human designer would ask for: two drawings, Home and the mock you were on when you clicked, both in full. The app has never sent Home with every call. I tried it today with Components, Data and both background models switched off. Three models drew 18 mocks in two projects, up to two clicks from Home. All 18 repeated Home's row of links, label for label. Where the row has a link for the screen being drawn, the model highlighted that link itself, with no code telling it to. One slip turned up: a cheap model wrote "invoice 1041" where the mock before it said 1040. The slip sat in one mock, and *Draw again* is its cure.

Two cases ask for a little more. You want to say something for the whole project, such as "amounts in euros". And Home draws better when it first writes down how a person moves around the app: without that plan Home drew no row of links, so later mocks had none to copy. So one box stays: Rules. The request for Home carries a list of possible rules, Home's first reply picks or writes four or five, and after that only you change them. The trial's Homes wrote their rules this way.

The next step would be a store of shared parts, and I do not take it. The case for it is real: change the row on Home, and twenty mocks still show the old one. A store cures that, because the row lives in one place and every mock points at it. This is the Components box, and the key-value store you suggested is its general form. But a stored part brings work with it. The app must cut the part out of a reply, paste it into each mock, and highlight the right link itself, because a shared row cannot know which mock it is on. Each of those jobs has a history of defects.

The other cure is smaller. A mock is old when Home or Rules changed after it was drawn. The app marks old mocks, and *Redraw*, a new button, sends up to five of them back with Home and Rules and asks the model to change only what disagrees, so your Edits stay. A changed rule makes Home itself old, and Home is redrawn first, so the drawing every call sees agrees with the rules. I have not tried Redraw yet. It works as an Edit does, which takes seconds and a fraction of a cent. Redrawing is cheaper than preventing.

The project began with such a store. Every reply could write named lines into it, fifteen screens brought 45 lines, and you rejected it as too complicated. Filing and the fixer came later, to keep a store clean. They are the price of a store that models write to.

One fault stays. Two mocks far apart may show one fact differently, when the fact is on neither Home nor the mocks between them. The Data box was meant for this. Yet every table that filing wrote in our recordings was copied from a drawing, and when a model saw a drawing that said 2 and a table that said 3, it followed the drawing. So I do not know that Data prevents the fault today. The wider trial below measures how often it shows without Data.

### The options side by side

| Option | What mocks share | Who writes it | What goes away | Where it breaks |
|---|---|---|---|---|
| Nothing | what you typed, the screens' names | you | all four boxes | every screen invents its own row of links |
| Two drawings, no store | Home and the mock you came from | nobody | all four boxes | no place for "amounts in euros"; Home plans no row of links |
| **One box** (my pick) | Rules, and two drawings: Home and the mock you came from | Home's reply once, then you | three boxes, both background models, shared parts | old mocks wait for a Redraw; far-apart facts can differ |
| Two boxes | Rules and Data, and the two drawings | Home's reply once, then you | two boxes, both background models, shared parts | you keep the tables by hand; not known whether Data stops far-apart facts differing |
| One store | one list of named entries, each a line or a part | Home's reply once, then you | two boxes, both background models | the cut, paste and highlight code stays; if every reply may write, it fills with noise |
| Boxes, one way in | today's boxes | Home, filing, the fixer and you, in one form | today's three forms and the copies | both background models stay, with their late answers |
| Today | four boxes | the same four, in three forms | nothing | 144 defects so far |

"Boxes, one way in" is what I proposed in the earlier versions of this page. Today Home, filing and the fixer each write to the boxes in a form of their own, and each form has its own search. One way in gives all three one form and one reader.

### The design

Each call gets five things and returns one mock. One reader takes from the reply what the app keeps.

```
   what you typed + Rules + the list of screens
   + Home's drawing + the drawing of the mock you came from
                       |
                       v
              a model draws one mock
                       |
                       v
   READER --> name, one-line summary, links, the drawing
              (from Home's first reply also: 4 or 5 rules --> Rules)
```

The reader is the HTML reader built into our server. It reads a finished reply once, tag by tag, the way a browser reads a page, so text that only looks like a mark cannot fool it. After that, nothing searches a stored reply. The reader accepts any text. What it does not recognise stays in the drawing, where you can see it, so a model's mistake stays in the one mock it drew. The list of screens fills itself: a link in a reply names the screen it opens, and the app adds that name to the list.

The three kinds of defect lose their cause, in the same order:

1. Most of the searches exist only for Components and filing, and they go. No part is shared, so no highlighted item is turned into a link (XWZ035).
2. Home's rules move to Rules and leave Home's reply, so a rule lives in one place (XWZ034).
3. No background model runs, so no answer comes late. The next mock also stops waiting up to 5 seconds for filing.

About a seventh of the app's code and of its tests goes with them.

Today's prompt opens with a design manual and a worked example of a sleep app, and models copy that example's part names into projects that have no such parts. The new prompt says only what the app does with a reply. After a few lines on the limits of a reply, it reads:

```text
The app reads three things in your HTML. Everything else is shown as you wrote it.
1. <title> and <meta name="idea">: the screen's name and its one-line summary. Neither shows.
2. data-action="@id": a click opens that screen. "@id: what it is for" adds a new screen to the list.
3. data-action="back": a click returns to the screen the person came from.

Nothing is shared between screens but what you write. So a part that belongs on every screen, such
as the row of links the first screen has, is written again on each screen, the same as there, with
the link to the screen being drawn marked.
```

Home's first request alone adds a fourth thing: the rule lines.

### Two more kinds of defect

The rest of the 144 defects are mostly of two other kinds. In the first, the prompt gained a sentence for one failed case, and some of those sentences later broke other cases. The new prompt holds no such sentence, and under any other pick I would still take them out. Your taste, such as "a way back on every screen", becomes a choice in the list Home picks its rules from, so what Home picked is in Rules for you to read and change.

In the second, code repairs a mock after it is drawn: it measures every row and makes a wide one wrap. Without the repair, a row too wide for the screen runs past its edge until you press *Draw again*. That changes how some mocks look, so I would show you pictures first.

### What you give up

You give up the Components, Data and Fixer boxes with their buttons. Your design manual leaves the prompt. An edit to a shared part no longer shows on every mock at once; old mocks are marked and you press *Redraw*. The fixer's own repairs stop. *Export project* loses its files for components and data, and the coding agent reads those from the mocks.

### What is not proven

Eighteen mocks are a small trial. I did not try the three other models we offer, a project longer than four mocks, a Redraw, or how the designs look without the manual. Terra, our default model, wrote a longer Home under the new prompt: 9.5 and 14.3 seconds, against 6.7 today. So the work begins with a wider trial, after I shorten what the request for Home asks for. If the trial fails, nothing is built and I come back to you with its numbers.

### Your decisions

| | Decision | My pick | Cost |
|---|---|---|---|
| A | What mocks share: one of the seven rows in the table above | one box | the three boxes; your design manual leaves the prompt; about $2 to save the seven examples' replies again |
| B | A wider trial first: the 7 examples with Terra, Haiku and DeepSeek, one project of 20 mocks checked for facts that disagree, and Redraw. It passes if 95 of 100 later mocks keep Home's row, Terra's Home is no slower than today, and no Redraw loses an Edit. You see the mocks side by side | yes | about $0.50 |
| C | Stop repairing a drawn mock | later, with pictures | a *Draw again* now and then |

Zel answered on 2026-12-21: **A one box, B yes, C later.** The work is issue XWZ036.

## Part 2: for the builder

This is for pick "one box", issue XWZ036. Paths are under `src/packages/`.

| Step | Do | Check |
|---|---|---|
| 0. Trial | A script, no app code: Home and four later mocks up to two clicks deep, 7 examples, 2 devices, three models, each call given Rules, the screen list, Home's HTML and the HTML of the mock clicked from. One project of 20 mocks. Old mocks redrawn through an Edit request. | decision B's pass marks; a gallery for Zel |
| 1. Read once | A new core file (server only: `frame.ts` and `tree.ts` also run in the browser) reads a finished reply with Bun's `HTMLRewriter` and stores name, summary and links on the version. Backfill at load; the cache file becomes format 7. The page uses the stored links. A recorded Home is recognised today by HTML equality: keep that working. | the 228 recorded replies give the same name, summary, rules and links as today's code; `bun run check` |
| 2. The switch | One branch, merged whole, because the request's bytes are in every cassette key: the two drawings in `drawRequest` and `editRequest`, the new prompt, everything in the list below, old mocks and Redraw, then `test:record` and `starters:record`. | `time-model.ts` on Terra first; `bun run check`; `starters:check`; the demo and the tour open; XWZ034's and XWZ035's steps |
| 3. Show as written | Remove `unspill` and `OWN_LOOK` in `core/src/frame.ts`. | pictures for Zel before the merge |

What the switch touches, by part:

| Part | Change |
|---|---|
| Engine | `prompt.ts`: the manual, the filing and visit prompts go; `SEED_RULES` gains the taste lines. `recordings.ts` stops requiring filings. `FILING_MODEL` goes. |
| Cache | `cache-boxes.ts` keeps Rules only. Each version records the Home version and the Rules state it was drawn from; a mock is old when either moved on (compare versions, since an Undo shows an older time). An old project is migrated once: each component is pasted into its mocks with its current link marked, using today's `inline`, `pasteComponents` and `markCurrent` one last time in a frozen migration file. Home's rules are taken from its first reply only, as today. |
| Server | `filing.ts`, `fixer.ts` go; in `web/src/drawing.ts` settle, filing, visits and `fileWaitMs`; in `server.ts` `/api/settle`, `/api/box` for three boxes, `/api/map?wait=1`; in `public.ts` the settle exemption and the mocks-per-$1 figures (measure again); `export.ts` and its HANDOFF text. Redraw: an Edit with a fixed sentence, Home first, at most five a press as the fixer has today. |
| Canvas | `frame.ts`: `cutParts`, `drawnParts`, `asAdopted`, `pasteComponents`, `markCurrent`, `currentAsLink`, `elementEnd` go; streaming (`finishedParts`, `extractFragment`) stays. `canvas.ts`, `bar.ts`, `address.ts`, `nav.ts`, `screens.ts`: three boxes, their addresses, the `filed()` loop. |
| Boxes and cards | `boxes.ts` keeps Rules and its shared helpers; `cards.ts`, `flip.ts` lose the boxes' Edit in words, *Apply to the mocks now*, the fixer's Undo. |
| Sharing | `share.ts` (`playerMap`), `player.ts`: no components to paste. A pin on a part that a Redraw removes is dropped, as today. |
| Data and scripts | `tour/` by hand; `make-demo-cache.ts` and its fixture; `record-starters.ts`, `mock-check.ts`, `time-model.ts`, `bench/draw.ts`, `bench/plant.ts`. |
| Specs | `spec/behavior.md` (Boxes, Export, Tour, Navigation, Sharing, The public), `spec/code-contract.md`, `spec/ui-generation.md`, `spec/public.md`, `spec/prompt-screen.md`, AGENTS.md's code map. |

The trial's prompt said "such as a bar of the main screens" where Part 1 says "the row of links the first screen has", and it kept Home's rules inside Home's reply.

The claims rest on the 28 recordings (228 replies, 56 filings), about 1,100 mocks from the model tests, the project's journals and issues, and 75 live calls for $0.19 of the $0.50 allowed.

### The first trial's texts

The 24 calls of 2026-12-21 used the texts below, through `streamModel` in core, with models `claude-haiku-5.5`, `gpt-6.1-terra-screens` and `deepseek-v4.1-flash`, on the examples `plants` (small phone) and `invoices` (laptop). Its replies are in `temp/one-box-trial/2026-12-21-first-trial.json` on Zel's Mac (git-ignored). The wider trial starts from these texts and shortens what Home is asked for until Terra's Home is as fast as today.

The system prompt:

```text
You are one of the designers drawing an app mockup, one screen at a time, for a person who typed an idea and now clicks through the screens. Each request asks for one screen.

# What happens to your reply

Your reply is the HTML of one screen and nothing else: it starts with <title>, with no <html>, <head> or <body>, no markdown fence and no words around it.

- The app shows it in a frame of the device's size, as the body of a page. A longer page scrolls inside the frame.
- Classless Pico.css is loaded, so plain semantic HTML (headings, p, small, label + input, select, button, article for a card, table, nav, details, mark, progress) is already styled. The person can switch the whole project between a clean look and a pencil sketch; both restyle plain elements, so the reply has no <style> and no classes, only a few inline styles for layout.
- Nothing else is loaded and nothing can be: no network, no images or fonts from outside, no camera, microphone, files or storage. A chart is inline SVG; a camera view is a box.
- One <script> at the end works, once the screen is complete.
- The person watches the screen appear as you write it, and a reply that takes over 20 seconds is thrown away. So a reply is at most about 2,500 characters: minimal markup, no comments, 2 to 4 items in a list.

The app reads three things in your HTML. Everything else is shown as you wrote it.

1. <title> and <meta name="idea" content="...">, first in the reply: the screen's name on the canvas (1 to 4 words) and one sentence on this design's idea. Neither shows in the screen.
2. data-action="@id" on a control: a click opens the screen with that ID. For a screen the list does not have, write data-action="@id: what that screen is for"; the app adds it to the list, and it is drawn when first clicked. One ID is one drawing: every control with the same ID opens the same screen with the same content.
3. data-action="back": a click returns to the screen the person came from.

A control with no data-action opens no screen.

# What you are given

- The idea the person typed, and the device.
- The screens so far: each has an ID and one line that says what it is for. A line "a -> b" says a control on a opens b.
- The first screen in full, and the screen the click came from in full. The first screen's <meta name="rule"> lines are the project's rules: every screen keeps to them.

Nothing is shared between screens but what you write. So a part that belongs on every screen, such as a bar of the main screens, is written again on each screen, the same as the first screen has it, with the link to the screen being drawn marked (aria-current="page"). Names, words and example data stay as the screens you are given have them.

A wrong screen costs the person one click on Draw again, so when unsure draw the simple thing.
```

The request for Home: `App: <what the person typed>`, `Device: <the device's line>.`, `Screens: (none yet)`, then:

```text
Draw this screen: home: the first screen

This is the project's first screen. After the idea, write four or five rules as <meta name="rule" content="short-id: the rule">, each one sentence of at most 120 characters. Every later screen is given this screen in full and is drawn to its rules, this one too. Below are common choices, grouped by decision, as a seed: for the decisions that matter in this app take the choice that fits, or write your own.
```

After it came today's seed list (`SEED_RULES` in `core/src/prompt.ts`, from "Moving around" on), with two lines added: "Every screen except the first has a way back near its top." under Moving around, and "On a laptop or a monitor, parts sit side by side and a field is no wider than what goes in it." under A screen.

The request for a later mock:

```text
App: <what the person typed>
Device: <the device's line>.

Screens, the first screen first (id: what it is for):
home: <Home's idea>
<id>: <the line its link gave it>

Lines (a control on the first screen opens the second):
home -> <id>

The first screen, home, in full:
<Home's HTML>

The screen the click came from, <id>:        (left out when the click came from Home)
<its HTML>

Draw this screen: <id>: <its line>
The click came from "<the control's label>" on <id>.
```

What it measured: on all 18 later mocks the `<nav>` had Home's items in Home's order with Home's labels; on the 6 mocks whose screen has an item in the row, that item alone carried `aria-current`; where Home's own item was plain text, later mocks made it a link to `@home` or `back`. Later mocks took 1.6 to 3.1 s on Haiku and DeepSeek and 4.5 to 11.4 s on Terra. The slow one was a form of 3,332 characters.
