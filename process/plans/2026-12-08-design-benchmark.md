# Design benchmark plan: which model draws the best wireframe, how fast, for how much

This plan says how we measure the design quality of a mock, so that models, thinking levels and
reply lengths can be compared on one chart of quality, time and cost, and how the whole thing runs
for five hours with nobody at the computer. It changes nothing a visitor sees: no new model on
offer, no prompt byte, no look.

Status: running since 2026-12-08, 18:00. Three critics read the plan; their fixes are in
**After the critics** at the end, and that section wins where it differs from the text above it.
What was decided is at the end. The run starts
in a session of its own and asks nothing after that: the lead decides what comes up and writes each decision down.

## In one picture

```
7 examples x 2 sizes x 3 mocks   = 42 mocks per setting       a setting = model + thinking + reply length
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

Each setting draws 42 mocks through the real server on a temporary cache, the way
`record-starters.ts` does, so the canvas manual, the paper and the filing are the app's own.

- **Projects**: the seven examples, and no others. The result says which model draws these seven
  best. How a model does on a project the prompt was never tuned on stays unmeasured.
- **Sizes**: small phone and laptop.
- **Home**: each setting draws its own Home from the example's prompt (14 mocks).
- **Two follow-ups**: every setting draws the same two mocks from one frozen Home and its paper, so
  the briefs match (28 mocks). The frozen Home and its filing come from the example's recording.

A setting's time and cost come from the same 42 draws: the median and the slowest tenth.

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

Every screen model goes through OpenRouter, so one bill and one cap cover the run. The frozen
Homes bring their filing from the recordings, so the OpenAI key pays for Terra only if a draw
starts a filing: cents.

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

**Your 40 votes** are no longer a gate. The voting page is built. Vote when you have ten minutes:
the page shows how often each judge agreed with you.

## Rating and result

Each brief pairs every setting with six others: about 1,500 votes a judge for ten settings. A
rating is fitted from the wins (Bradley-Terry, the model behind chess ratings). Its spread comes
from refitting on random picks of the seven projects. Seven is few, so the spread is wide: the
result says which gaps are larger than it. If money is left in round 2, the finalists draw every
brief a second time.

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

1. **Draw** (about 200 lines): the settings, the frozen Homes, 42 draws a setting, one record a mock
   (reply, times, cost). Adds the script-only option to the server and engine.
2. **Shoot and check** (150 lines): the picture and the checks by script.
3. **Vote and rate** (250 lines): pairing, planted pairs, judge calls, the fit, the result page.
   Tests for the pairing and the fit on made-up votes.
4. **The voting page** (150 lines): your 40 pairs and the gallery, static HTML.

Then the runs: the pilot (2 settings, 2 projects, the planted pairs), round 1, round 2.

## Money

Guesses from today's prices; the pilot measures them. The cap is $120, all on OpenRouter.

| What | Guess |
|---|---:|
| Pilot | $4 |
| Round 1, drawing (the ceiling is about $4 of it) | $7 |
| Round 1, votes: 2 judges at about 1 cent a vote, the referee | $35 |
| Round 2 | $20 |
| **Sum** | **$66** |

If the pilot shows a vote costs more than two cents, the lead cuts in this order: round 2 gets one
judge (when the two agreed on four pairs in five), each setting meets four others, round 2 gets
fewer settings.

On 2026-12-08 at 18:20 the account held $144.51 of credits. The key in `.env` (it ends in `8f3`)
had spent $201.45 of a $250 limit, so it stops after $48.55 more: its limit must be $330 or more
before the run starts. The limit counts all the key ever spent.

## Decided on 2026-12-08

- **The cap** is $120.
- **No paid speed tiers**, no Fable 5.2, no first-tier model; Neon only if cheaper than Sonnet, and it costs more.
- **The run's session** is in bypass permissions mode. It runs `bun`, `git` (no push) and headless
  Chrome, calls OpenRouter and OpenAI, and writes inside the repo.
- **Pictures in the Mockup theme only**, the theme a visitor sees first.
- **No second ceiling with free CSS** in this run: a judge would reward its polish.
- **The lead picks round 2** and decides whatever else comes up, and lists each decision in the overview.
- **The seven examples only.** No fresh projects.

## Decided after the result, by you

- The default model, and whether Home gets a stronger one than the mocks that follow.
- Whether the recorded examples may come from a stronger model than a visitor's own project gets.
- The reply length.
- Hand-drawn chrome: if mocks rate well alone and still feel crude inside the app, the contrast is
  the cause, and that is the time to test a change to the chrome or to the mock's paper.

## After the critics

Three critics read the plan before the build. The measurement holds; these rules make its gaps mean
design and keep the money counted. The lead decided each one.

### What changed

- **The frozen Home** is the recording's design 0 with its filing 0, loaded settled, so a follow-up
  starts no filing. The two follow-ups are the first two names design 0 links to, in page order,
  with the recorded action and label. Each follow-up is drawn on a fresh copy of the frozen cache.
- **Two pictures a mock.** `first`: the first view (phone at 2x, laptop at 1x). `page`: the page
  at 1x, cut at 3 views on a phone and 2 on a laptop, a line where the first view ends, *continues*
  where it was cut. A long page is cut, never shrunk.
- **The judge gets more.** The size in words, the theme in words (blue opens another mock), and
  for a follow-up its brief line, the control it opens from and Home's first view as picture H.
- **The judge marks the five points first**, then the verdict, then one sentence. The points are
  Job, Hierarchy, Device and components, Content, Ways on. *More is not better* is in the text.
- **Planted pairs**, 40 a judge: 10 identical (*same*), 10 with half the parts removed and 10 with
  labels turned into *Item 1* (the original), 10 padded with doubled sections (the original or
  *same*). Each damaged pair is shown original first on half and damaged first on half.
- **Length.** The result says how often the longer reply wins, per judge. Haiku at 2,500 against
  6,000 measures the length effect.
- **Families.** Both judges vote on every pair, as planned. Dropping a judge's votes on its own
  family would leave Sonnet 10 of 45 pairs. The result shows each judge's rating of each family
  next to the other judge's.
- **Votes.** *same* is half a win each. A pair asked in both orders is one vote: a win if both
  orders agree, else *same*. A judge that flips on more than 30% of swapped pairs is reported.
- **Spread.** 1,000 refits, each on 7 projects drawn with replacement, a project's votes kept
  together. A is better than B when the 95% range of their gap excludes zero and A wins on 5 of
  the 7 projects.
- **Three ratings.** *Design*: a failed mock loses, as planned. *Design only*: pairs with a failed
  mock are left out. *In 20 s*: a mock slower than 20 s loses too. Two failed mocks tie.
- **Deadlines.** 60 s for every setting, 180 s for the ceiling; a mock over 20 s is marked late.
- **Every setting is an OpenRouter entry** of its own, with no speed tier, and a draw fails if its
  cost does not come back. The bench server gets no OpenAI key.
- **Money.** A ledger, `temp/bench/spend.jsonl`: a call reserves its worst case before it is sent
  and writes its real cost after; a call whose cost never came keeps its reservation. The scripts
  stop at $115 of reserved plus spent. Every 100 calls they ask OpenRouter for the key's usage and
  stop when it is $115 over `temp/bench/baseline.json` (201.45).
- **Retries.** Only on HTTP 429 or 5xx before the first byte, after 5, 20 and 60 s.
- **A setting stops** after 3 failed draws in its first 10, and is named.
- **Resume.** A mock, a picture and a vote that exist are skipped.

### The contract between the steps

Each step is a script in `src/scripts/bench/`, run from `src/` with
`bun --env-file=../.env scripts/bench/<step>.ts --dir ../temp/bench/<run>`. The steps share file
formats only.

```
<run>/mocks/<setting>/<project>.<device>.<slot>.json        slot: home, f1, f2
  { setting, project, device, slot, brief, ok, error?, reply, html, chars, firstChunkMs, totalMs,
    late, costUsd, servedModel, at }
  brief: null for home, else { name, line, label, action }   html: what the app puts in the frame
<run>/frozen/<project>.<device>.json                         the same record, setting "frozen", slot "home"
<run>/shots/<setting>/<project>.<device>.<slot>.first.png, .page.png, .json
  { scriptErrors: [], overflowX, cutOffText, pageHeight, cut, failed, why }
<run>/votes/<judge>.jsonl                                    one vote a line
  { id, judge, brief, a, b, swap, planted?, marks: [5], verdict: "A"|"B"|"same", why, usd, ms, at }
  A is setting a's mock. id: brief|a|b|judge|swap
<run>/ratings.json                                           what rate.ts writes, what page.ts reads
temp/bench/spend.jsonl    { at, run, what: "draw"|"vote"|"probe", who, reserved, usd }
```

Planted mocks are settings named `_orig`, `_half`, `_items`, `_padded`, written by `plant.ts` from
the recordings at no cost, and shot like any other.

| Script | Owner | Does |
|---|---|---|
| `settings.ts`, `draw.ts` | step 1 | the settings; `--probe` (one tiny call a setting); the frozen Homes; the draws, 6 at once a setting |
| `shoot.ts` | step 2 | one Chrome, 4 tabs, the mock in a sandboxed frame at its size, the pictures and the checks |
| `spend.ts`, `plant.ts`, `pairs.ts`, `judge.ts`, `vote.ts`, `rate.ts` | step 3 | the ledger, planted pairs, pairing by a seeded shuffle, judge calls 10 at once a judge, the fit |
| `page.ts` | step 4 | `result.html`, the gallery, `vote.html` for your 40 pairs |

### The settings of round 1

| Id | OpenRouter model | Thinking | Characters |
|---|---|---|---:|
| `haiku` | anthropic/claude-haiku-5.5 | off | 2,500 |
| `haiku-6k` | the same | off | 6,000 |
| `haiku-think` | the same | low | 2,500 |
| `luna` | openai/gpt-6-luna | none | 2,500 |
| `sol61` | openai/gpt-6.1-sol | low | 2,500 |
| `sol62` | openai/gpt-6.2-sol | low | 2,500 |
| `hydrogen` | google/gemini-4-hydrogen | the lowest it accepts | 2,500 |
| `sonnet` | anthropic/claude-sonnet-5.5 | the lowest it accepts | 2,500 |
| `flash` | google/gemini-3.8-flash | the lowest it accepts | 2,500 |
| `ceiling` | anthropic/claude-sonnet-5.5 | high, 20,000 tokens | 8,000 |

### The judge's instructions

Rewritten once after the pilot (the line about the fold, the follow-up's second line): the sonnet
judge let a Back link and blue controls decide, and the sol judge gave a missing way back no weight.
Home's version. `{…}` is filled by the script.

```
You are a senior product designer comparing two low-fidelity wireframes, A and B, drawn for the same brief.

Product: {product prompt}
Device: {a phone screen, 360 × 500 px | a laptop browser window, 1280 × 560 px}. For each side you get two pictures: the first view, then the scrolling page with a line where the first view ends. The line marks only where the first view ends; content just below it is one short scroll away.
This mock: Home, the first screen a person sees.

Both sides use one fixed sketch theme: handwriting font, black ink on cream paper, wobbly borders, all colours turned grey. Blue controls open another mock; black controls act within this one. The theme is identical by design: do not judge font, colour, neatness or polish. Judge only the design decisions.

Compare on five points; earlier points weigh more.
1. Job: the parts this mock needs are there, and its main task is reachable in the first view.
2. Hierarchy: the most important thing reads first, one main action stands out, related things sit together.
3. Device and components: layout and controls suit this device, and each input uses a fitting control.
4. Content: believable data and labels a real product would use, as dense as the task needs.
5. Ways on: the controls a person expects to lead elsewhere are blue; nothing important is a dead end.

More is not better. A longer page, more sections, more components or more text earn nothing unless they serve the job; a short page that does the job clearly beats a long one that buries it. Which side comes first means nothing.

Answer "same" only if you can name no difference a designer would act on. The verdict weighs the points in order; it need not follow their count.

Reply with exactly these seven lines, nothing else:
1: A|B|same
2: A|B|same
3: A|B|same
4: A|B|same
5: A|B|same
verdict: A|B|same
why: one sentence naming the deciding difference
```

For a follow-up, these two lines replace the *This mock* line:

```
This mock: {name}, "{its line}", opened from "{control label}" on Home, which is shown as picture H; judge point 1 against this line, not the whole product.
For point 5, also judge whether the parts it shares with Home (bars, names, labels) match H. A follow-up with no visible way back to Home has failed part of its job: count it under point 1. Under point 5, a blue control earns credit only where a person would expect to go elsewhere; a button that finishes this mock's own task, such as Save or Book, may be black.
```
