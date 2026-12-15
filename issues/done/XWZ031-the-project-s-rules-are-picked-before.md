---
type: feature
status: done
priority: high
created: 2026-12-14
closed: 2026-12-15
---
# XWZ031 The project's rules are picked before Home is drawn

## The problem

Mocks show a screen's content but not the app around it. After XWZ028 no mock has a navigation bar: a second screen often has only *Back*. Nobody decides, once for the project, how a person moves around in the app, so each mock decides alone.

![A phone mock today](pics/XWZ031-a.jpg)
*Plant care on Large phone, live: links in the page, no navigation of the app*

## The solution

A designer writes a few house rules before the first screen. UXWoz does the same.

1. **Home's call gets a seed list of rules** (below). Only the first screen's call gets it: that is where the main things are decided.
2. **The model picks four or five, or writes its own,** then draws Home so that it keeps them.
3. **The picked rules go into the Rules box.** You can read, change and delete them. Every later mock gets them, as today.
4. **A shared part a rule asks for is drawn, not left as a hole.** If Home uses a navigation bar on every screen, the bar exists as a component after Home. (In the try Haiku picked a bottom bar and left an empty place for it.)
5. **Filing stays** for Components, Data and every later mock. For rules it only adds what the picked ones do not cover.
6. **The fixer does not get the seed list.** It gets the picked rules, as today.
7. **A part glued to the window works in every mock** (taken over from XWZ029): it keeps the mock's side space, and the page keeps room for it, so the first and last rows can be scrolled into view. One rule in the page we wrap around every mock, for a bar at the top or bottom and for a floating button alike.

No wording per screen size anywhere in the prompt. A seed rule may name a device, because the model chooses it.

## The seed list

A seed of ideas, grouped by decision. The model takes the choice that fits, for the decisions that matter in this app.

**Moving around**
- The main screens are in one bar on every screen, the current one marked.
- The main screens are buttons along the bottom of every screen, as phone apps have.
- A menu bar along the top holds the commands, as desktop apps have.
- The first screen is the hub; every other screen has a way back to it.
- Screens follow one another as steps; each shows Back and which step it is.

**A screen**
- Each screen has one main button; everything else is quieter.
- Each screen starts with its title, under the navigation.

**Lists**
- Lists are rows with the key fact at the end; a row opens its item.
- Lists are cards with a picture or a number first.
- Many records are a table; a row opens its item.
- A list with nothing in it says what to do next.

**Forms**
- A form asks only what it needs now, five fields at most.
- Saving goes back to where the person came from and shows what changed.

**Words**
- Short everyday words; a button says what it does ("Book repair", not "Submit").
- A state (late, done, waiting) is always a word, never a colour alone.
- Dates, money and units are written one way everywhere.

The words Home's request used in the try, before the list:

> This is the project's first screen. Before you draw it, settle the project's rules: what every screen of this app keeps to. Below are common choices, grouped by decision. They are a seed of ideas: for the decisions that matter in this app take the choice that fits, or write your own rule. Four or five rules in all. Write each on its own line before the screen, as "rule short-id: the rule", then draw this screen so that it keeps them.

## What the tries showed

Two tries on live calls, nothing built, 13 cents in all. Projects: a bike repair shop, a school library, a runners' habit tracker.

- **One sentence in the prompt** (*Draw the whole app... include the navigation the app would have...*), default model, 12 mocks: a top bar on Laptop in 3 of 3 projects, on Small phone in 1 of 3. Not enough.
- **The seed list**, three models, 26 mocks:

| Model | Size | Navigation rule picked | Next screens keep it |
|---|---|---|---|
| gpt-6.1-terra-screens (default) | Laptop, 3 projects | a top bar, the current screen marked | 6 of 6 |
| gpt-6.1-terra-screens | Small phone, 3 projects | Home is the hub | 6 of 6 have Back or Home |
| gpt-6.2-sol | Small phone, 2 projects | Home is the hub | 2 of 2 have Back |
| claude-haiku-5.5 | Small phone, 2 projects | buttons along the bottom | an empty place for a bar nobody drew |

Every Home came with exactly five rules in the asked form. Open after the tries: the two GPT models pick *Home is the hub* on a phone, so their phone mocks still have no bar; and the picks besides navigation are much the same in every project. Both were read from the mocks' code, not from pictures.

## Build

1. Home's request with the seed list; the rule lines of its reply read and stored in the Rules box; point 4's shared part.
2. Filing's share of the rules (point 5).
3. The glued-part rule (point 7), in `core/src/frame.ts`, with tests: a bar at the bottom, one at the top, a floating button, a mock with none.
4. Tests and the spec's sentences; the prompt's copy in `spec/prompt-screen.md`.
5. Try on a few live calls again, with all three models on phone and Laptop, and look at the mocks as pictures.
6. Only then one re-recording of the tests' recordings and the 28 examples (about $1).

## Verified live (91fb7d6)

![Plant care on Small phone with its Rules box](pics/XWZ031-b.png)
*Plant care example on Small phone: Home and the five rules it picked, no rule text in the mock*

![Bakery orders on Laptop](pics/XWZ031-c.png)
*A typed project on Laptop: Home with the top bar it picked (Today's orders, Customers, New order)*

![History of Rules](pics/XWZ031-d.png)
*The Rules box's History after a phone Home: one change, Home picked the rules*

## Thread
- 2026-12-15 Claude: resolved. Verified live: Home picks 4 to 5 rules into Rules, the bar becomes a component, later mocks keep it, and no rule text shows in a mock.
- 2026-12-15 Claude (verifier): checked live as a fresh visitor, 3 cents. Dog walking (Small phone) and bakery orders (Laptop) each got 5 rules, History *Home picked the rules*, the bar as a component at once; no rule text in a mock, also not while drawing. Laptop's next 2 mocks kept the top bar; on the phone My walks kept it, the walker's profile has only Back. One Undo took all 5 back. Changing and deleting a rule, deleting the component (nothing left in its place) and a fixer visit (notes name the picked rules only) worked. Examples: Plant care phone has a bottom bar in the page flow, Clinic Laptop a top bar. No glued part in any mock or recording.
- 2026-12-15 Claude: rewritten as one plan after Zel's decision: the problem, the solution, the seed list, what the two tries showed, the build steps.
- 2026-12-15 Claude: the seed-rules plan written in; tried on 26 live mocks with three models, result above. Nothing built.
- 2026-12-15 Claude: XWZ029's fix added as a part of this issue; the sentence tried on 12 live mocks, result above. Nothing built.
- 2026-12-15 Claude: options replaced by Zel's decision: one generic sentence about the whole app with its navigation. Draft wording above; not built.
- 2026-12-14 Claude (verifier): picture added of how a phone mock navigates now (live, plant care, Large phone).
- 2026-12-14 Claude: filed after XWZ028's re-recording. The counts are the builder's (`scratchpad/bars.py`); I confirmed that no recording has anything pinned now.
