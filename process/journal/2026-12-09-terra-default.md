# GPT-6.1 Terra as the default, five models: released

## Overview

After round 4 of the benchmark you chose the chooser's order: GPT-6.1 Terra first, then GPT-6.2
Sol, Gemini 4 Hydrogen, Claude Sonnet 5.5, Claude Haiku 5.5. This is built on `design-bench`,
merged to main and pushed on 9 December, about 17:45. It carries the whole of the morning's work
([Sol as the default, not released](2026-12-09-sol-default.md)): the way-back line in the prompt,
the examples' check, the frame's storage, the smaller benchmark.

- **The chooser** (the owner's) lists the five in that order. Terra is the default and the
  public's model. Luna and GPT-6.1 Sol Ultrafast stay retired.
- **Terra alone, 17:20 to 17:24**, through the app's own call with its 20 s limit: 23 mocks, none
  past 20 s, median 7.4 s, slowest tenth from 10.3 s, slowest 11.9 s, first stroke 1.3 s, 0.30
  cents a mock (small phone 0.26, laptop 0.34).
- **The public's numbers**: a mock costs 0.8 cents with its filing and the fixer (measured: 0.72 on
  a small phone, 0.86 on a laptop). A visitor gets $0.20 (25 mocks), signing up adds $0.32 (40
  more), an address $0.60 a day (75 mocks). $3 a day and $20 a month stay.
- **All 28 examples are recorded with Terra** and `bun run starters:check` prints PASS (222 designs).
  The check sent 4 designs back to be drawn again, each for a script that did not parse.
- **Checks**: `bun run check` green (485 tests, the typecheck). The new code opens a fresh backup
  of the live site.
- **The OpenRouter account had $18.77 of credit left at 17:41.** The live site's key is on the same
  account as the local one (both read the same total), so the live site draws from that credit
  whatever the key's own limit of $330 says. Terra's filing and the fixer go to OpenAI directly.
- **Spent on this step**: about $1.3 (OpenRouter $1.1, of which the examples 83 cents; OpenAI about
  15 cents).

## Log

### Decisions

1. **Terra as a screen model has an id of its own, `gpt-6.1-terra-screens`**, called as the
   benchmark's `terra` row: OpenRouter, upstream OpenAI, low thinking, 16,000 tokens. The
   background Terra (`gpt-6.1-terra`, OpenAI directly) is as it was. One entry for both would move
   either the screens or the filing to a call nobody measured. Both read *GPT-6.1 Terra* to a person.
2. **The public draws with its one model whatever model a request names.** Before, another model
   was refused (403), except a retired one. Haiku is the live site's model today and is offered
   again, so a visitor's tab left open across this release would have got *That model is not open
   to the public.* on its next click. Now it draws with Terra. A model nobody knows is still 403.
3. **The fixer's redraws for the public use the public's model too.** A visitor's old Haiku mock
   would have been redrawn by Haiku, which the privacy page no longer names.
4. **0.8 cents a mock** (`SCREEN_USD`). The morning's figure for Sol (one cent) was too low: that
   measurement never left the follow-ups, so only Home was filed. In the app every mock a person
   leaves is filed (0.06 to 0.22 cents) and the fixer visits every fifth. With Terra the work
   behind a mock costs more than the mock: 0.24 cents the mock, 0.48 behind it, on a small phone.
5. **A running call holds 0.9 cents** (`RESERVE_USD`), and a call whose cost never arrives is
   charged 0.5 cents (`UNKNOWN_USD`).
6. **Visitors from before keep their $0.10**, now about 12 mocks. The live site has 11, none
   registered.
7. **The privacy sentence stays**: *OpenAI, directly and through OpenRouter*. It is true of
   Terra on both paths. Read it once: it is legal text, changed this morning.
8. **The earlier gate is replaced by your word.** Release unless something is broken: nothing was.
9. **Haiku keeps 8,000 max tokens and no thinking**, the call it always had and the benchmark's row.
10. **Money tests follow the constants.** 20 tests held the old numbers; they now work them out
    from `CAPS` and `SCREEN_USD`, and pass with other numbers put in.
11. **A benchmark test measures a `_half` against the text of its parts.** Terra's mocks hold
    much text outside their parts (the pasted components), so the page as a whole lost as little
    as a tenth.

### The looks, with live calls

- Port 3210: the chooser lists the five, Terra chosen. Terra drew a tool library's Home (7.8 s)
  and its second mock (4.0 s) with *← Back to tools* on top. Sol, Hydrogen, Sonnet and Haiku each
  drew a Home. A request naming Luna was drawn by Terra; `gpt-6.1-terra` as a screen model is 400.
- Port 3200: a new visitor reads *25 free mocks · Register* and $0.20. Five mocks with their
  filing took 3.6 cents on a small phone, 4.3 on a laptop; every follow-up had *← Back* on top.
  A visitor's request naming Haiku, Sol or Luna was drawn by Terra; an unknown model is 403. The
  podcast example on a small phone opens free in 7 s.
- A fresh backup of the live site (17:40), the new code, no keys: both of your projects open with
  their Haiku designs, the owner's chooser lists the five, a new visitor reads 25 mocks and 40
  more, the admin lists the 11 people.

### What the critic found

- `time-model.ts` said *filing and the fixer behind them* but only Home is filed there. The line
  now reads *a Home's filing*; the public's figure comes from the meter on port 3200.
- Two spec sentences: an edit link draws with the public's model; the fixer's redraw for the public.
- Nothing wrong in the gate, the two Terra ids, `/api/config`, or the recordings' filing model.

### Left open

- **Credit.** $18.77 on the OpenRouter account serves the live site and any new benchmark round.
  The timing loop was stopped at 17:58 on the user's word, after its one run of 16:55. At the public's cap of $3 a
  day it lasts six days at worst.
- **Terra writes a script that does not parse in about 1 design in 50** (4 of 226 while
  recording). The examples' check catches it there; a live mock shows as drawn and its buttons do
  nothing. Draw again mends it. Sol had one such mock in round 4.
- **The planted `_half` mocks are weaker with Terra's examples**: a next benchmark round that
  plants from these recordings should look at them first.
- A replayed example's Info names the model asked for, *GPT-6.1 Terra*, whichever model recorded
  it. True today; it was so before.
- From the morning's read-only pass, still yours to say: `/api/export` through an edit link, the
  unused `/api/config` fields, `design/sheet.html`'s sample options *Haiku / Luna*.

### After the release: two regressions, fixed on `design-bench`, not released

The user's first look at the live site, 18:00: an example "generates from scratch", and a mock
jitters while it draws. One cause: the examples were recorded again with Terra, and a replay kept
the recorded pace (Home of the word puzzle: first stroke after 3.7 s where Haiku's recording had
0.8 s; its puzzle mock 16 s). No replay or painting code had changed, and the release look took
"opens in about 7 s" as fine.

1. **A recording replays at twice its recorded speed** (`REPLAY_SPEED` in `providers.ts`), the
   user's choice.
2. **A drawing mock stays still.** Before, the frame's whole document was loaded again every
   0.3 s with what had arrived: 13 to 20 loads a mock, and shown content moved (a table header
   went 226, 173, 165 px wide as cells came). Now only finished parts show, added in place to a
   page loaded once (`finishedParts`, `growInto`, the `stream` message in `frame.ts`). Measured in
   headless Chrome on all 222 recorded designs: 1 load before the final one, nothing shown moves
   (one design's `small` turns grey when its first link sibling arrives: the sketch theme's rule).
3. The user asked about one repaint a second instead. Not taken: fewer jumps, each one larger.
   It stays the fallback.

The cost of 2: a table or a list appears whole, so in 29 of the 222 designs nothing new shows for
more than half of the draw. A live Terra draw seen at 19:00: two loads (first parts at 1.8 s, the
final version at 6.3 s). In that draw Terra wrote a table row with two cells missing their opening
`<td>`: the model's fault, and one more sign that its replies need a check of their own.

A builder and a critic (both Opus) did 2; the critic's three findings (inline siblings on one line,
a `p` with no end tag, inline handlers running while streaming) are fixed. 496 tests, the touch
check PASS.

