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

- [x] 0. The wider trial, about $0.50 of live calls, no app code. It passes if 95 of 100 later mocks keep Home's row of links, Terra's Home is no slower than today, and no Redraw loses an Edit. Zel looks at the gallery before step 2 starts.
- [ ] 1. Read once: a finished reply is read by the server's HTML reader, and name, summary and links are stored on the version.
- [ ] 2. The switch, on one branch: the two drawings in every request, the new prompt, the three boxes and both background models removed, old mocks marked, *Redraw*, old projects migrated, examples saved again.

If the trial fails, nothing is built and Zel gets its numbers.

## Thread
- 2026-12-21 Claude: step 1 back on Bun's HTMLRewriter (Zel), reading a reply as a browser does; links written in a mock's script still count. A second critic found nothing blocking; its five gaps are fixed. Branch `worktree-agent-a80e7d08c32342f7b` at 1d5f1ce, 581 tests green, not merged.
- 2026-12-21 Claude: trial run ($0.49, 220 calls; `src/scripts/one-box-trial.ts`). Row kept 110 of 114 later mocks (96.5%; 3 Terra projects chose a hub with no row and are left out; the 4 misses are Haiku's). Terra's Home with a shorter request: median 6.9 s against 6.7 s before; today's prompt took 10.7 s in the same hour. Redraw kept 5 of 5 Edits. In the 20-mock project 4 facts disagree between sibling mocks (doctors, who waits, rooms). Later mocks seldom add new screens. Gallery and result in `temp/one-box-trial/` on Zel's Mac. Step 1 built on branch `worktree-agent-a80e7d08c32342f7b`, critic's six findings fixed there (576 tests green). To find exactly what today's searches find, the reader runs those searches once instead of HTMLRewriter: Zel to say whether that is right. Not merged, it changes the cache file to format 7.
- 2026-12-21 Claude: filed from the review after Zel's answers.
