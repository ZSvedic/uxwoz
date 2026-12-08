# Design benchmark plan: which model draws the best wireframe, how fast, for how much

This plan says how we measure the design quality of a mock, so that models, thinking levels and
reply lengths can be compared on one chart of quality, time and cost, and how the whole thing runs
for five hours with nobody at the computer. It changes nothing a visitor sees: no new model on
offer, no prompt byte, no look.

Status: a plan, written 2026-12-08, nothing built. What was decided is at the end. The run starts
on "go" and asks nothing after that: the lead decides what comes up and writes each decision down.

## In one picture

```
14 projects x 2 sizes x 3 mocks  = 84 mocks per setting       a setting = model + thinking + reply length
each mock: draw with the app's own engine -> one picture in the Mockup theme -> checks by script
votes: a judge sees two settings' mocks of the same brief and picks the better wireframe
result: a rating per setting, its time (first stroke, done) and its cost per mock, on one chart

hour 0 to 1.5   critics on this plan, build, pilot          overview 1: the chain works, a vote's price
hour 1.5 to 3   round 1: 10 settings                        overview 2: the table and the chart
hour 3 to 5     critics on the result, round 2              overview 3: the recommendation
```

The October benchmark scored whether a screen works and how fast it comes. Its judge rated looks,
and the score left that rating out ([SCORING.md](../../../ux-woz-full-benchmark/SCORING.md)). Haiku
is the default because it is correct, fast and cheap. Nobody has measured whether it designs well.

## One vote

The brief is *Plant care, small phone, Home*. The judge gets the product prompt, the rubric and two
pictures: setting A's whole page with a line where the first view ends, then setting B's. The
settings carry no names.

```
A or B or same: B
why, one sentence: B shows the next watering day on each plant; A hides it behind a tap.
```

The sides are picked at random. One pair in five is asked again with the sides swapped, to measure
how much a judge favours a side. The one-sentence reasons are kept: grouped, they say what to fix in
the prompt.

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

- **Projects**: the seven examples, plus seven fresh ones (listed under Decided). A visitor who
  picks an example gets a recording, so every live draw a visitor sees is a project the prompt was
  never tuned on. The examples say which model should re-record them; the fresh ones say what a
  visitor's own project gets.
- **Sizes**: small phone and laptop.
- **Home**: each setting draws its own Home from the product prompt (28 mocks).
- **Two follow-ups**: every setting draws the same two mocks from one frozen Home and its paper, so
  the briefs match (56 mocks). The frozen Home is the recording's for an example. For a fresh project
  the default model draws it once and Terra files it once.

A setting's time and cost come from the same 84 draws: the median and the slowest tenth.

## Checks by script

Headless Chrome (as in `touch-check.ts`) loads each mock in its frame at its size, takes the
picture and reports: a script error, sideways overflow, cut-off text, a reply the engine refused,
the reply's length. A mock with a script error or a refused reply loses its votes without a judge:
that is what a visitor would get.

## The settings

Round 1 has ten, named from OpenRouter's list of 2026-12-08. Round 2 takes the three or four near
the best line and varies thinking and length around them; the lead picks them.

| Setting | Why |
|---|---|
| Haiku 5.5, no thinking, 2,500 characters | today's default, the baseline |
| Haiku 5.5 at 6,000 characters | does the length cap hold design back? |
| Haiku 5.5 with low thinking | does thinking help a small model? |
| Luna and Sol 6.1, normal speed | the two other models on offer, without their paid speed tiers |
| GPT-6.2 Sol (17 Nov), low thinking | new, second tier |
| Gemini 4 Hydrogen (12 Nov), lowest thinking it accepts | new, from Google, cheaper than Sonnet |
| Sonnet 5.5 (minimal thinking), Gemini 3.8 Flash (minimal) | dropped in October on correctness alone |
| Ceiling: Sonnet 5.5, high thinking, no deadline, 8,000 characters | the best a second-tier model does in our format, given time |

Left out on price: Fable 5.2 ($8 and $40 a million tokens), Opus 5.5 ($4 and $20), Gemini 4 Neon
($3 and $15, above Sonnet's $2 and $10) and the fast and ultrafast tiers. Luna's and Sol's times
are therefore slower than what a visitor gets from them today, and the chart says so.

Every screen model goes through OpenRouter, so one bill and one cap cover the run. The OpenAI key
pays only for Terra's filing of the fourteen frozen Homes, under a dollar.

The length is one sentence of the prompt. The benchmark swaps it at run time through an option only
the script sets. `spec/prompt-screen.md` keeps its bytes, and the cassettes stay valid. The same
option adds the extra models and lifts the 20 s deadline. A setting slower than 20 s stays on the
chart, marked: it can still draw Home or the recorded examples. A model that refuses its settings
or fails one draw in five is dropped and named in the overview.

## The judges, with nobody to ask

Two judges from different families vote on every pair: Claude Sonnet 5.5 and Gemini 4 Hydrogen.
GPT-6.2 Sol is the referee on 300 pairs, the ones they disagree on first. So every setting has at
least one judge outside its family. Each judge gives its own ranking; the overview shows both and
how often they agree.

Planted pairs test a judge before it earns a vote. The pilot runs 40 of them per judge:

- **The same mock on both sides.** The answer must be *same*.
- **A mock against a damaged copy**: half its parts removed, or its labels turned into *Item 1*,
  *Item 2*. The answer must be the original.

A judge passes at 36 of 40. If one fails, the lead rewrites the judge's instructions once with the
critics and repeats the pilot; a judge that fails again is swapped for the referee. If two judges
cannot pass, the run stops spending and reports that.

**Your 40 votes** are no longer a gate. The voting page is built, half its pairs from the examples
you know, half from fresh projects. Vote when you have ten minutes: the page shows how often each
judge agreed with you, and whether you like the fresh projects more (then it was familiarity).

## Rating and result

Each brief pairs every setting with four others: about 2,000 votes a judge for ten settings. A
rating is fitted from the wins (Bradley-Terry, the model behind chess ratings). Its spread comes
from refitting on random picks of the 14 projects.

- **The overview** is the top of `process/journal/2026-12-08-design-benchmark.md`: at most 15
  lines, rewritten at each of the three milestones. It says where the run stands, what was spent,
  the table so far, and the decisions the lead made for you.
- **The result page** is `temp/bench/result.html`: the table (rating with spread per judge, first
  stroke, done, cost per mock, failures), the chart of rating against time with cost as the dot's
  size, the common reasons a setting lost, and a gallery of every pair with its votes.

## Who does what

Fable leads and writes no bench code. Opus agents build and criticise, three at once at most, as in
AGENTS.md, "How a request is built". Model calls are made by the scripts, in parallel, so no swarm
of agents is needed: about 16 agent runs, well inside one five-hour window of Max 5x.

| When | Agents | What they do |
|---|---|---|
| Before the build | 3 critics, each with one question | Would this measure design quality? Is the rubric what a designer would judge? Where can time or money run away? The lead folds the fixes into this plan. |
| Build | 4 builders in worktrees, 2 critics, 1 fix builder | Step 1, then steps 2 to 4 together. Critics read the diffs for wrong behaviour. |
| After the pilot | 2 critics | Each reads 12 pictures and 40 votes: do the reasons match the pictures? Are the planted pairs fair? |
| After round 1 | 2 critics | Attack the conclusions: too few votes, a judge favouring a family, a setting that won on one project. The lead reruns what they break. |

Rules for a run with nobody there:

- **Awake.** The lead's first call is `mcp__ccd_host__request_keep_awake`. The Mac stays on mains
  power with the lid open.
- **No questions.** The lead decides, and lists each decision in the overview.
- **Money.** The scripts add up what OpenRouter bills and stop at $120. The key's own limit at
  OpenRouter is the second lock.
- **Git.** All work is on the branch `design-bench`. Nothing is merged to `main`, nothing is pushed.
- **Files.** Everything a run writes is under `temp/bench/`, inside the repo, so no permission is
  needed for another folder. Moving the data to the sibling benchmark folder waits for you.
- **Errors.** A provider that throttles is retried three times, slower each time, then skipped and
  named. Round 1 is the promise for the five hours; round 2 runs as far as time and the cap allow.

## Steps

Four medium steps, in `src/scripts/bench/`.

1. **Draw** (about 200 lines): the settings, the frozen Homes, 84 draws a setting, one record a mock
   (reply, times, cost). Adds the script-only option to the server and engine.
2. **Shoot and check** (150 lines): the picture and the checks by script.
3. **Vote and rate** (250 lines): pairing, planted pairs, judge calls, the fit, the result page.
   Tests for the pairing and the fit on made-up votes.
4. **The voting page** (150 lines): your 40 pairs and the gallery, static HTML.

Then the runs: the pilot (2 settings, 3 projects, the planted pairs), round 1, round 2.

## Money

Guesses from today's prices; the pilot measures them. The cap is $120, all on OpenRouter.

| What | Guess |
|---|---:|
| Pilot | $4 |
| Round 1, drawing (the ceiling is about $7 of it) | $13 |
| Round 1, votes: 2 judges at about 1 cent a vote, the referee | $45 |
| Round 2 | $30 |
| **Sum** | **$92** |

If the pilot shows a vote costs more than a cent and a half, the lead cuts in this order: round 2
gets one judge (when the two agreed on four pairs in five), the fresh projects go from seven to
four, round 2 gets fewer settings.

On 2026-12-08 at 17:50 the account held $14.51 of credits. The key in `.env` (it ends in `8f3`)
had spent $201.45 of a $250 limit, so it stops after $48.55 more. Both must have room for $120
before the run starts. The limit counts all the key ever spent: a limit of $200 would stop the key.

## Decided on 2026-12-08

- **The cap** is $120.
- **No paid speed tiers**, no Fable 5.2, no first-tier model; Neon only if cheaper than Sonnet, and it costs more.
- **The run's session** is in bypass permissions mode. It runs `bun`, `git` (no push) and headless
  Chrome, calls OpenRouter and OpenAI, and writes inside the repo.
- **Pictures in the Mockup theme only**, the theme a visitor sees first.
- **No second ceiling with free CSS** in this run: a judge would reward its polish.
- **The lead picks round 2** and decides whatever else comes up, and lists each decision in the overview.
- **The seven fresh projects**: four phone apps and three for a laptop, each drawn at both sizes.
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

## Decided after the result, by you

- The default model, and whether Home gets a stronger one than the mocks that follow.
- Whether the recorded examples may come from a stronger model than a visitor's own project gets.
- The reply length.
- Hand-drawn chrome: if mocks rate well alone and still feel crude inside the app, the contrast is
  the cause, and that is the time to test a change to the chrome or to the mock's paper.
