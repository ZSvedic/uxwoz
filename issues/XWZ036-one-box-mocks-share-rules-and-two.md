---
type: feature
status: todo
priority: high
created: 2026-12-21
---
# XWZ036 One box: mocks share Rules and two drawings

Every call that draws a mock gets Rules, the list of screens, Home's drawing and the drawing of the mock you came from. The Components, Data and Fixer boxes go, and so do filing and the fixer. The why and the build order are in [the architecture review](process/plans/2026-12-21-architecture-review.md).

Zel's answers on 2026-12-21: **A one box, B yes, C later.** C (stop repairing a drawn mock) is not part of this issue.

Closes XWZ034 (an edited rule lives on in Home) and XWZ035 (a click on a calendar's *today* cell opens Home).

## Steps

- [ ] 0. The wider trial, about $0.50 of live calls, no app code. It passes if 95 of 100 later mocks keep Home's row of links, Terra's Home is no slower than today, and no Redraw loses an Edit. Zel looks at the gallery before step 2 starts.
- [ ] 1. Read once: a finished reply is read by the server's HTML reader, and name, summary and links are stored on the version.
- [ ] 2. The switch, on one branch: the two drawings in every request, the new prompt, the three boxes and both background models removed, old mocks marked, *Redraw*, old projects migrated, examples saved again.

If the trial fails, nothing is built and Zel gets its numbers.

## Thread
- 2026-12-21 Claude: filed from the review after Zel's answers.
