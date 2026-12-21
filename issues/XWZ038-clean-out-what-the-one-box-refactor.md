---
type: feature
status: needs-human
priority: mid
created: 2026-12-21
---
# XWZ038 Clean out what the one-box refactor left behind

After XWZ036 the code is about 22,500 lines. A survey found about 3,500 removable, but 3,400 of them are two things only you can decide on: the design benchmark and the unused OpenAI client. The rest is small leftovers, safe to delete now. Tests are not the slow part: 516 tests run in 3 s.

**Tick the boxes under "Your call" for what should go**, then move this to Todo. The "Safe now" list is done by one builder plus a critic, in one change.

## Safe now (about 90 lines, no behaviour change)

- [ ] `filings?` in `core/src/recordings.ts:30`: no recording has it. Its test and the line in `spec/public.md`.
- [ ] The `natural` flag in `core/src/frame.ts` (about 25 lines): only the gone Components box asked for it; no caller sets it.
- [ ] `rulesBefore` (`generate.ts`) and `screensOf` (`people.ts`): only tests use them.
- [ ] AGENTS.md's Parts table still names `filing`, `fixer` and a `fixer` test, and misses `migration`, `reader`, `mock-check`.
- [ ] Six tests that only check `/api/settle` answers 404.
- [ ] Spec sentences that tell what went instead of what is (`behavior.md`, `ui-generation.md`, `code-contract.md`, about 12 lines).
- [ ] `src/scripts/one-box-trial.ts` (502 lines): XWZ036's trial is over. Its result stays in the issue and git.

## Your call

- [ ] **A. The design benchmark** (`src/scripts/bench/`, 2,400 lines, 5 test files, 1,000 lines, plus about 20 lines threaded through `providers`, `generate`, `server`, `drawing`). It is how a model was picked. Git and [the benchmark plan](process/plans/2026-12-08-design-benchmark.md) keep it. *Recommend: cut. Bring it back from git the day a model is chosen again.*
- [ ] **B. The OpenAI client "kept as an archive"** (`providers.ts`, its fields in `models.ts`, a test; about 75 lines). No model uses it. *Recommend: cut, together with A, since its test runs through the bench.*
- [ ] **C. One box in code too.** The code still has a type, lists and paths for many boxes and the bar's fitting of several (about 50 lines). *Recommend: yes, but on its own, since `gone` is in the saved file.*
- [ ] **D. The migration from before format 8** (`migration.ts` and its test, about 330 lines). It can go only when every saved file is on format 8: a person's file converts when they next open it. *Recommend: later. First a one-time script converts every file on the live volume and in backups; then cut.*

Kept, and why: `time-model.ts` (used today to time Terra), `backup.sh`, `mock-check.ts`, `touch-check.ts`, `record-starters.ts` (all in use); the cassettes (2 files, nothing stale); the CSS (120 lines under its cap, nothing left of the removed boxes); the stored name `'filing'` for "Home picked the rule" (renaming it changes saved data for nothing).

## Thread
- 2026-12-21 Claude: filed at Zel's request from a read-only survey of the repo after XWZ036.
