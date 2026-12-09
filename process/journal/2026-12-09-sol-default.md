# GPT-6.2 Sol as the default: built, not released

## Overview

**Later the same day** you chose GPT-6.1 Terra as the default and five models, and that was
released: [Terra as the default](2026-12-09-terra-default.md). What follows is the morning's record.

The plan of [2026-12-09](../plans/2026-12-09-sol-default-and-clean.md) is built on `design-bench`
up to the merge. It is **not merged to main and not pushed**: on the morning of 9 December GPT-6.2
Sol drew twice as slowly as in the benchmark, and the release waits for your choice.

- **Sol's speed today**, alone, 24 mocks a run, through the app's own call:

  | When | Median | Slowest tenth from | Past 20 s | First stroke |
  |---|---:|---:|---:|---:|
  | Benchmark, 8 Dec 18:23 | 6.2 s | 8.7 s | 0 of 42 | 0.8 s |
  | 9 Dec 10:51 | 12.4 s | 17.9 s | 0 of 24 | 4.4 s |
  | 9 Dec 11:03 | 14.7 s | 18.3 s | 1 of 24 | 6.1 s |
  | 9 Dec 11:14 | 14.0 s | 17.3 s | 6 of 24 | 5.8 s |

  Claude Sonnet 5.5 at 10:57: 3.8 s, slowest 6.2 s, first stroke 0.6 s, as in the benchmark.
  Gemini 4 Hydrogen at 11:00: 9.0 s, 2 of 18 past 20 s.
- **It is the provider, not our call.** The request is the benchmark's `sol62` row byte for byte
  (low thinking, OpenAI only, 16,000 tokens, no speed tier). OpenRouter names OpenAI as the provider.
  Without the new Back line Sol is as slow. The replies hold almost no thinking tokens: the wait is
  before and between the tokens. At 10:30 the same call still had its first stroke after 0.8 s.
- **Your choice**: wait and time it again (`bun --env-file=../.env scripts/time-model.ts`, 15 cents);
  a longer limit than 20 s; or another default. The gate I held: a median under 10 s and at most 1
  mock in 20 past 20 s. The third run missed both by far.
- **Still open before a release**: 9 of the 28 examples are not recorded (8 passed 20 s on their
  heaviest screen, 1 hit the storage fault fixed below), and the 19 new ones replay at today's slow
  pace. Record all 28 again when Sol is fast: `bun run starters:record`, about $2.
- **Done and green**: `bun run check` (483 tests, the typecheck), `touch:check` PASS, the looks with
  live calls, the new code on a copy of the live backup.
- **Spent**: $2.9 of model calls (OpenRouter $2.66, Terra about 20 cents).

## Log

### What is built

- **Models.** The chooser offers GPT-6.2 Sol (default), Gemini 4 Hydrogen and Claude Sonnet 5.5,
  all through OpenRouter with the benchmark's settings. Haiku, Luna and GPT-6.1 Sol Ultrafast are
  gone. A stored mock keeps its old model and Info shows its old name. Terra files and fixes as before.
- **The way back.** One line in the prompt: *Every screen except Home has a control that goes
  back, near its top: the paper's component for it where it has one.* In the looks every second
  mock of all three models had a Back near its top.
- **The examples stay whole.** `starters:record` checks each design in headless Chrome and draws a
  broken one again, three tries. `bun run starters:check` checks all 28 files. It found 5 broken
  mocks in the old examples: the two in podcast and three more too wide (plants, bill, recipes).
- **The public** draws with Sol. A visitor gets $0.25 (25 mocks), signing up adds $0.40 (40 more),
  an address $0.75 a day. $3 a day and $20 a month stay.
- **The benchmark** is smaller: no hints, no reply-length option, no referee, six settings rows.
  The run `temp/bench/r1` reads the same (ratings and pages equal on a copy). `temp/bench/pilot`,
  `pilot-v1` and the logs are deleted.

### Decisions

1. **The warm-up call is removed.** Measured on the three models: the first stroke comes as fast
   cold as warm (Sol 0.8 s both, Sonnet 0.6 s both, Hydrogen caches nothing), and a warm-up costs 0.4
   to 0.8 cents, which the meter took off a visitor's free mocks on every page load. A person
   notices no change in speed; the first mock after a pause costs about half a cent more than the
   next ones. The plan did not name this.
2. **One cent a mock** (`SCREEN_USD`), not the plan's 1.1. A visitor's project on a phone cost 0.54
   cents a mock with its filing, on a laptop 1.0; a mock after a pause costs 0.55 more. The old
   figure for Haiku (0.4 cents) was also about twice the real cost.
3. **A running call holds 1.5 cents** (`RESERVE_USD`), the dearest single call seen, a cold one.
   A call that thinks to its 16,000 tokens could cost about 22 cents; the meter takes it after
   the fact, as it did with Haiku.
4. **Visitors who came before keep their $0.10.** The live site has 11 visitors, none registered,
   no stored limit. They now have about 10 mocks instead of 25. New visitors get $0.25.
5. **The frame gives a mock its own storage.** Sol's mocks sometimes read `localStorage` or
   `sessionStorage` to keep state. The frame's sandbox refuses both, the script threw at load and
   the mock was dead: six designs of the recipes example on a large phone. The frame's script now gives each an in-memory
   store that lasts as long as the frame. Every model's mocks get it; the prompt keeps its bytes.
   The benchmark could not see this: its check ran the same frame, and none of its 84 Sol mocks
   happened to use storage.
6. **A request that names a retired model is drawn with the default.** A tab left open across the
   release still has Haiku in its chooser; its next mock got an error. Found by the critic.
7. **16,000 max tokens for the three models**, as the benchmark measured them, through a new
   optional field of a model. Terra keeps 8,000.
8. **A mock wider than its device by more than 8 px is broken.** Of the 214 old designs every
   page was 0 px too wide or 43 px and more, each of those a real fault.
9. **A design that hangs Chrome twice is broken** (*hangs at load*) and is drawn again.
10. **The privacy page names the providers now used**: *OpenAI, directly and through
    OpenRouter*. It named Anthropic's Claude, which the public no longer reaches. It is legal
    text: read it once before the release.
11. **The benchmark lost 244 lines, not 500.** 150 of them moved to `scripts/mock-check.ts`,
    which the examples' check shares. What is left draws, judges and rates the next run or makes
    r1's pages.
12. **Three benchmark tests follow Sol's examples**: a recording may give one follow-up (podcast
    on a small phone links to one screen), a mock with nothing to double gets no padded copy,
    and half-removed copies exist for about half the briefs, where the planted pairs need 10.
13. **The examples' cost is about $2 for all 28**, not 20 cents (README) or $5 (the script).
14. **No release** (see the overview). The session that wrote the plan set the gate; I held it.

### Line counts

| | Before | After |
|---|---:|---:|
| The app: `core/src` and `web/src` (ts, html, css) | 10,647 | 10,613 |
| The benchmark's scripts | 2,573 | 2,383 |
| The benchmark's tests | 1,046 | 992 |
| Other scripts | 397 | 753 |
| All tests | 7,560 | 7,606 |

Other scripts grew by `mock-check.ts` (276, of which 150 came from the benchmark) and
`time-model.ts` (67).

### The looks, with live calls

- Port 3210: an old project opens and Info reads *Claude Haiku 5.5*; the chooser lists the three;
  Sol drew a bike repair shop's Home and its second mock with *← Back* on top; Hydrogen and
  Sonnet each drew a Home and a second mock with a way back; a request naming Haiku was drawn by Sol.
- Port 3200: a new visitor has $0.25; each mock takes its cost off; at zero the answer is 402
  *Your free mocks are used up.* and the menu reads *No free mocks left · Register*.
- The new code on a copy of the live backup, no keys: both of your projects open with their
  Haiku designs, the admin page lists the 11 people, a new visitor reads 25 mocks and 40 more.

### What the read-only pass found and I left

- `/api/export` answers an edit link for its own project, and the contract lists it neither as
  allowed nor as refused. Which is right is yours to say.
- `/api/config` sends `costEstimated` for each model and `width` for each device; nothing reads them.
- Every stored design keeps `servedModel`, `firstChunkMs` and `finishReason`; the app reads none
  of them back.
- `design/sheet.html` still shows *Haiku / Luna* as sample options: a design file.

Corrected: nine stale sentences in README, the contract, behavior and ui-generation, one dead
CSS selector, one unused constant.

### Round 4: four models on the new prompt, 9 December 17:00

Asked after Sol's slow morning: do Terra, Mercury 3 and Sonnet deserve another look? Run `temp/bench/r4`:
Haiku, GPT-6.2 Sol, Sonnet 5.5 and GPT-6.1 Terra, 42 mocks each on the prompt with the way-back line,
from the frozen Homes of `r1` (`draw.ts --recordings` with main's recordings, so the follow-ups are
the same). Three judges on every pair, 252 pairs. No planted pairs: the judges and their
instructions are yesterday's.

| Setting | Outside rating (95%) | Done, median / slowest tenth | First stroke | Cents a mock |
|---|---:|---:|---:|---:|
| GPT-6.2 Sol, low | 1115 (1101-1133) | 8.8 s / 12.7 s | 1.0 s | 0.66 |
| GPT-6.1 Terra, low | 1065 (1022-1111) | 6.2 s / 10.9 s | 1.6 s | 0.31 |
| Sonnet 5.5, minimal | 925 (890-957) | 4.3 s / 6.0 s | 0.6 s | 0.88 |
| Haiku | 895 (836-949) | 3.2 s / 5.1 s | 0.7 s | 0.05 |

- **Sol 6.2 is still first**: it won 78% against Haiku, 76% against Sonnet, 61% against Terra.
  The Hydrogen judge, of neither family, saw Sol and Terra as equal (52%).
- **Terra is a clear second**: 70% against Haiku (ahead or level on 7 of 7 projects), 65% against
  Sonnet, at half of Sol's price. It drew as fast as yesterday while Sol was slower.
- **Sonnet is not worth its price**: 60% against Haiku, 30 points over it, at 17 times the cost.
- **The way-back line works**: 111 of 112 follow-ups have a control back or to Home.
- No mock passed 20 s. One of Sol's mocks had a script error at load.
- **Mercury 3 was not run**: OpenRouter answers *no longer available* for it, and there is no
  Inception key in `.env`.

Decisions:

1. Four settings, not five: Mercury 3 cannot be called.
2. The same Homes and follow-ups as `r1`, so the two runs compare. The Homes are Haiku's.
3. A new ledger and baseline (`spend-r1.jsonl` keeps yesterday's). Round 4 cost $12.28.
4. The Hydrogen judge lost 34 votes to *HTTP 402, would exceed your available credits*; asked
   again six at once, all came.
5. **The OpenRouter account had $21 of credit left** at 17:00, whatever a key's own limit says.
   To save it, the day's timing dropped Sonnet after its first run.

### Speed through the day

`temp/bench/timing/`: each setting alone, 24 mocks (`scripts/time-model.ts <setting>`, one `RUN`
line each in `runs.jsonl`). Planned every two hours for a day; one run was made, at 16:55: Haiku
3.5 s, Sonnet 3.9 s, Terra 7.4 s, Sol 9.4 s (first stroke 1.0 s), none past 20 s. The user chose
Terra as the default at 17:10 and stopped the timing at 17:58, so a model's speed through a day is
still not measured.

### Run the benchmark again: what changed

- `draw.ts` with no `--settings` draws all six rows.
- `vote.ts` with no `--judges` asks all three judges; there is no `--referee`. Run on r1 it would
  now ask Sol on every pair and cost money: give it a new run folder.

### Who did the work

Opus agents: 4 builders (models, the examples' check, the benchmark trim, the warm-up and the
critic's fixes), 1 critic on the diff, 1 read-only pass. The lead wrote the prompt line, the
frame's storage, the timing script and the test fixes after recording.
