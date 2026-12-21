---
type: feature
status: done
priority: high
created: 2026-12-21
closed: 2026-12-21
---
# XWZ036 One box: mocks share Rules and two drawings

Every call that draws a mock gets Rules, the list of screens, Home's drawing and the drawing of the mock you came from. The Components, Data and Fixer boxes go, and so do filing and the fixer. The why and the build order are in [the architecture review](process/plans/2026-12-21-architecture-review.md).

Zel's answers on 2026-12-21: **A one box, B yes, C later.** C (stop repairing a drawn mock) is not part of this issue.

Closes XWZ034 (an edited rule lives on in Home) and XWZ035 (a click on a calendar's *today* cell opens Home).

## Steps

- [x] 0. The wider trial, about $0.50 of live calls, no app code. It passes if 95 of 100 later mocks keep Home's row of links, Terra's Home is no slower than today, and no Redraw loses an Edit. Zel looks at the gallery before step 2 starts.
- [x] 1. Read once: a finished reply is read by the server's HTML reader, and name, summary and links are stored on the version.
- [x] 2. The switch, on one branch: the two drawings in every request, the new prompt, the three boxes and both background models removed, old mocks marked, *Redraw*, old projects migrated, examples saved again.

If the trial fails, nothing is built and Zel gets its numbers.

## Step 2: how it is built (Claude, 2026-12-21)

**The texts** are those of the trial's "final" variant in `src/scripts/one-box-trial.ts` (`SYSTEM_FINAL`, `HOME_TIGHT`, `SEED`, `REDRAW`, the later and Edit requests): the system prompt says what the app does with a reply; a request gives the screen list, its lines, Rules as a list of their own, Home's HTML without its rule tags, the HTML of the mock clicked from, then the job. Home's first request asks for four short rules and a screen of about 1,200 characters. A paragraph asks each screen to link on to new screens. On a few live calls (6 projects, 3 models) later mocks kept Home's row 22 of 23 times and linked to new screens 8 times in 23, against 3 in 17 before. `ALTERNATIVE_REQUEST` stays for Another; `AI_LINE` goes.

**Rules** are taken from Home's first reply, as today, and leave Home's stored HTML. Only the user changes them after that. Rules has Add rule, History and Info; its Edit in words went to the fixer, so it goes.

**Old mocks.** Each version records the Home version and the Rules state it was drawn from. A mock is old when Home's showing version or Rules has moved on since (compared by version, since an Undo shows an older time); Home is old when Rules moved on. Rules says *N mocks were drawn before Home or Rules last changed.* with **Redraw old mocks**, in the place of *Apply to the mocks now*. A press redraws Home first if it is old, then up to five old mocks, each as an Edit with the fixed sentence. An old mock's Info says so.

**Old projects** become format 8 once: each component is pasted into the versions that paste it, its current item marked, by a frozen copy of today's code; components, data and the fixer's notes are dropped. Their mocks are not marked old.

**Order.** 2a: two builders at once, one removing filing, the fixer, settle and the three boxes from core and the server (with the migration), one removing them from the page. 2b: the new texts, old mocks and Redraw. 2c, beside 2b: the tour, the demo project, the scripts, the specs. Then the cassettes and the examples are recorded again, `starters:check`, `touch:check`, `time-model.ts` on Terra.

## Thread
- 2026-12-21 Claude: resolved. Steps 0 to 2 shipped: one box (Rules), Home's and the clicked-from mock's HTML in every request, Redraw old mocks, format 8; live since c7f9eed.
- 2026-12-21 Claude: step 2 built on branch `xwz036-switch` (2a removal, 2b texts and Redraw, 2c tour and scripts), a critic on each, its findings fixed. Examples recorded again ($1.35, 312 designs, `starters:check` PASS), touch check PASS, Terra timed: 24 live mocks, median 5.9 s, none past 20 s, $0.004 a mock. A live Redraw gave two mocks Home's new row. 516 tests green. Not merged: it changes the stored file to format 8.
- 2026-12-21 Claude: step 1 back on Bun's HTMLRewriter (Zel), reading a reply as a browser does; links written in a mock's script still count. A second critic found nothing blocking; its five gaps are fixed. Branch `worktree-agent-a80e7d08c32342f7b` at 1d5f1ce, 581 tests green, not merged.
- 2026-12-21 Claude: trial run ($0.49, 220 calls; `src/scripts/one-box-trial.ts`). Row kept 110 of 114 later mocks (96.5%; 3 Terra projects chose a hub with no row and are left out; the 4 misses are Haiku's). Terra's Home with a shorter request: median 6.9 s against 6.7 s before; today's prompt took 10.7 s in the same hour. Redraw kept 5 of 5 Edits. In the 20-mock project 4 facts disagree between sibling mocks (doctors, who waits, rooms). Later mocks seldom add new screens. Gallery and result in `temp/one-box-trial/` on Zel's Mac. Step 1 built on branch `worktree-agent-a80e7d08c32342f7b`, critic's six findings fixed there (576 tests green). To find exactly what today's searches find, the reader runs those searches once instead of HTMLRewriter: Zel to say whether that is right. Not merged, it changes the cache file to format 7.
- 2026-12-21 Claude: filed from the review after Zel's answers.
