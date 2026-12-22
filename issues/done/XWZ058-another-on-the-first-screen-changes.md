---
type: bug
status: done
priority: mid
created: 2026-12-22
closed: 2026-12-22
---
# XWZ058 Another on the first screen changes the facts

Press *Another* on the first screen and the new design can disagree with the mocks behind it. In Plant care on a small phone, design 1 says Monstera needs water *today*; design 2 says *tomorrow*, and swaps the days of the other two plants. Schedule and the plant's page still say *today*.

![First design, second design, Schedule](pics/XWZ058-a.png)

## Why

*Another* on Home does not show the model the design it replaces, so names, dates and sums are made up again. The mocks behind it were drawn from the first design.

It is not one recording: in all four older Plant care recordings the two first screens disagree as well. The other examples are not checked yet.

## Fix (not decided)

Give *Another* on Home the facts of the design it replaces, and ask for another layout only. That changes the prompt, so it is tried on a few live calls first. The examples show it only after they are recorded again.

## Thread
- 2026-12-22 Claude: resolved. live. Another gets the design it replaces, on every mock, and keeps its names, dates, amounts and links; Home and the rules win where it disagrees. 13 of 13 tries kept the facts in a new layout; an old mock took Home's new day 4 of 4 times. The examples show it once they are recorded (XWZ042).
- 2026-12-22 Claude: found by the junior designer in XWZ042.
