---
type: feature
status: done
priority: mid
created: 2026-12-11
closed: 2026-12-11
---
# XWZ007 In a list only the first row is blue; the fixer's notes say what it asked for

Two changes. **1. Rows:** in a list, only the first row opens a mock, and that mock shows that row; the other rows stay black. Buttons that lead to different things each get a link of their own, or only one of them is blue. **2. The fixer:** its notes say what it asked for, not that it is done.

Seen by: Designer, Founder.

## Why

- *View patient record* on Jordan Lee opened Maya Chen. *Choose bath* opened *Book a full groom*. The groomer picked was Marko, the Review mock said Ana.
- This is the Figma and Balsamiq norm: one detail mock with one sample record. What was wrong is that every row looked clickable. Blue already means *opens another mock*, so only the row that matches should be blue.
- The fixer wrote *each service must open the matching booking* and UXWoz showed it as a change made. Bath still opened Full groom.

## The fixer: the cause

1. The fixer answers with a to-do list in one reply: a rule, *redraw Booking: pass the chosen service*, a note.
2. UXWoz shows the list as *made 5 changes*.
3. Only then another model redraws Booking from that one sentence. Nobody checks the result.
4. Here the job was impossible: three buttons shared one link, so there is one Booking mock and it cannot know which button was pressed.

Change 1 removes this case. What stays is the wording of the notes.

## Not doing

Variables passed from mock to mock (Zel's option B). Two mocks drawn by separate calls must agree on field names, records differ in shape and not only in text, and History, the player, Export and the fixer would all have to know about them. Too fragile for the models in use.

## Cost

The prompt changes: `bun run test:record` (a few cents) and `bun run starters:record` ($2).

![Clicked Jordan, got Maya](pics/XWZ007-a.png)
*Clicked Jordan, got Maya*

![Choose bath, after the fixer](pics/XWZ007-b.png)
*Choose bath, after the fixer*

![Fixed: in the clinic list only the first patient (Maya Chen) is blue](pics/XWZ007-fixed.png)
*Fixed: in the clinic list only the first patient (Maya Chen) is blue*

## Thread
- 2026-12-11 Claude: resolved. Only the first row of a list opens a mock; the fixer's notes say what it asked
- 2026-12-11 Claude: verified on the live site: in the Clinic front desk example only Maya Chen is blue, the other patients black; in two live draws (todo, uptime monitor) only the first row is blue. The fixer's note after *Apply to the mocks now* reads *redrew home, asked: Apply dark backgrounds and light text…*: it says what it asked.
- 2026-12-11 Claude: rewritten after talking with Zel. Was a high bug, *the choice is not carried to the next mock*; now option A (first row blue) plus the fixer's wording, mid.
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
