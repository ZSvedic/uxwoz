# Plan: GPT-6.2 Sol as the default, a way back, a clean project

A new session does this on the branch `design-bench`, then releases it. It follows the benchmark of
2026-12-08 ([the journal](../journal/2026-12-08-design-benchmark.md)). Approving this plan is also
the go-ahead to merge to main, push and deploy.

## What you get

- A new project is drawn by GPT-6.2 Sol. The chooser offers three models, one a provider.
- Every mock except Home has a way back near its top.
- The seven examples are recorded again with the new default, and a check keeps a broken mock out
  of them.
- The benchmark stays, smaller. The app's code does not grow.

## Three choices, with my pick

Change any of them in your answer; the rest of the plan follows.

**1. What the public draws with.** Today a visitor gets Haiku only, and the free limits are set for
Haiku's price. My pick: the public gets GPT-6.2 Sol too, because a visitor's first mocks are what
the benchmark was about.

- A mock with its filing costs about 1.1 cents with Sol, against 0.4 with Haiku. The new session
  measures the real figure before it sets numbers.
- I raise what one person gets so the count of free mocks stays about the same: a visitor $0.25
  (now $0.10), signing up adds $0.40 (now $0.15), an address $0.75 a day (now $0.30).
- The public's caps stay: $3 a day, $20 a month. Your largest bill does not change; fewer people
  fit under it.
- The other way: the public stays on Haiku with the way-back rule, and only you get Sol.

**2. The models on offer.** My pick: exactly three, in this order.

| Model | Call (as measured) | Seconds | Cents a mock |
|---|---|---:|---:|
| GPT-6.2 Sol (default) | OpenRouter, low thinking | 6.2 | 0.7 |
| Gemini 4 Hydrogen | OpenRouter, minimal thinking | 9.1 | 1.4 |
| Claude Sonnet 5.5 | OpenRouter, minimal thinking | 4.2 | 1.0 |

- Haiku, Luna and GPT-6.1 Sol Ultrafast leave the chooser. A project drawn with one of them still
  opens and still shows the model's name in Info; its next Edit uses the default.
- Hydrogen starts drawing after 5 s, and about 1 mock in 40 misses the app's 20 s deadline. The
  person sees the usual error and draws again.
- GPT-6.1 Terra keeps filing and fixing. Nothing changes there.

**3. The benchmark's code.** It is 3,600 lines with its tests, next to 9,650 for the app. My pick:
keep it as its own part, because a new model comes out every few weeks and this is how we choose,
and cut what the result made dead (see Step 4). The other way: take it off main, keep it on a tag,
and accept that it rots.

## The steps

Parts are AGENTS.md's. The lead writes little code; Opus builders build, one critic reads the diffs.

**Step 1. Models and the chooser** (Engine, Server). One builder.

- `models.ts`: the three models above, `DEFAULT_MODEL` is GPT-6.2 Sol; Luna, Sol 6.1 Ultrafast and
  Haiku go. A stored version keeps its old model id, and a small table keeps the old labels.
- `public.ts` and `people.ts`: `PUBLIC_MODEL`, the cost of a mock, the reservation, the allowances
  of choice 1. The refusal's words name no model.
- Tests name `DEFAULT_MODEL` and stop naming one model's id.
- `spec/ui-generation.md`, Models: the table above takes October's place. `spec/public.md`: the
  new numbers.

**Step 2. The way back** (Engine). The lead, after Step 1.

- One line in `spec/prompt-screen.md` and its copy in `prompt.ts`, worded to fit the `back`
  component the prompt already has: *Every screen except Home has a control that goes back, near
  its top.* Only this line. The benchmark's other two lines stay out, as you approved one.
- `bun run test:record`, then `bun run starters:record`, from this checkout. About $4 together.

**Step 3. The examples stay whole** (Scripts). One builder, with Step 1.

- The podcast example on a small phone has a mock whose script throws at load and one 256 px too
  wide. Step 2 replaces both, since every example is recorded again.
- So it does not come back: `starters:record` opens each recorded mock in headless Chrome and
  draws a mock again when its script throws or it is wider than its device, three tries, then
  fails with the mock's name. It uses the check the benchmark already has.
- `bun run starters:check` runs the same check on the 28 files and prints PASS or FAIL. The plan
  is no special case for podcast: the check is the same for every example.

**Step 4. Clean** (Bench, docs). One builder, with Step 1.

- Out of the benchmark: the `hints` option (the line is in the prompt now), the reply-length
  option (no model came near the cap), the `--referee` way of voting (three judges vote on every
  pair), the rows for settings that lost (thinking levels, the ceiling, Luna, Sol 6.1). Kept: one
  row for each model worth comparing next time.
- Out of the engine: what those options needed in `providers.ts`, `generate.ts` and `server.ts`.
- The benchmark's pages must still open from `temp/bench/r1`. That folder is not rebuilt or
  deleted: your votes hang on it. `temp/bench/pilot` and the logs go.
- One read-only pass over the whole project for code nothing calls and sentences in `spec/` the
  code no longer does. The lead removes what is safe and lists the rest.
- The new journal file gives the line counts before and after. Target: the app's code no larger
  than today, the benchmark about 500 lines smaller.

**Step 5. Check.**

- A critic on the diffs of Steps 1, 3 and 4, with the spec sections.
- `bun run check`. No touch change, so no `touch:check`.
- A look with live calls (`uxwoz-rework`, port 3210): one project with each of the three models,
  a second mock with its way back, an old project opened. Then the public (`uxwoz-public`, port
  3200): a visitor's count of mocks left, the refusal when it is used up.
- A journal file for the day, commit.

**Step 6. Release.**

1. `src/scripts/backup.sh`, then start the new code on a copy of the backup with no keys: stored
   projects name the old models, so this shows they open.
2. Check that the live site's OpenRouter key may spend what the month's cap allows.
3. Merge `design-bench` into main, push. Railway deploys.
4. `railway deployment list`, the logs, `curl https://app.uxwoz.com/api/me`.
5. Open the live site in the browser pane: one example, one live mock.
6. Send you the test steps: short, numbered, each with a link to the exact screen. They cover the
   podcast example on a small phone, the chooser as the owner, a live second mock with its way
   back, and a visitor's count in a private window.

## What it costs

- Money: about $5 of model calls (recording the tests and the examples, the looks).
- Time: about an hour, most of it recording and the release checks.

## What stays as it is

- The look: no colour, spacing, font, motion or sound changes.
- The tour, Terra, the 20 s deadline, the reply length.
- The benchmark's data and its journal.
