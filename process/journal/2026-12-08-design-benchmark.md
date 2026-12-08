# Design benchmark: the run of 8 December

## Overview

Milestone 3 of 3: finished at 19:10, 70 minutes after the start. Nothing is merged or pushed.

- **Recommendation: make GPT-6.2 Sol at low thinking the default.** It beat Haiku on 86% of their
  pairs, on all 7 projects, with every judge. A mock costs 0.73 cents and takes 6.2 s, against 0.06
  and 3.4 s; both start drawing after 0.8 s. And add a Back rule to the prompt. Details in the log.
- **Rating** (by judges outside both families), **seconds, cents a mock**: hydrogen 1133, 9.1, 1.4 ·
  sol62 1125, 6.2, 0.7 · sol61 1093, 10.2, 0.8 · terra 1005, 7.1, 0.35 · haiku-high 979, 12.4, 0.17 ·
  sonnet 960, 4.2, 1.0 · haiku with 3 prompt lines 942, 3.3, 0.06 · haiku 869, 3.4, 0.06 · luna 786.
- **Not worth it**: Sonnet, Hydrogen, more thinking, a stronger model for Home only. Length: untested.
- **How sure**: three LLM judges that each passed 38 or 39 of 40 planted pairs and agree on 7 pairs
  in 10; seven examples, one drawing a brief, so a gap under 130 points is a tie. Your 40 votes
  check the judges: `temp/bench/r1/vote.html`, ten minutes.
- **The page**: `temp/bench/r1/result.html` (serve the folder so the pictures load). The code is on `design-bench`.
- **Spent**: $109.35 of $120 by OpenRouter's count. The key may spend $39.20 more.
- **Decisions**: 22, numbered in the log. The last: a third round on prompt lines (20), stop at $109 (22).

## Log

The plan is [process/plans/2026-12-08-design-benchmark.md](../plans/2026-12-08-design-benchmark.md);
its last section holds what the critics changed.

### Decisions

1. **Both judges vote on every pair.** A critic asked to drop a judge's votes on its own family.
   That leaves Sonnet 10 of 45 pairs, so the votes stay and the result shows each judge's rating of
   each family next to the other judge's.
2. **Two pictures a mock**, the first view and the page cut at 3 views (phone) or 2 (laptop). A
   whole phone page shrinks until a judge cannot read it.
3. **The judge marks five points before the verdict** and gets Home's picture for a follow-up. The
   rubric's points are now Job, Hierarchy, Device and components, Content, Ways on.
4. **A third kind of planted pair**: a mock against a padded copy of itself. Settings differ in
   reply length, and a judge that rewards length would rate the cap, not the design.
5. **Deadlines are 60 s (180 s for the ceiling), never open.** A stuck stream would hang the run.
   A mock over 20 s is marked late and loses in the rating *In 20 s*.
6. **Luna and Sol run through OpenRouter at normal speed**, as new entries. The app's own entries
   bill OpenAI at the paid speed tiers, outside the cap.
7. **The scripts stop at $115**, so calls already sent cannot pass $120.
8. **Steps 1 to 3 are built at the same time** against file formats written in the plan, to save
   ten minutes. Step 4 (the pages) follows with the critics.
9. **No planted pair with the main action moved below the first view.** A script cannot find a
   mock's main action reliably.
10. **Three judges vote on every pair, GPT-6.2 Sol with them.** In the pilot the Sonnet judge and
    the Sol judge agreed on every Home and split on 6 of 8 follow-ups, so two judges and a referee
    on 300 pairs would leave most splits open. Three votes a pair cost 3.5 cents. Each setting
    still meets six others.
11. **The judge's instructions were rewritten once**, as the plan allows. A critic compared the
    reasons with the pictures: the Sonnet judge let a Back link and blue controls decide, the Sol
    judge gave a missing way back no weight. The new lines say where a way back counts and that a
    button finishing the mock's own task may be black. The fold line got a sentence too.
12. **Hydrogen judges with 3,000 tokens.** Its thinking cannot be switched off and ate 1,000
    tokens in one reply of three. With 3,000 it finished 40 of 40.
13. **Luna's refused calls were redrawn.** OpenAI's prompt filter refused about one Luna call in
    five through OpenRouter, at random: the same brief passed on the next try. The plan drops a
    model that fails one draw in five; I kept Luna, because the refusals say nothing about design.
    Its rating is for the mocks it drew; the refusal rate is reported beside it.
14. **Half-removed planted mocks are cut by text, the larger parts first.** Cutting every other
    part often removed only captions, and the damaged page was as good as the original.
15. **A planted pair is asked only where all four planted pictures stand**, and a judge needs 36
    right of the full 40. Before, pairs with a broken damaged mock were skipped silently.
16. **One setting per provider draws at a time**, 6 draws at once, so 60 parallel streams do not
    land in the measured times.

### The pilot, 18:15 to 18:30

- 24 mocks in 9 seconds. Haiku: 3.4 s and 0.06 cents a mock. Sonnet at minimal thinking: 4.2 s and
  1 cent.
- First try of the planted pairs: 6 of 10 half-removed pairs were skipped because the damaged
  mock's script threw. Fixed (14, 15), then all three judges passed.
- Hydrogen as a judge: first 7 empty replies in 48, none after (12).
- The two money scripts counted each other's lines wrong ($3.87 read where $0.15 was spent). Now
  one ledger serves both. It errs on the high side: it read $6.55 when OpenRouter said $4.73.
- Two code critics found 8 must-fix defects in the build, all fixed before round 1's votes:
  the ledger, the planted pairs, losses counted on pairs nobody asked, a winner named on a tie.

### Decisions after round 1

17. **Round 2 has four settings**: GPT-6.2 Sol at minimal and at medium thinking (is the best one
    faster with less thinking, better with more?), Haiku at high thinking (can the cheap model be
    lifted?), and GPT-6.1 Terra at low thinking (half of Sol's price: is it on the best line?). No
    length setting: round 1 showed the cap is never reached. No Sonnet or Hydrogen setting: Sonnet's
    high thinking bought nothing, and Hydrogen is already the slowest of the top three.
18. **In round 2 each new setting meets 4 others a brief, with all three judges.** A real vote
    costs 1.1 cents from Sonnet and Sol and 1.8 from Hydrogen, more than the planted ones, so
    round 1's votes cost $58 where the plan guessed $35. Six opponents would pass the cap.
19. **No second drawing of each brief for the top three.** A critic showed it is the only way to
    rank them (one drawing a brief is the noise, about 110 points a project). It would cost $21 and
    the answer changes nothing: their quality is tied, so time and cost decide among them.

### Round 1, 18:26 to 18:40

- 420 mocks, $2.64. Failed: 2 by the 60 s deadline (hydrogen, flash), 3 by a script error (luna 2,
  haiku 1). Luna: 11 of 53 calls refused by OpenAI's filter, redrawn.
- 1,457 votes a judge, none failed, $58.46. The judges agree pair by pair 70 to 77% of the time;
  on swapped pairs they flip 12 to 17%.
- Two critics attacked the result. It held: the order reproduces from the votes, no project
  carries it, failures barely move it, the top group stays when any judge is dropped.
- What the critics took away: any order inside the top three; Flash over Haiku on design (it is
  mostly Haiku's missing Back); "thinking on Haiku does nothing" (a gain of up to 90 points cannot
  be ruled out); the length test.
- A bias they found: Claude settings do better on follow-ups than on Home, the others worse. The
  follow-ups start from a Home that Haiku drew. On Home alone Haiku's gap to the top is larger.
- The noise floor: haiku and haiku-6k are the same setting in effect and land 10 points apart
  overall, but up to 160 apart on one project. Only gaps over about 130 are solid.

### Round 2, 18:43 to 18:52

- 168 mocks, $0.80; 698 new votes a judge, $27.79. Spent after it: $93.07 by OpenRouter's count.
- GPT-6.2 Sol: minimal thinking is no faster than low (6.4 s against 6.2 s) and rates a little
  lower, within the noise; medium takes 10.7 s and rates no higher. Low is the right level.
- Haiku at high thinking reaches Sonnet's rating for a sixth of Sonnet's price, but its first
  stroke comes after 10.5 s and the mock after 12.4 s.
- GPT-6.1 Terra at low thinking lands between Sonnet and the top group at 0.35 cents and 7.1 s.

### Decisions after round 2

20. **A third round tests three prompt sentences**, with the $21 left. The judges' most common
    reasons for a loss were the main action below the first view (two reasons in three), no way
    back on a follow-up (almost half; Haiku lacks one on 7 of 28) and a laptop's width unused.
    `haiku-hints` and `sol62-hints` are `haiku` and `sol62` with three lines added to the system
    prompt, through an option only the script sets: the app's prompt keeps its bytes. If the
    lines lift Haiku, the cheaper fix is in the prompt. The lines:
    - Put the screen's main action and its most important content in the first view: the top of
      the screen, within the device's height.
    - Every screen except Home has a control that goes back, near its top.
    - On a laptop or a monitor, use the width: two or more columns where the content fits.
21. **The hints come from what these judges said, so the same judges will like them.** The test
    can show that the prompt moves the rating, and how far. Your own 40 votes are the check that
    the rating means what a person sees.

### Round 3, 18:55 to 18:59

- 84 mocks, 5 cents; 402 new votes a judge, $15.85.
- Haiku with the three lines: a way back on every follow-up (24 by a Back, 4 by a Cancel; 21 of 28
  before), every judge prefers it to plain Haiku (+37, +82, +80 points). The gain is on follow-ups
  (+102) and on the laptop (+102); Home does not change. Overall +65, range -26 to +153: not proven
  by the plan's rule. No cost in time or money.
- Sol 6.2 with the three lines: no change (-18, range -89 to +58).
- Haiku with the lines still sits 206 points under Sol 6.2 (range 118 to 307).

22. **The run stops at $109.35**, with four hours unused. The scripts stop at $115 and nothing
    that would change the recommendation fits in $5. A critic checked the claims of rounds 2 and 3
    before I wrote them; two were worded down (the prompt lines, Terra).

### The recommendation in full

1. **The default: GPT-6.2 Sol, low thinking.** Against Haiku directly it won 86% (27 briefs a
   judge: 0.91, 0.78, 0.89), on 7 of 7 projects, on both sizes, on Home and on follow-ups. What
   the judges named most: the main action is in the first view, follow-ups have a way back, the
   laptop's width is used. None of its 84 mocks failed or was late; the slowest tenth took 8.6 s.
   - The price: 12 times Haiku's. Ten mocks cost 7 cents where they cost 0.6. Check it against the
     public meter's caps.
   - The time: 2.8 s more to a finished mock, measured at normal speed through OpenRouter. A paid
     speed tier was not measured: measure before you pay for one.
   - Minimal thinking saves 30% of the cost and no time, and rated a little lower. Medium adds
     4.5 s and rated no higher. Stay at low.
2. **Add the way back to the prompt whatever the model.** *Every screen except Home has a control
   that goes back, near its top.* Haiku left 7 of 28 follow-ups without one. The other two lines
   (main action in the first view, use the laptop's width) came with it in the test and cannot be
   told apart from it. A prompt change means `bun run test:record` and `bun run starters:record`.
3. **If Haiku stays the default for its price**, the three lines are the free gain, and that is all
   this run found: thinking makes Haiku slow (low: first stroke after 3.7 s; high: after 10.5 s).
4. **Home with a stronger model than the rest: no.** Sol's lead is as large on follow-ups (0.70 of
   pairs won) as on Home (0.71). The run did not try a strong Home with Haiku's follow-ups.
5. **The recorded examples**: re-record them with the default you choose. With Sol 6.2 the 28
   files cost about $3. If Haiku stays the default, examples from Sol 6.2 would show a visitor
   better mocks than their own project gets: your call.
6. **The reply length: leave it.** No model came near the cap: medians are 1,200 to 2,900
   characters, and Haiku wrote 1,800 whether told 2,500 or 6,000.
7. **The models on offer.** GPT-6.2 Sol rated at least as high as 6.1 Sol and was faster (6.2 s
   against 10.2 s) and cheaper: it can take 6.1's place. Luna rated last.
8. **Not worth their price for drawing**: Sonnet 5.5 (dearer than Sol 6.2 and 165 points lower; its
   high thinking added nothing), Gemini 4 Hydrogen (ties Sol 6.2 at twice the price, 9.1 s, first
   stroke after 5 s), Gemini 3.8 Flash (its lead over Haiku is mostly Haiku's missing Back).
   GPT-6.1 Terra is at least as good as Sonnet at a third of its price, and 110 under Sol 6.2.

Before you change the default, vote your 40 pairs. If you agree with the judges on fewer than
about 7 pairs in 10, trust the ratings less than this text does.

### What the run did not measure

- A person's taste. All votes are from models; they agree with each other on 67 to 75% of pairs.
- Projects the prompt was never tuned on. The prompt was tuned with Haiku on these seven
  examples, and Haiku still lost on them.
- Whether a mock works, beyond a script error at load. October's benchmark did that; Sol 6.2
  was not in it.
- The paid speed tiers, a first-tier model, any theme but Mockup.
- An order inside the top group (Hydrogen, the Sol 6.2 settings, Sol 6.1).
- A longer reply. The cap changes nothing, so a test of length needs another lever.

### Found on the way

- `recordings/podcast.small-phone.json`: one follow-up's script throws at load
  (`name.addEventListener is not a function`), another is 256 px too wide. A visitor sees both.
- Luna through OpenRouter: OpenAI's prompt filter refused 11 of 53 calls at random.
- Each judge leans to its own family: Sol by 67 points, Sonnet by 46, Hydrogen by -9. The
  rating in the overview counts only judges from outside both sides' families.
- The Sonnet judge rewards length (the longer reply wins 57% of its decisive votes); Sol and
  Hydrogen do not.
- The ceiling's high thinking ran on only half its calls (first stroke under 1 s or over 5 s).

### Run it again

From `src/`, with `R=../temp/bench/<run>`; each step skips what exists. `temp/` is not in git.

```
bun --env-file=../.env scripts/bench/draw.ts --dir $R --probe          # each setting accepted?
bun --env-file=../.env scripts/bench/draw.ts --dir $R                  # round 1's ten; --settings a,b for others
bun scripts/bench/plant.ts --dir $R                                    # planted mocks, no cost
bun scripts/bench/shoot.ts --dir $R                                    # pictures and checks
bun --env-file=../.env scripts/bench/vote.ts --dir $R --planted --judges sonnet,sol,hydrogen
bun --env-file=../.env scripts/bench/vote.ts --dir $R --round --opponents 6 --judges sonnet,sol,hydrogen --at-once sonnet=10,sol=10,hydrogen=24
bun scripts/bench/rate.ts --dir $R && bun scripts/bench/page.ts --dir $R
```

- The money: `temp/bench/spend.jsonl` and `temp/bench/baseline.json` (the key's usage at the
  start). Set a new baseline before a new run, or the scripts stop at once.
- This run's data: `temp/bench/r1` (all three rounds, 103 MB) and `temp/bench/pilot`. Moving it
  to the sibling benchmark folder waits for you.
- A setting is a row in `src/scripts/bench/settings.ts`. A setting added later meets the old
  ones without any old pair being asked again.

### Who did the work

Opus agents, three at once at most: 3 critics on the plan, 4 builders (each called back for
fixes), 2 critics on the code, 2 on the pilot, 2 on the result. The lead wrote no bench code.
