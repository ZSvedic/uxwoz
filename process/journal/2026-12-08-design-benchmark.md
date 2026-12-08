# Design benchmark: the run of 8 December

## Overview

Milestone 2 of 3, at 18:50. The run started at 18:00. Round 1 is done; round 2 is drawing.

- **Round 1's result.** GPT-6.2 Sol, GPT-6.1 Sol and Gemini 4 Hydrogen draw clearly better
  wireframes than Haiku, today's default. They win 4 pairs in 5 against it, on every project, on
  both sizes, with each of the three judges. Sonnet sits between. The run cannot rank the top three.
- **The table**: rating by judges outside both sides' families, seconds to a finished mock, cents a
  mock. hydrogen 1147, 9.1 s, 1.4 · sol62 1142, 6.2 s, 0.7 · sol61 1115, 10.2 s, 0.8 ·
  flash 1064, 9.3 s, 0.6 · ceiling 1008, 8.6 s, 1.6 · sonnet 986, 4.2 s, 1.0 ·
  haiku-think 949, 5.7 s, 0.09 · haiku 905, 3.4 s, 0.06 · haiku-6k 883, 3.3 s, 0.06 · luna 801, 4.2 s, 0.04.
- **The chart, the table with spreads and every pair**: `temp/bench/r1/result.html`. Your 40 pairs:
  `vote.html` beside it. Serve the folder (`python3 -m http.server` in it) so the pictures load.
- **What it does not say.** Sol 6.2 is first only with the Sol judge, who rates its own family 62
  points up. The 6,000-character cap was never reached, so length is untested. High thinking on
  Sonnet (the ceiling) bought nothing. Part of Haiku's loss is a missing Back on 7 of 28 follow-ups.
- **Spent**: $64.58 of $120 by OpenRouter's count. Round 2 may use about $35.
- **Decisions**: 19, numbered in the log. New: round 2's four settings (17), each meets 4 others (18).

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
