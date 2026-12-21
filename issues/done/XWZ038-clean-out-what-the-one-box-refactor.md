---
type: feature
status: done
priority: mid
created: 2026-12-21
closed: 2026-12-21
---
# XWZ038 Clean out what the one-box refactor left behind

After XWZ036 the code is about 22,500 lines. A survey found about 3,800 lines to remove: the design benchmark and the unused OpenAI client (3,400), the migration from before format 8 (330), and small leftovers of the removed boxes.

**Zel's decision (2026-12-21): cut everything below, A to C now.** Step 1 is one change, one builder plus a critic. The migration (D) goes in two steps, because a person's saved file converts only when they next open it.

## Step 1: cut the leftovers (one change)

### Safe, no behaviour change (about 90 lines)

- [x] `filings?` in `core/src/recordings.ts:30`: no recording has it. Its test and the line in `spec/public.md`.
- [x] The `natural` flag in `core/src/frame.ts` (about 25 lines): only the gone Components box asked for it; no caller sets it.
- [x] `rulesBefore` (`generate.ts`) and `screensOf` (`people.ts`): only tests use them.
- [x] AGENTS.md's Parts table still names `filing`, `fixer` and a `fixer` test, and misses `migration`, `reader`, `mock-check`.
- [x] Six tests that only check `/api/settle` answers 404.
- [x] Spec sentences that tell what went instead of what is (`behavior.md`, `ui-generation.md`, `code-contract.md`, about 12 lines).
- [x] `src/scripts/one-box-trial.ts` (502 lines): XWZ036's trial is over. Its result stays in the issue and git.

### Decided by Zel

- [x] **A. The design benchmark** (`src/scripts/bench/`, 2,400 lines, 5 test files, 1,000 lines, plus about 20 lines threaded through `providers`, `generate`, `server`, `drawing`). It is how a model was picked. Git and [the benchmark plan](process/plans/2026-12-08-design-benchmark.md) keep it. *Recommend: cut. Bring it back from git the day a model is chosen again.*
- [x] **B. The OpenAI client "kept as an archive"** (`providers.ts`, its fields in `models.ts`, a test; about 75 lines). No model uses it. *Recommend: cut, together with A, since its test runs through the bench.*
- [x] **C. One box in code too.** The code still has a type, lists and paths for many boxes and the bar's fitting of several (about 50 lines). *Recommend: yes, but on its own, since `gone` is in the saved file.*
- [x] **The migration, part 1: convert every saved file now.** At server start, a one-time pass converts every saved file in the data folder (the owner's file and every `users/*.json`) to format 8 and saves it. Back up first (`src/scripts/backup.sh`), deploy, then pull a fresh backup and check that every file in it says format 8.

## Step 2: remove the migration (after step 1 is live and checked)

- [x] **D. The migration from before format 8** (`migration.ts` and its test, `fromFormat5` in `cache.ts`, `by: 'fixer'` in `cache.ts` and `flip.ts`, `'fixer'` in `Mark`, the retired `gpt-6.1-terra` label, and step 1's start-up pass; about 330 lines). A file older than format 8 is then refused at load with a clear line in the log, not half read.

## Where the removed parts live (in steps 1 and 2)

- [x] README.md gets a short section, *Removed, kept in Git*, one line each: what it was, the last commit that still has it, and the command to get it back, such as `git checkout <commit> -- src/scripts/bench src/tests/bench*.test.ts` for the whole benchmark, or `git show <commit>:src/packages/core/src/providers.ts` to read the OpenAI client. Three lines: the design benchmark (with [its plan](process/plans/2026-12-08-design-benchmark.md)), the OpenAI client, and the migration from before format 8 (needed only to open a backup older than step 1). Use the commit just before each cut; today's main, 52dc26e, still has all three.
- [x] AGENTS.md's code map points to that section in one line.

Kept, and why: `time-model.ts` (used today to time Terra), `backup.sh`, `mock-check.ts`, `touch-check.ts`, `record-starters.ts` (all in use); the cassettes (2 files, nothing stale); the CSS (120 lines under its cap, nothing left of the removed boxes); the stored name `'filing'` for "Home picked the rule" (renaming it changes saved data for nothing).

## Thread
- 2026-12-21 Claude: resolved. steps 1 and 2 live
- 2026-12-21 Claude: steps 1 and 2 live. Step 1 converted 17 live files to format 8 at start (logged); a fresh backup showed all 17 at 8. Step 2 removed the migration: an older file is now moved aside with one log line. Kept on a critic's find: 11 live versions and one rule carry `by: 'fixer'`, so History still says *Fixer:* for them. Also gone: `screenIdea`, `screenRules`. README *Removed, kept in Git* names 52dc26e (benchmark, OpenAI client) and 9a0ff64 (migration).
- 2026-12-21 Claude: Zel cut all of A to C; the migration goes in two steps (convert every saved file, then remove the code); README to say how to get the removed parts back from Git. The tests got their own issue, XWZ039.
- 2026-12-21 Zeljko: I also suspect 516 tests are too much for the simplified app?
- 2026-12-21 Claude: filed at Zel's request from a read-only survey of the repo after XWZ036.
