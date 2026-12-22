---
type: decision
status: done
priority: mid
created: 2026-12-22
picked: C
closed: 2026-12-22
---
# XWZ049 Export leaves out mocks that nobody opened

Export the Recipe box after opening Home and Shopping, and the zip has only those two. *Recipes*, *Planner*, *Lemon pasta* and *Bean tacos* are missing, and their buttons do nothing in the exported pages.

It is on purpose: Export takes what is drawn, and a mock is drawn the first time someone opens it. The README in the zip lists the rest under *Not drawn yet*, but the app says nothing before or after. So it looks broken.

In an example it is stranger still: the four missing mocks are already recorded, so drawing them is free.

## The catch: "all" keeps growing

A new mock often brings links to more mocks. It is told which mocks the project has and links to those where it can, so a project does stop growing. In the trial of 2026-12-21 one stopped at 9 mocks and one at 6. After that the instructions were changed to ask for more new links, so today it stops later; how much later is not measured. In the 28 recorded examples:

| | Mocks | Cost |
|---|---|---|
| Linked from Home | 3 to 6, usually 5 | free in an example, all recorded |
| Linked from those, and new | 1 to 17, usually 5 | about 1 cent each, almost none recorded |
| Linked from *those* | not known, nobody has drawn them | the same |

So whatever we choose draws **one round**: the mocks the project links to now. A mock takes about 7 seconds, one at a time, so a round is about half a minute.

## Options

### A: Ask, with "Draw them" as the main button

![4 mocks are not drawn yet: draw them, then export, or export only the 2 drawn](pics/XWZ049-a.jpg)

It asks only when something is missing; otherwise Export downloads at once, as today.

- It names the missing mocks and says how long it takes and what it costs: *free* for recorded ones, else *about 4 cents of your credit*.
- **Draw them, then export**: the mocks appear on the canvas one by one, with *Drawing 2 of 4*, and then the zip downloads. The person can stop it.
- If a mock fails or the credit runs out, it says so and offers to export what is there.
- After the download, the hint gives the count: *6 mocks. 2 more are linked but not drawn.*

### B: Always draw them, then export, without asking
One press and a fuller zip. But it spends the person's credit without a word, and someone who wants just the mocks they made waits for others they never asked for.

### C: Leave the rest to the agent, and say so (recommended)
The zip is for a coding or design agent, and it already tells the agent what to do: the README lists each missing mock, what it is for and which buttons lead to it, and says *Design them in the style of the rest.* The rules are in the zip too. Only the person is not told. So:

- **The hint after the download says it**: *Saved recipe-box.zip: 2 mocks. 4 more are linked but not drawn, and your agent is told to design them in the same style. To decide how they look, open them first.*
- **A button to a missing mock says so in the exported pages**: *Planner is not drawn yet*, instead of doing nothing.

No question, no waiting, no cost. What you give up: the agent decides how those mocks look, and you see them only in its result.

## Done means (C)
- Tests: the hint counts the drawn and the missing mocks, and says nothing of missing ones when there are none; a button to a missing mock names it in the exported page.
- *Export* in `spec/behavior.md` and the line on such buttons in `HANDOFF.md` updated.

## Done means (A)
- Tests: nothing missing downloads at once; with some missing it asks; *Draw them* draws one round and no more; a failure still lets you export; recorded mocks cost nothing.
- The Recipe box, large phone, Home and Shopping open: *Draw them* gives a zip with 6 mocks, and *Planner* in the exported Home opens.
- *Export* in `spec/behavior.md` rewritten. It can reuse the way *Redraw old mocks* works through a list.

## Thread
- 2026-12-22 Claude: resolved. live since 2026-12-22, 17:02, and checked on app.uxwoz.com.
- 2026-12-22 Claude: built, checked and merged; goes live with the next push.
- 2026-12-22 Zel: picked C.
- 2026-12-22 Claude: agreed, C is now the recommendation, not A. It lacked only a word to the person.
- 2026-12-22 Zel: the README tells the agent to design the missing mocks in the style of the rest; maybe that is the right solution.
- 2026-12-22 Claude: reproduced with the same example and the same two mocks. The picture is the real page with the dialog added for the picture only.
- 2026-12-22 Zel: exported the recipes app and got only two mocks. Ask the person, or draw all of them and then export?
