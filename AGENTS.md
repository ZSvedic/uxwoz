## Canonical docs by purpose

| Need | Go to |
|---|---|
| What the user sees, what the system does | [spec/behavior.md](spec/behavior.md) |
| How a screen is generated: HTML + Pico format, rendering, models | [spec/ui-generation.md](spec/ui-generation.md) |
| Packages, HTTP API, frame messages, types, env vars, tests | [spec/code-contract.md](spec/code-contract.md) |
| The public: people, the meter, sign-up, the admin's routes, recordings | [spec/public.md](spec/public.md) |
| The LLM prompt | [spec/prompt-screen.md](spec/prompt-screen.md) |
| How to run, test, re-record | [README.md](README.md) |
| How to write any markdown you add | [process/writing-style.md](process/writing-style.md) |
| The product idea, who it is for, what Zel wants it to be | [process/uxwoz-product-brief.md](process/uxwoz-product-brief.md) |
| Where to post UXWoz, on which day, with which text | [process/marketing-plan.md](process/marketing-plan.md) |
| Working alone for an hour or more, when Zel's prompt names it | [process/autonomous-sessions.md](process/autonomous-sessions.md) |
| Past decisions and status reports | [process/journal/](process/journal/): read, don't rewrite |

Bugs, features and decisions are issues: one file each in `issues/`, IDs `XWZ001` and up.
Use the `kiss-pm` skill for them and for every reply to a human.

Start a session with the latest file in `process/journal/`: it says where the work stands.

**Words.** A person reads *mock* (one screen), *project* (the whole thing) and *UXWoz*. Code, routes
and types keep the older names: a mock is a `screen`, a project an `app` or `mockup`.

## Explaining things in chat: KISS

When you answer the user in chat (status updates, failure reports, "why did X happen"), keep it simple:

- Lead with the one-sentence answer. Details only if they change what the user does next.
- Plain words, no developer jargon. If a mechanism needs explaining, use an everyday analogy ("the run got a guest badge, not the house key").
- For "what happened" questions, give a numbered timeline: one short line per event.
- Answer the question asked, then stop. No extra context, no side findings unless asked.

## Stack

- **TypeScript everywhere**, no runtime dependencies. **bun** is the runtime, package manager and test runner; run every `bun` command from `src/`.
- **Monorepo** via bun workspaces under `src/packages/`. `minimumReleaseAge = 604800` (7 days) in `src/bunfig.toml`.
- API keys live in the root `.env`, read by the server and by `test:record` (`bun --env-file=../.env`).

## Code map

One line a file: what it owns. Keep it that short; details belong in the file's own header comment.

```
src/packages/core/src/       engine; frame.ts, keys.ts, models.ts and tree.ts also run in the browser
  models.ts      the 6 screen models, all through OpenRouter, call settings; retired models' labels
  prompt.ts      the system prompt (what the app does with a reply) and the user messages (the paper, Rules, Home
                 and the mock clicked from, then Draw, Edit, Redraw); the first Draw's words: the product's name, the seed of rules; a copy of
                 spec/prompt-screen.md, kept equal by a test
  providers.ts   the streaming client, OpenRouter for every model; `allow` before a live call, `spent` after, record
                 and replay
  generate.ts    one design: stream, 20 s deadline, cost, the reply read once (reader.ts) and stored without its rule
                 and name tags, refuse cut-off replies
  reader.ts      a finished reply read once with Bun's HTMLRewriter as a browser reads it, scripts' text read
                 too (server only): name, idea, the product's name, rules, links; `withoutRules`
  starters.ts    the seven examples: id, label, prompt (data only)
  recordings.ts  recordings/<id>.<device>.json: two clicks deep, a mock's two designs (as stored, or as replied), promptHash
  keys.ts        a project's id (sentence and size), cache keys, @names, normalize, `back`; Rules' limits and IDs; how many states and versions are kept
  tree.ts        the tree worked out from the stored links, planned screens, shortest-path levels, the paper's
                 titles and lines; the name a project shows (`projectName`); old mocks (`isOld`, `oldMocks`); `linksIn`, the old search, for scripts
  cache.ts       the screens: entries and versions, Undo and Redo, draws, rename, delete, a sentence's project at a size, the JSON file (v8, links
                 read at load and save), IDs
  cache-boxes.ts Rules, the one box: its rules, its states and Undo, its state's number (`rev`), what a draw is
                 drawn from (`basis`), the paper
  frame.ts       the page inside a mock's frame and its script (its content policy, real clicks with the page's key, scroll, swipe, mouse
                 drag, pinch, rows that wrap, a hold on a part for a comment, how parts are called and found);
                 the sizes;
                 while it streams, its finished parts and growing them in place
  zip.ts         a zip of stored entries, for Export project
src/packages/web/src/        the server
  server.ts      Bun.serve and every route's entry; request checks; each route works on the request's desk
  body.ts        a request's body, read once within its limit; `bounded` wraps every route
  drawing.ts     the work behind the routes: one design a stream (`drawnFrom` on each), the id of a sentence's project at a
                 size (`idFor`, `settle`), Home's picked rules, its name, Redraw,
                 replays; a failure in
                 plain words (`plainOf`)
  desks.ts       a desk per person: their cache and drawing, opened on demand, closed when idle
  public.ts      public mode: who a request is and who is counted (`?test`), the gate (roles, the meter, one at a time), /api/me, steps; the
                 public's three models and what a mock is taken to cost with each
  people.ts      people and money over bun:sqlite: sessions, the meter, codes, caps, steps, share index; no routes
  account.ts     /api/signin, verify, signout, delete-account, ask; the owner's mail of requests
  admin.ts       /api/admin, /admin, /privacy and its script, /about and its pictures
  mail.ts        mail through Resend and the emails' texts
  share.ts       share links per role, the player's map and theme, feedback and trips, an edit link's scope and budget,
                 the owner's gate; `guard` wraps every route
  export.ts      /api/export: a project as a zip for a coding agent; its pages' link script
  handout.ts     /api/handout and /h/<token>: a project on a link for 7 days, for a coding agent, and the prompt; its screens in a
                 sandbox
  tour.ts        the tour read from tour/ at each request, its mocks as the files hold them; `isTour`, refused
                 by every changing route
src/packages/web/src/        the page
  app.ts         entry: builds the canvas, opens a project or the tour, what `/` opens, Start over, Delete
  state.ts       the shared state, local storage, elements by id
  canvas.ts      the canvas: tree layout and ropes, its edges, cards, Rules' place and size, 100% and zoom, the
                 glide, touch
  mock-frame.ts  another page in a mock's frame, canvas and player: a fresh frame, so no step in the tab's history (tested)
  screens.ts     a mock's life: draw and stream, clicks in a mock, Another, Edit, Redraw, Undo, delete; `labelOf`
  nav.ts         the current mock or box, ← → steps, the address followed, the project's map applied
  address.ts     the address read and written (/m/…, box-rules, /tour/…), the steps and their reload (no DOM, tested)
  bar.ts         the top bar, the name's dropdown, the zoom menu and keys; `treeRows`, `sizeFor` (no DOM, tested)
  menu.ts        the menu panel and New project (its two panels, their fields, the list's height)
  new-project.ts New project's rule: what the box holds, which panel opens (`NewProject`); where the list is cut (no
                 DOM, tested)
  export-page.ts the menu's Export project page: the prompt to copy, the zip
  export-hint.ts the page's prompt while it stays open (`Prompt`), what the hint says once it is copied or the zip saved (no DOM, tested)
  cards.ts       the cards a mock or Rules flips to (Edit, History, Info, Describe it differently); `boxOp`; Redraw
                 old mocks (`redrawOld`)
  flip.ts        what the cards say, the old mocks' line and what a Redraw press redraws (no DOM, tested)
  boxes.ts       Rules, the one box: its rules, editing in place (a field opens on a press on the current box), the
                 old mocks' line and Redraw old mocks; `el`, `button`, scroll corners (`watchEdges`)
  focus.ts       the keyboard's place: back when what had it closes, kept in a list drawn again, into the current mock,
                 inside an open panel; whether the person goes by keys, the
                 focus ring's one switch (imports nothing, tested)
  back.ts        Android's Back closes what is open, the top one first (`CloseWatcher`; imports nothing, tested)
  voice.ts       hold to talk: `Talk` (no DOM, tested), the speech recognition, the 🎙️ button
  net.ts         fetches and NDJSON streams, theme CSS, the red pill, hints, the note while drawing, where they stand
  plain.ts       a failure in plain words (`Said`, `couldNot`); how high a pill stands (no DOM, tested)
  account-ui.ts  the public's account line and card in dollars, the live hint's words, the Model select's mocks per $1, a field's words
                 when empty or wrong; what each shows as functions (no DOM, tested)
  project-info.ts what Project info says: the name's check, the size, models, cost, date; Share's words for each role (no DOM, tested)
  sharing.ts     the menu's Project info, Share and Feedback pages, which page it shows, an edit link's token on every call, the theme the links show
  comments.ts    the owner's comments: pins on the canvas, the list in Info, the jump to one
  pins.ts        anchors, pin numbers, the pin layer and where pins sit, a comment's small line, the player's frame size
                 and theme files, trail, tab title, how far the mock moves up over the sheet; how Copy hands a link over and says Copied (no DOM, tested)
  analytics.ts   counts to our own Umami, visits and `EVENTS`: `clean` builds all that is sent from lists; who counts
                 (imports nothing, tested)
  player.html, player.ts       the player at /s/<token>: the name card, the comment sheet (new, own, list), pins, trips
  admin.html, admin-page.ts    the admin's page
  index.html, privacy.html, about.html   the app's page, the privacy page, /about (the script of both: privacy-page.ts)
  design/        the look: tokens.css (every colour), base.css, one file per part, motion.css, index.css;
                 fx.ts (sound); player.css and admin.css apart; sheet.html and sheet.ts (/design); brand/ (logo, icons)
src/packages/web/themes/     pico.css (vendored), mockup.css (the sketch theme), its font Playpen Sans (woff2, OFL; made by make-font.sh)
src/packages/web/about/      /about's three pictures (WebP, from the demo)
src/packages/web/umami/      our copy of Umami's script (vendored; its version in its name)
src/tests/                   bun tests; cassette.ts replays cassettes/, no-network.ts blocks the rest;
                             fixtures/demo-cache.json is the demo project
src/scripts/                 demo.ts (`bun run demo`), make-demo-cache.ts, record-starters.ts
                             (`bun run starters:record [id…] [--device <id>] [--out <folder>] [--homes <folder>] [--only <mocks>]`, each design checked, three tries; `--homes`: from approved Homes; `--only`: those mocks of one file),
                             mock-check.ts (a mock in headless Chrome: what is broken, `drawWhole`; `bun run
                             starters:check`, PASS or FAIL; `--caches <folder>` checks a timing run's mocks), backup.sh, make-font.sh
                             (Mockup's font files from Playpen Sans; needs uvx), touch-check.ts
                             (`bun run touch:check`: two fingers in headless Chrome, PASS or FAIL), time-model.ts
                             (one screen model timed alone on 24 live mocks: median, slowest tenth, past 20 s; a folder keeps its caches)
(removed)                    the benchmark, the OpenAI client and more: README.md, *Removed, kept in Git*
recordings/                  the examples' recordings, 28 files; copied into the image
tour/                        the tour's five mocks and its rules, edited by hand; copied into the image
```

## Do not read (large or generated)

`cassettes/*.json`, `recordings/*.json`, `src/packages/web/themes/pico.css`, `src/packages/web/umami/*.js`, `src/bun.lock`, `temp/`,
`backups/`, `process/plans/` (finished plans), and `process/journal/` beyond its latest file. Search
them with grep if you must.

## Layout rules

The repo is organized by lifecycle; the tree is in [README.md](README.md#find-your-way).

- **`src/` is the deployable unit**: `package.json` sits there, and module resolution walks up, so
  all code that imports packages (app and tests) lives under it. Its root files (`package.json`,
  `bun.lock`, `bunfig.toml`, `tsconfig.json`) are permanent; versions live in `bun.lock` only.
- **`spec/` says what, `src/` says how.** Tests read `spec/` by plain path (the prompt test does).
- **`cassettes/` is recorded data**: the model replies the tests replay, one JSON for each of the
  three test files that call a model.
  The prompt bytes are part of every key, so a prompt change means `bun run test:record` (live
  calls, a few cents). Never delete casually.
- **`recordings/` is not re-recorded after a prompt change** (Zel, 2026-12-22): old recordings keep playing. A few wrong mocks
  are drawn again alone with `--only`, when Zel asks.
  `bun run starters:record` ($3) runs only when Zel says so, for many changes at once, with XWZ042's review. An
  [autonomous session](process/autonomous-sessions.md) may run it once, at its end.
- **`temp/`** is git-ignored scratch; the dev server's screen cache lives there.
- **The image takes only what `.dockerignore` lets in** (`src`, `recordings`, `tour`). A new top-level
  folder the server reads must be added there and in the `Dockerfile`, or the deploy fails, and in *Watch Paths*
  in the service's settings at Railway (the list is in README.md, *Host it*), or a change in it does not deploy.

## Before you commit

From `src/`: `bun run check` (`bun test`, offline and quick, then the typecheck). In a fresh worktree
run `bun install --frozen-lockfile` from `src/` first, and for live calls link the keys: `ln -s <main folder>/.env .env` in its
root (without them `test:record` can overwrite the cassettes with nothing). A launch entry started by name from the main folder shows the main
folder's app and board: in a worktree, run its command by hand there, on a port of its own. For UI changes, also look at the running app.

**Touch.** A change to touch, pinch, the wheel, the frame's messages or the canvas's scroll and zoom math
also runs `bun run touch:check` with the demo on 3131 (or pass its `/tour` URL: a laptop mock is too wide for the check): two fingers in headless Chrome over a
mock and over the sky, at full speed; it must print PASS. Unit tests feed made-up points and cannot see a
loop between the fingers and a frame that moves under them; neither can the pane (no two fingers) nor the
iOS simulator (its fingers never showed the jerk real iPhones had). This check fails on the build before
0cbc65c, which shipped that jerk.

**Look at the app.** `PORT=3131 bun run demo` (3100 if no PORT) starts the app on a fresh temporary
copy of a made-up project, a habit tracker, and prints four URLs: the app, and the view, comment and
edit links. Start it in the background and stop it with `kill $(lsof -ti tcp:3131)`. Open the printed
`127.0.0.1` URLs in a browser tab of your own and pass its tabId on every call: other agents share
the pane. Close your tab when you are done: the pane holds about nine.

- It reads no `.env` and clears the model keys, so a model call is impossible: a new mock, Edit,
  Another and Draw again
  fail by design. The seven examples still open: they are recorded.
- You can exercise the tree, Rules (add, change, delete, Undo), the cards (Edit, History with
  Undo and Redo on Habit detail, Info), the tour at `/tour`, Delete, Share,
  Feedback, Export, and the player (walking, holding a part to comment, its pin).
- For live calls use the launch entry `uxwoz-rework` (port 3210, its own cache in `temp/`).
- **A server started before your edit serves the old page.** Restart it, then look.
- The pane cannot click inside a frame the canvas has scaled (send the frame's message by script, or
  zoom to 100% first), pinch, show `confirm()` or `prompt()`, or save a download. A background tab
  paints frames white and pauses animation: front the tab, or check by script.
- The demo project is `src/tests/fixtures/demo-cache.json`; to change it, edit
  `src/scripts/make-demo-cache.ts` and run it.

**Cloud sessions push.** A session on a cloud machine (claude.ai/code) is temporary: unpushed commits
are lost when it ends. There, finished and checked work is pushed to `main` without asking (Zel,
2026-12-15). "Do not push" in a request is for a session on Zel's own machine. An
[autonomous session](process/autonomous-sessions.md) pushes its own branch instead, wherever it runs.

## Design

- **All CSS in `src/packages/web/src/design/` together stays under 700 lines and 52 KB, no file there over
  130 lines, colours only in `tokens.css`.** A change that crosses a cap removes something first.
  `tests/design.test.ts` checks it. To find the file for a look change: a colour is in `tokens.css`, a
  shape in the part's file, a rule two parts share in `base.css`, movement in `motion.css`.
- **One look.** There is no night look: nothing may depend on `prefers-color-scheme`.
- **No design tweak without a request.** Change colours, spacing, fonts, motion or sounds only when the
  user asked for that change. A bug fix keeps the look as it is.

## Before a change

Read the file you change and its line in the code map, plus the section of `spec/behavior.md` or
`spec/code-contract.md` it implements: search for it and read that section, not the whole file. Read
neighbours only when the change crosses into them.

## Parts

Seven parts. A change inside one part reads that part's files and no others; two builders work at the
same time only in different parts.

| Part | Files | Tests | Spec |
|---|---|---|---|
| Engine | core: `models`, `prompt`, `providers`, `generate`, `reader`, `starters`, `recordings`; scripts: `mock-check` | `generate-screen`, `one-screen`, `cut-off`, `reader`, `recordings`, `mock-check` | `prompt-screen.md`, `ui-generation.md` |
| Cache | core: `cache`, `cache-boxes`, `keys`, `tree` | `cache`, `keys`, `sizes`, `boxes`, `tree`, `demo-cache` | contract: Types |
| Server | web: `server`, `body`, `drawing`, `desks`, `public`, `export`, `handout`, `export-page`, `export-hint`, `people`, `mail`, `admin`, `admin-page`, `account`, `tour`; core: `zip` | `server`, `body`, `races`, `export`, `handout`, `desks`, `public`, `people`, `mail`, `admin`, `account`, `signin`, `privacy`, `search`, `backup`, `replay`, `journey`, `bursts`, `tour` | contract: HTTP API, `public.md` |
| Canvas | web: `app`, `state`, `screens`, `nav`, `address`, `canvas`, `bar`, `menu`, `new-project`, `net`, `plain`, `mock-frame`, `back`, `account-ui`, `analytics`, `privacy-page`; core: `frame` | `ropes`, `frame`, `bar`, `address`, `account-ui`, `new-project`, `plain`, `mock-frame`, `back`, `analytics`, `old-browser` | behavior: Top bar to A mock, Navigation |
| Boxes and cards | web: `boxes`, `cards`, `flip`, `voice` | `boxes`, `cards`, `voice` | behavior: The buttons under a mock, Voice, Boxes |
| Sharing | web: `share`, `sharing`, `project-info`, `comments`, `pins`, `player.*` | `share`, `project-info`, `comments`, `pins` | behavior: Sharing |
| Design | web: `design/` | `design`, `fx` | **Design** above |

Facts that cost builders a search:

- On a canvas card `note` is the status line (*Making the change…*).
- The last of an entry's `versions` is the one showing; versions undone wait in `redo`.
- The player's map (`playerMap` in `share.ts`) lists drawn screens only, each with its `parent`, in no
  promised order. Share tokens are hex.
- `guard` in `share.ts` wraps every `/api` route: a route that takes `key`, `app` or `from` is already
  limited to an edit link's own project, view and comment links get 403, and the tour is refused.
- The player's map and the paper the models get copy named fields, so a new field on an entry stays
  private until you add it there.
- A click inside a mock's frame never reaches the page around it. The frame posts messages (see
  Frame messages in the contract); of the keys, only Escape, the zoom keys and ⌘[ ⌘] (Back and Forward) are passed on.
- In the tour (`state.tour`) the page sends no request that changes anything.
- To look at the public app: the launch entry `uxwoz-public` (port 3200, a temporary folder). With no
  `RESEND_API_KEY` the sign-in code is in the server's log. The owner's cookie is per host: be the
  owner on `localhost/?owner=letmein`, visitors on `127.0.0.1` and `<any>.localhost`. All visitors count as one
  network: for more than 3 sign-ups raise *New accounts per IP address* on `/admin`.
- **Open the live site as `https://app.uxwoz.com/?test`**, in every new browser or profile, headless too: a visitor like any
  other, but not counted. The word works on any page (`/tour?test`, `/s/…?test`).

## How a request is built

The lead sizes the request, then runs builders (Opus, each in its own worktree). A small feature
takes a builder 2 minutes, a medium one 3 to 5, a part's rewrite 10 to 15.

- **Small** (one part, about 50 lines): the lead does it, or one builder with no critic. `bun run
  check`, a look, merge.
- **Medium** (crosses parts, or a new route, or stored data): one builder, then one critic on the
  diff while the lead looks at the app. Fixes go back to the same builder.
- **Large**: cut it into medium steps by part. Steps in different parts run together, three at most;
  one critic reads two steps' diffs at once. Write a plan file only when the user must choose
  something first.

Rules that held on 2026-11-24, when ten builders rebuilt the app in an hour and a half:

- A builder's worktree can start behind: its first command is `git merge --ff-only <the lead's branch>`.
- Builders correct their lines in the code map and leave the Parts table to the lead.
- When two builders' steps overlap, merge the first, then send the second back to merge the lead's
  branch into its own and resolve: it knows its changes.
- A critic gets the diff and the spec section, looks for behaviour that is wrong with a failing case
  each, and says so plainly when it finds nothing. Never skip it: builders report green on work with
  real defects.
- Critics' findings go to one fix builder as numbered lists; it reports per number.
- When the work is merged, remove the worktrees and their branches.

Pictures are slow to read. A builder checks the page by its text and by script, and takes two
screenshots at most; the lead looks once before merging. Design work is the exception.

The brief, under 1,500 characters:

```
You are a builder on UX Woz. First run `git merge --ff-only <branch>`, then read AGENTS.md and follow it. Part: <part>.
Feature: <what the user sees, in the user's words; the edge cases that matter; what must not change>.
Done means: the code; tests for <what>; the sentences in spec/<file>; the code map if a line is no
longer true; `bun run check` green; looked at with `PORT=<own port> bun run demo`; committed on your
worktree's branch (do not merge, do not push).
Rules: do not touch <files another builder has>; no design change beyond <x>; no prompt byte changes.
Report, short: what changed (files, lines), what you could not check, what slowed you down.
```
