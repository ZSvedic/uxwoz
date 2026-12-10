# New project: one row, and a Model list for free users: released

## Overview

On 10 December you looked for the model chooser in New project and it was in the menu, shown to
the owner alone. You asked for a compact *Design for*, in one row with *Hold to talk* and a new
*Model* list, and for free users to choose a model too. You approved a mock, a builder made it, a
critic read it, and at 11:04 it was pushed to main. It is live on app.uxwoz.com.

- **The dialog**: under the prompt box, one row with *Hold to talk* at the left, *Design for* and
  *Model* at the right, both small lists with room around the arrow. Under 720 px *Hold to talk*
  goes across and the two lists sit side by side under it.
- **The Model list moved out of the menu.** New project is the one place to choose. The choice
  stays in the browser, and later mocks, Edit and Another use it.
- **Free users choose from three**: GPT-6.1 Terra (the default), GPT-6.2 Sol and Claude Haiku 5.5,
  under the heading *Stronger models use more free mocks*. Each line says the mocks the balance
  still pays for with that model, rounded down: *GPT-6.2 Sol · best, 17 mocks left*. The menu's
  *free mocks* line counts with the chosen model.
- **The owner and the private app** see the six models with plain names.
- **The meter did not change.** It already charged each call's real cost, so Sol already took
  more. The lines count with what a mock is taken to cost: Terra 0.8 cents, Sol 1.15, Haiku 0.54.
- **An edit link draws with Terra** whatever model its visitor chose: the mock is the owner's and
  has no meter. The critic found this gap; the build had let a visitor's Sol through.
- **The privacy page** names Anthropic beside OpenAI, in the sentence you approved.
- **Checks**: `bun run check` green (502 tests, the typecheck). Commits `ffa98fe` and `1baae41`.
- **The OpenRouter account had $11.97 of credit left at 11:03.** A mock with Sol costs us about
  1.15 cents against 0.8 with Terra; the caps ($3 a day, $20 a month) are the same.

## Log

### The mock and the decisions, 10:30 to 10:55

The mock is `temp/new-project-dialog-mock.html`: the dialog at a desktop width and at 360 px, in
two variants. A was a list of our own with a note and a price per model. B was the browser's own
list with one line per model. You chose:

1. **B.** Its known cost: closed, the list shows the start of its line and cuts the rest.
2. **Terra, Sol and Haiku** for free users. Sonnet and Hydrogen cost more than Terra and the judges
   rated Sonnet's designs lower. DeepSeek draws like Terra.
3. **Mocks left on each line**, rounded down. My first proposal was a price per model (Terra 1 free
   mock, Sol 2). It rested on a flat price of a mock, and the code has none: the meter takes each
   call's real cost. You asked for the mocks left instead of a decimal price.
4. **The privacy sentence** with Anthropic in it.
5. **Dialog only**: the menu loses its Model line.

### The build and the critic, 10:55 to 11:03

One builder (Opus, its own worktree) across Canvas, Server and Design: 14 files. `PUBLIC_MODELS` in
`public.ts` holds the three with `mockUsd` and the note; `/api/config` sends them to the public;
`pickers` in `server.ts` draws a public request with the model it names when that is one of the
three; `modelLineOf` in `account-ui.ts` writes a line.

The critic found one defect: an edit link's visitor could draw the owner's mocks with Sol. The
builder closed it with a test (`1baae41`).

I looked at the build from the worktree on 3200 (public) and 3210 (private), at 1100 px and 360 px:

- A new visitor: *25*, *17* and *37 mocks left*.
- One live mock as a visitor with Sol: the `calls` row says `gpt-6.2-sol`, 1.24 cents (a first
  mock costs more than the next ones). The lines then read 23, 16 and 34, the menu *16 free mocks*.
- The owner on the public app and the private app: six plain names, no heading.

The pane cannot show the browser's own lists open, so I read their lines by script.

### Released, 11:04

A backup first (`backups/screen-cache-2026-12-10-1104.zip`), then `main` moved to `1baae41` and
pushed. Railway's deploy `cc4f5a28` ended in SUCCESS. On the live site `/api/config` lists the
three models with `mockUsd`, the privacy page has the new sentence, and a visitor's dialog shows
the row and the three lines (a visitor with 9.5 cents left: 11, 8 and 17 mocks).

## Left open

- A live Sol call can cost more than the 0.9 cents a running call holds (`RESERVE_USD`): the cold
  one cost 1.24. A cap can be passed by that difference per running call.
- While live designs are paused, the lines still say how many mocks are left.
