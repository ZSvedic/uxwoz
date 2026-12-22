---
type: bug
status: done
priority: mid
created: 2026-12-22
closed: 2026-12-22
---
# XWZ060 Mocks opened from one screen make up their own numbers

Two mocks opened from the same screen can disagree. In Split a bill on a laptop, *Friday dinner* gives Alex $24 to pay ($12 pizza, $12 salad); *Summary* says Alex owes $28.

![Friday dinner and Summary](pics/XWZ060-a.png)

Also in Recipe box: the shopping list asks for things that no planned meal needs (small phone, large phone, laptop). And in Daily word puzzle on a monitor: the last result took 3:24, but the puzzle lasts 3:00.

## Why

A new mock is drawn from the first screen and the mock clicked from. It does not see the other mocks, only their one-line purpose. So each makes up what the first screen does not say.

## Options

### A: Live with it

These are sketches. A visitor must open both mocks and do the sum to notice. **Recommended for now.**

### B: Show the model the other mocks too

Every draw gets the text of the mocks already drawn. It costs more on each draw, and more as a project grows; it needs a prompt change and live tries.

## Thread
- 2026-12-22 Claude: resolved. Picked A: Zel accepted it as it is, with XWZ042's table.
- 2026-12-22 Claude: found in XWZ042's review, in 5 of the 28 files.
