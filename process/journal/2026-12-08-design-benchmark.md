# Design benchmark: the run of 8 December

## Overview

Milestone 1 of 3, at 18:30. The run started at 18:00 and ends by 23:00.

- **The chain works.** The pilot drew 24 mocks (Haiku and Sonnet, 2 projects), took their pictures
  and had three judges vote. All three judges pass the planted pairs: Sonnet 38 of 40, Sol 39,
  Hydrogen 39.
- **A vote's price**: 1.0 cent from Sonnet, 1.1 from Sol, 1.4 from Hydrogen. A mock's price: from
  0.03 cents (Luna) to 1.6 cents (the ceiling).
- **Round 1 is drawn**: 10 settings, 420 mocks, $2.64, 2 mocks lost to the 60 s deadline. Its
  votes are running: three judges on every pair, about $53.
- **Spent**: $4.73 of $120 by OpenRouter's count. The key may spend $143.82 more.
- **Decisions**: 16 so far, numbered in the log below. The ones that change the result:
  three judges vote on every pair (10); the judge's instructions were rewritten once (11);
  Luna's refused calls were redrawn (13).
- **Found on the way**: the reply-length cap does nothing (Haiku writes 1,800 characters whether
  told 2,500 or 6,000); the recorded podcast example has a mock whose script throws.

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
