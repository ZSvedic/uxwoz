# Design benchmark plan: which model draws the best wireframe, how fast, for how much

This plan says how we measure the design quality of a mock, so that models, thinking levels and
reply lengths can be compared on one chart of quality, time and cost. It changes nothing a visitor
sees: no new model on offer, no prompt byte, no look.

Status: a plan, written 2026-12-08, nothing built. Answer the open points by number; anything you
skip, I build as written.

## In one picture

```
14 projects x 2 sizes x 3 mocks  = 84 mocks per setting       a setting = model + thinking + reply length
each mock: draw with the app's own engine -> screenshot in the Mockup theme -> checks by script
votes: a judge sees two settings' mocks of the same brief and picks the better wireframe
result: a rating per setting, its time (first stroke, done) and its cost per mock, on one chart
```

The October benchmark scored whether a screen works and how fast it comes. Its judge rated looks,
and the score left that rating out ([SCORING.md](../../../ux-woz-full-benchmark/SCORING.md)). Haiku
is the default because it is correct, fast and cheap. Nobody has measured whether it designs well.

## One vote

The brief is *Plant care, small phone, Home*. The judge gets the product prompt, the rubric and four
pictures: setting A's first view and whole page, then setting B's. The settings carry no names.

```
A or B or same: B
why, one sentence: B shows the next watering day on each plant; A hides it behind a tap.
```

The same pair is asked again with the sides swapped. Two answers that agree count as a win. Two that
disagree count as a tie. The one-sentence reasons are kept: grouped, they say what to fix in the prompt.

## What "better wireframe" means

The judge compares on five points, in this order. Colour, font and polish are the theme's and stay
out of it.

1. **Fits the request.** The parts a person asking for this product expects are there, and the
   main job is reachable in the first view.
2. **Order on the page.** The most important thing reads first; related things sit together.
3. **Fits the size.** A phone layout on a phone, the width used on a laptop, nothing cut off.
4. **Content.** Sample data a real product could hold, labels a real product would use, neither
   empty nor crammed.
5. **Ways on.** It is plain which controls open another mock. On a follow-up mock: the same bar,
   names and style as Home.

## The mocks

Each setting draws 84 mocks through the real server on a temporary cache, the way
`record-starters.ts` does, so the canvas manual, the paper and the filing are the app's own.

- **Projects**: the seven examples, plus seven fresh ones the prompt was never tuned on (open point 2).
- **Sizes**: small phone and laptop.
- **Home**: each setting draws its own Home from the product prompt (28 mocks).
- **Two follow-ups**: every setting draws the same two mocks from one frozen Home and its paper, so
  the briefs match (56 mocks). The frozen Home is the recording's for an example. For a fresh project
  the default model draws it once and Terra files it once.

A setting's time and cost come from the same 84 draws: the median and the slowest tenth.

## Checks by script

Headless Chrome (as in `touch-check.ts`) loads each mock in its frame at its size, takes the two
pictures and reports: a script error, sideways overflow, cut-off text, a reply the engine refused,
the reply's length. A mock with a script error or a refused reply loses its votes without a judge:
that is what a visitor would get.

## The settings

Round 1 screens about ten. Round 2 takes the three or four near the best line and varies them.

| Setting | Why |
|---|---|
| Haiku 5.5, no thinking, 2,500 characters | today's default, the baseline |
| Haiku 5.5 at 4,000 and at 6,000 characters | does the length cap hold design back? |
| Haiku 5.5 with low thinking | does thinking help a small model? |
| Luna fast, Sol Ultrafast | the two other models on offer |
| Sonnet 5.5 (minimal thinking), Gemini Flash (minimal) | dropped in October on correctness alone |
| Models released since 23 October | the list is taken from the providers' pages on the day |
| Ceiling: the strongest model that day, high thinking, no deadline, 8,000 characters | the best our format allows |

The length is one sentence of the prompt. The benchmark swaps it at run time through an option only
the script sets. `spec/prompt-screen.md` keeps its bytes, and the cassettes stay valid. The same
option adds the extra models and lifts the 20 s deadline. A setting slower than 20 s stays on the
chart, marked: it can still draw Home or the recorded examples.

## The judge, and you

Votes from a model are only worth something if they match yours.

1. **Two judges** from different families (one Claude, one GPT or Gemini, each the strongest that
   day) vote on the same 200 pairs.
2. **You vote on 40 of those pairs**, blind, on a small page. About ten minutes.
3. The judge that agrees with you more becomes the judge, if it agrees on 32 of 40 or more. Below
   that I change the rubric once and we repeat. If it still fails, judges only screen and your
   votes decide between the finalists.
4. Each judge's votes for its own family are compared with the other judge's, to catch a judge
   that favours its relatives.

Your 40 votes also answer your own question: half the pairs come from the examples you know by heart,
half from the fresh projects. If you like the fresh ones more, it was familiarity.

## Rating and result

Each brief pairs every setting with four others, both sides: about 3,400 votes for ten settings. A
rating is fitted from the wins (Bradley-Terry, the model behind chess ratings). Its spread comes from
refitting on random picks of the 14 projects.

The result is one page: a table (rating with spread, first stroke, done, cost per mock, failures), a
chart of rating against time with cost as the dot's size, the common reasons a setting lost, and a
gallery of every pair with its votes. A journal entry here records the decision.

## Steps

Four medium steps for builders, each with a critic. Step 1 first, then 2 to 4 together.

1. **Draw** (about 200 lines): the settings, the frozen Homes, 84 draws a setting, one record a mock
   (reply, times, cost). Adds the script-only option to the server and engine.
2. **Shoot and check** (150 lines): the pictures and the checks by script.
3. **Vote and rate** (250 lines): pairing, judge calls, the fit, the result page. Tests for the
   pairing and the fit on made-up votes.
4. **The voting page** (150 lines): your 40 pairs and the gallery, static HTML.

Then the runs: a pilot (2 settings, 3 projects) that proves the chain and measures a vote's price,
your 40 votes, round 1, round 2.

## Money

Guesses until the pilot measures them. Drawing costs cents for the small models, about $8 for Sol
and $10 to $15 for the ceiling. A vote is about one cent, so round 1's votes are $35 to $70 with the
second judge's sample. Round 1 lands near $60 to $100, above the $30 to $60 I said in chat.

## Open points: answer by number

1. **Where it lives.** Code in `src/scripts/bench/`, because it draws with the app's own engine and
   prompt. Replies, pictures and votes in `../ux-woz-full-benchmark/design/`, outside this repo.
2. **The seven fresh projects**: four phone apps and three for a laptop, each drawn at both sizes.
   - *Gym classes*: this week's classes by day, a class with its coach and free spots, my bookings
     with a cancel button, and a membership page.
   - *Expense approvals* (web): a queue of reports waiting for me, a report with its receipts and
     totals, a reject dialog with a reason, and a monthly summary by person.
   - *Spanish flashcards*: my decks with cards due today, a study session that flips a card and
     rates it, a deck editor, and progress by week.
   - *Apartment hunt*: saved listings with rent and status, a listing with notes and a viewing
     time, a side by side comparison, and a map of the saved ones.
   - *Shop stock* (web): products with the amount left and a low-stock mark, a product with its
     sales history, receiving a delivery, and a reorder list by supplier.
   - *Birthday party page*: the invitation with date and place, an RSVP form with a plus-one and a
     food choice, the guest list for the host, and who brings what.
   - *Photo tagging* (desktop): a grid of photos with filters, a photo with its tags and details, a
     batch rename dialog, and import settings.
3. **A cap of $150** for both rounds. At the cap the run stops and reports what it has.
4. **Pictures in the Mockup theme only**, the theme a visitor sees first.
5. **A second ceiling with free CSS** (what the Pico format itself costs) waits for round 2 and stays
   off the ranking: a judge would reward its polish.
6. **The rubric** above, as written.

## Decided after the result

- The default model, and whether Home gets a stronger one than the mocks that follow.
- Whether the recorded examples may come from a stronger model than a visitor's own project gets.
- The reply length.
- Hand-drawn chrome: if mocks rate well alone and still feel crude inside the app, the contrast is
  the cause, and that is the time to test a change to the chrome or to the mock's paper.
