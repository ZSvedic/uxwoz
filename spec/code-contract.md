# Code contract

This doc owns the shapes the code agrees on: packages, the HTTP API, the stored types, env vars and
the test setup. It does not own what the user sees ([behavior.md](behavior.md)) or the screen format
and model settings ([ui-generation.md](ui-generation.md)).

The app says *mock* and *project*; routes, types and files keep their older names, so a mock is a
`screen` and a project an `app` here.

## Example

```
POST /api/screen  {"app": "A coffee shop ordering app", "action": null, "model": "gpt-6.1-terra-screens", "device": "small-phone"}

{"type":"meta","key":"a coffee shop ordering app","cached":false}
{"type":"chunk","text":"<title>Menu</title><meta name=\"idea\" ..."}
...
{"type":"version","version":{...Version}}
{"type":"done","entry":{...CacheEntry, "versions":[{...}]}}

POST /api/screen  {"app": "A coffee shop ordering app", "action": "@cart: The cart with its items", "from": "a coffee shop ordering app", "label": "Cart"}
(the click settles the mock it came from: its filing starts, and the new mock waits for it, 5 s at most)

GET /api/map?app=A%20coffee%20shop%20ordering%20app&wait=1      (answers once filing and a visit are done)
{"root":"a coffee shop ordering app","entries":[...],"boxes":{...Boxes},"past":{"components":[],"rules":[{"what":"Filing after home","at":"…"}],"data":[]},"filing":false,"visiting":false}
```

## Packages

- `@uxwoz/core` (`src/packages/core`): models, prompt, provider streaming, screen cache with the
  boxes, filing, the fixer, cache keys, frame page (with paste by ID and the current link) and devices. `frame.ts`, `keys.ts`, `models.ts` and `tree.ts` run in the browser too, so they use
  no Node or Bun APIs; `reader.ts` reads a reply with Bun's HTMLRewriter and is server only.
- `@uxwoz/web` (`src/packages/web`): `Bun.serve` server, the page (`index.html`, `app.ts`
  as the entry, `state.ts`, `screens.ts`, `nav.ts`, `cards.ts`, `bar.ts`, `menu.ts`, `net.ts`, `canvas.ts`,
  `boxes.ts`, `sharing.ts`, `comments.ts`, the CSS in `design/`, bundled by Bun's HTML import), the player (`player.html`,
  `player.ts`, `pins.ts` (shared with the app), its CSS in `design/player.css` on the shared tokens), the design sheet (`design/sheet.html`, `design/sheet.ts`), the share routes (`share.ts`), the desks (`desks.ts`), the tour (`tour.ts`, reading `tour/`), and the themes in `themes/`.

- `src/scripts/bench/`: the design benchmark. It draws through `createServer` with the option `bench`
  (extra OpenRouter models, a deadline, max tokens); the system prompt is the app's.
  Only these scripts set it; without it the engine sends the bytes it always sent.

There are no runtime dependencies; `@types/bun` and `typescript` are dev-only.

## HTTP API

The server listens on 127.0.0.1 by default (`UXWOZ_HOST`). Every POST must be `application/json` (else 415) and must not
come from another origin (`Origin` or `Sec-Fetch-Site: cross-site`, else 403), so no other web page
can spend model credits. The `Origin`'s host is compared with the request's host (`X-Forwarded-Host` when a proxy sets it, else `Host`), scheme left out,
so a proxy that ends HTTPS and forwards plain HTTP still passes; a request with no `Origin` passes.
A link the server builds (a share's `url`, the player's `og:image`) uses the request's public origin: the
scheme from `X-Forwarded-Proto` (its first value) when present, else the request's own, and that same host.

- **Desks**: every `/api` request works on one person's desk, a screen cache with its own filing chains
  and visits, and no route can name another's. `createServer`'s `who(req)` says whose request it is
  (default: always `owner`, the cache it is given). Any other id must be 16-40 lowercase hex, else
  400; it opens `<dir>/<id>.json` (today's format) on its first request, where `dir` is the option
  `usersDir`, else `UXWOZ_USERS_DIR`, else `users/` beside the cache file (`server.ts` run directly;
  no dir keeps it in memory), and closes after 10 idle minutes, saved first, never while its filing or
  a visit runs. A share token (`/s/:token`, `/api/s/*`, `x-uxwoz-share`) finds its desk with
  `whose(token)`: the owner's and the open ones are searched (in public mode the owner's, then the
  person the share index names, opened if closed: spec/public.md), and an edit link works on its desk.

- `GET /healthz` → 200 `ok` (text) for the host's health check: open with `UXWOZ_OWNER` set, touches nothing.

- `GET /api/config`: models (id, label, costEstimated), themes (`mockup`, `clean`), devices (id,
  label, width: the four sizes; the two older ones are not offered), and the default model, theme and device; `warning` when the cache file is from a
  newer app (it is left alone and nothing is saved).
- `POST /api/screen {app, action?, model?, device?, from?, label?}`: a new screen, as an NDJSON
  stream of one design: `meta`, `chunk`*, `version`, `done` with the screen, or `error`. A project's
  first screen (no `action`) is asked with `SEED_RULES` after the 2026 line (`drawRequest`'s `seed`);
  no other call is. `generateScreen`'s `done` carries the rules read from the HTML's
  `<meta name="rule" content="<id>: <text>">` tags (`screenRules` in `frame.ts`, read as `screenIdea` reads the idea:
  the ID lowercased; a tag with no ID or no text gives none; the tags stay in the screen and never show), and the
  server adds them to Rules with `setBox(..., 'filing')` in one group named *Home picked the rules*;
  a refused one is logged and left out. Then, for that Home only (not the second of two drawn at
  once), `adoptDrawn` makes each part drawn in place under an unknown component ID (`drawnParts`:
  with visible text, outermost, the ID not used before) a component by `filing`, as filing's apply
  does: the part's HTML less its `data-component`, each element with `aria-current` losing it and,
  without a `data-action`, taking `data-action="@<the screen's name>"` (`currentAsLink` in `frame.ts`,
  which filing's `component ID from part N` uses too), and the screen keeps
  `<div data-component="id"></div>` in its place (`cutParts`, shared with filing). When either
  changed the boxes, `done` has `filing: true`, and the page fetches the map as after a filing. A
  recorded Home matches its stored design with its drawn parts cut. An `error`'s
  `message` is plain words the page puts after *Could not draw this mock:*, never a provider's own error
  or its JSON (only the server's log keeps that; `plainOf` in `drawing.ts`): *the model is busy, try
  again in a minute* (an HTTP error or a stream error from the provider), *the model took too long, try
  again* (the 20 s deadline), *the design came back unfinished, try again* (cut off, empty), *live
  designs are not set up on this server* (no key), and *something went wrong, try again* for anything
  else (a reply that does not parse, a network error). Only the meter's words (`Refusal`) pass as they
  are; the benchmark (`bench`) keeps the provider's. `action` is
  `@name: prompt`, `@name` alone (a screen the mockup has or plans; one with no plan is made from the
  name and `label`); anything else but `home` is 400. A screen with that name is a cache hit: `meta`
  (cached true) and `done` only. `device` counts for a first screen only: every later screen takes
  the first screen's. `from` is the key of the screen clicked in and `label` the control's text: they
  are the new screen's parent, and the server settles `from` first (below). The design is stored
  when it finishes and makes the screen. One that finishes after the screen clicked in or its mockup
  was deleted (the cache remembers when each key was deleted) is dropped. A `from` that is not a
  drawn screen gets `error` before any model call, and so does a later screen of a mockup without a
  first screen. 400 on an empty or too long `app` (2,000) or `action` (500), or an unknown model or
  device. A retired model's id (`RETIRED_LABELS`, sent by a tab left open across a release) reads as
  the default on every route that takes a `model`. A closed browser connection aborts the model call.
- **Settling**: a screen is settled the first time the user clicks on from it, and again after a new
  design of it (`CacheEntry.settled` holds the `createdAt` of the version that was filed). `POST
  /api/screen` settles its `from`; `POST /api/settle {key}` does the same for a click that leads to
  a screen already drawn, and answers `{entry, filing, visiting}` at once (404 for an unknown
  screen; a settled one answers with `filing: false`). Settling starts filing in the background,
  and on the 5th screen of the mockup settled for the first time since the last visit of any kind
  (`VISIT_EVERY`; `mocksToVisit` in core's `keys` compares `boxes.settled` with `boxes.visitedAt`, the
  count when the last visit began) a visit after it. The fixer's notes say the same count. A file
  from before `visitedAt` gets the last multiple of 5 up to `settled` when it loads.
- **Filing** runs when a screen is settled and after a screen's Edit (whose `done` event has `filing: true`), on
  the background model GPT-6.1 Terra, one filing per mockup at a time. It applies the reply's lines
  to the boxes (`applyFiling` in `core/src/filing.ts`) and refuses, in the server log and in the
  screen's `filed.refused`, a bad or used ID, a line over 120 characters, a full box, a part that is
  not there, a row with no table above it or naming another table, the rows of a refused table. A
  row joins the table above it whatever ID it names. A new screen or a revise waits for a running filing at most 5 s (`fileWaitMs`) before
  its model call, after its `meta` event.
- **A visit** of the fixer (`visitPaper` and `applyVisit` in `core/src/fixer.ts`) takes its turn in
  the same chain, so filing and the fixer never change the boxes at once. Terra reads the paper and
  the screens whose newest version is newer than the last visit, oldest first, parts numbered
  (code's numbers only: `numberParts` drops any a model wrote). The visit's forms are its own
  (merge, remove, add component, redraw a screen or a component) and filing's rule, table and row
  lines (`boxLines`, shared with filing; `parseFiling` takes an optional `add `). Its lines are
  applied with refusals in `visits[].refused`: no such entry, an entry `by: 'user'` (except in the
  box of an Edit, below; a component the user wrote is redrawn only in an Edit of Components), two IDs of
  different boxes, a used ID, a part not there, a second redraw of one screen, more than 5
  redraws (`MAX_REDRAWS`, a cost limit), a screen being drawn. A merge removes the newer
  entry of the two; a component removed this way leaves its HTML in place (`removeComponent`). The
  reply is dropped when the mockup was deleted or started over after the visit began. Redraws then
  run at once, as `/api/revise` Edits on the screen's own model that start no filing, skipping a
  screen with a version newer than the visit; their versions have `by: 'fixer'`, and a redrawn
  component keeps its `by`. They join the visit's one change of the boxes (`Applied.group`). A visit
  asked for while one runs (Run fixer, the 5th settled screen) comes after it. Start over and
  deleting the mockup stop them. The next visit reads what changed since the last visit that did
  not fail. The map's `filing` counts filings only, so a visit in the chain is `visiting`.
- **An Edit of a box** is a visit with `ask: {box, text}`: the request names the box and the
  user's words just before the visit's last line, and the note keeps `ask`.
- **Box states**: each box (components, rules, data) keeps its last 10 states (`BOX_STATES`), one
  before each change, with `what` that change was and `at` when; `cache.group(fn, change?, what?)`
  makes a filing (*Filing after home*), a visit with its redraws (*Visit*, or *Edit: …* for an Edit
  of a box), or an Undo of a visit one change, and the outermost group names it; a user's change
  is named by what it did (*You changed score-direction*). They are saved in the cache file under `states`, by mockup. An Undo that drops
  a component pastes its HTML into the screens that paste it; no Undo frees an ID (`gone` keeps
  every ID it drops).
- `POST /api/revise {key, change?, prompt?, model?}`: one new version of a drawn screen or a
  component (a component takes `change` only, else 400), streamed like `/api/screen` (`meta`,
  `chunk`*, `version`, `done`). With `change` (1-1,000 characters) it is an Edit: the model gets the
  showing version's HTML and the change, and the version stores it as `feedback`. With neither it is
  Another: a design from the screen's own prompt with `ALTERNATIVE_REQUEST` added, and
  `CacheEntry.draws` goes up by one. With `prompt` (1-500 characters) it is Draw again: the prompt
  becomes the screen's `action`, the design is drawn from it, and `draws` is 1; for the first
  screen the mockup takes the prompt as its name (every key of the mockup changes, the IDs in its
  address stay), 409 when the person has another mockup of that name. A new version goes to the end
  of `versions` after any `redo` ones, and the oldest goes past 10 (`VERSIONS`). All keep the
  screen's device. 400 on a bad `change`, `prompt` or model, 404 for an unknown screen, 409 while
  the screen is being drawn; `error` if the model fails or the screen was deleted meanwhile.
- `POST /api/undo {key, at?}`: show another version. Without `at`, the one before the one showing;
  with `at` (a version's `createdAt`), that one, so Redo sends the next one's. Versions newer than
  the one showing move to `redo`, so the last of `versions` is always the one showing. Undo of an
  Edit also takes back what filing added from it (`takeBackFiling`). `{entry, root, entries,
  boxes, …}` (the entry and the map), or 404 when there is no such version.
- `GET /api/map?app=…[&wait=1]`: `{root, entries: CacheEntry[], boxes: Boxes, past, filing, visiting}`
  (`past`: each box's changes that Undo can take back, oldest first, `{what, at}`)
  for one mockup, oldest first, components included; with `wait=1` once its running filing and
  visit, redraws included, have finished (at most a minute). Levels, the
  tree and planned screens are not stored: `screenTree` and `plannedScreens` in `core/src/tree.ts`
  work them out (server and browser).
- `GET /api/apps`: `{apps: {app, id, name?, screens, updatedAt}[]}`, every mockup once as first typed (`name`: the name the model gave Home, while it has one),
  most recently changed first, for the Recent mockups lists; `id` is the mockup's ID in its address,
  which the page looks up there.
- `GET /m/:mockup`, `GET /m/:mockup/:screen`, `GET /tour` and `GET /tour/:name`: the app's page, as
  `/` serves it (the same gate); the page reads the IDs from its address (`web/src/address.ts`). A
  `:screen` that starts with `box-` names a box.
- `GET /api/tour`: the tour as `/api/map` sends a mockup, read from the folder `tour/` at each
  request (`web/src/tour.ts`): `<name>.html` is a screen whose name is the file's (`home.html`
  first), its `<title>` the screen's title; `rules.md` and `data.md` in the form Export writes;
  `components/<id>.html`; `notes.md`, whose lines are the changes of one visit. Parents come from the
  links, as in any mockup. Every other route refuses the tour's `app` (404), so nothing changes it.
- `GET /api/export?app=…`: the mockup as a zip (`application/zip`, stored entries, written by
  `core/src/zip.ts`), `Content-Disposition: attachment; filename="<slug>.zip"`, the slug being the
  prompt's letters, digits and dashes (40 at most, cut after a whole word when that keeps 20 or more; else cut at 40). It holds one folder, `<slug>/`, with `HANDOFF.md`,
  `README.md`, `rules.md`, `data.md`, `components.md` and `screens/<name>.html` per drawn screen
  (the showing version, components pasted, Pico and `mockup.css` inlined, vh as pixels of the device's
  height, centred on a grey page, our link script in place of the frame's); see
  [behavior.md](behavior.md#export). 404 for a mockup with no drawn first screen.
- `GET /api/backup`: the whole screen cache, the same bytes `save()` would write to the cache file
  now (every mockup, the boxes, the shares, feedback and trips), as `application/json` with
  `Content-Disposition: attachment; filename="screen-cache.json"` and `Cache-Control: no-store`; it
  changes nothing. The owner's only (see Sharing): never through a share link of any role. A file
  saved from it loads as `UXWOZ_CACHE_FILE`. In public mode it is a zip instead (see
  [public.md](public.md#routes)).
- `POST /api/delete {key}`: delete a screen. Screens the first screen reached before and no longer
  reaches (through the clicks that made screens and the buttons in each screen's newest version) go
  too; a screen whose first click came from a screen that is gone takes the screen that reaches it
  now as its parent. Deleting the first screen deletes the mockup. `{removed, root, entries}`: the
  keys removed and the whole mockup as `/api/map` sends it; 404 if unknown.
- `POST /api/delete-app {app}`: delete every screen, component and box of a mockup; `{removed}`, the
  number of screens.
- `POST /api/box {app, op, box, id?, text?, columns?, rows?}`: the user's box edits. `op` `add`,
  `set` or `delete` on `box` `rules` (`text`) or `data` (`columns`, `rows`); a new entry's ID comes
  from `text` (the sentence, or the table's name). `op: 'seen', box, ids?` (also `components`, and
  `notes` with visits by `at`) clears the new marks. `op: 'undo', at, i` undoes change `i` of the
  visit that began at `at` (`undoChange`); 400 when it was undone, its version is gone or its box is
  full, or the entry is no longer the fixer's (`you changed X since`); an entry already back or gone
  counts as undone. `op: 'undo-box', box` puts a box back as it was before its last change
  (`undoBox`; 400 when there is nothing to undo). For `notes` it undoes the newest visit not undone
  yet (`undoVisit`): changes it cannot undo are skipped, the visit is marked `undone`, and the map
  comes back with `error` saying the first skip. `op: 'visit'` asks for a visit now (after the
  running one, if any); `op: 'edit', box, text` (1-1,000 characters) starts an Edit of the box.
  Both 409 with why: *Wait for Home.*, or for an Edit *The fixer is visiting now*. The whole mockup as `/api/map` sends it; 400 with `{error}` for a refused edit, 404 for
  a mockup with no first screen. A component is deleted with `/api/delete`, changed with
  `/api/revise`, undone with `/api/undo`.
- **Sharing** (`web/src/share.ts`): `POST /api/share {app, role, cap?, theme?}` makes a link (`role` view,
  comment or edit; `cap` 1-1,000, default 20, edit only) and answers the `Share` with its `url`; 404
  before the first screen is drawn. `GET /api/shares?app=` → `{shares, feedback, trips, theme}`.
  `POST /api/share-theme {app, theme}` → `{ok}` keeps the theme the owner works in (`mockup` or
  `clean`, else 400) as the project's `Shared.theme`, stored only for a project with links; the
  owner's page sends it with a new link, when the theme is switched, and when the project's links
  load in another theme. `theme` is `mockup` where none is kept. `POST /api/unshare
  {token}` (404 if unknown). `GET /s/:token` serves the player (`player.html`), or the app for an
  edit link, from the hidden routes `/_player` and `/_app`; 404 for a revoked link. A visitor's
  routes: `GET /api/s/:token/map` → `{role, app, theme, root, components, screens: {key, name, title, html,
  device, parent}[]}` (drawn screens' showing versions and their tree parents only; it counts an
  open in memory; a GET never writes the file), `POST /api/s/:token/feedback {visitor, name, kind,
  screen, text?, about?, tag?, nth?, up?, label?}` → `{ok, id}` (`kind` comment, thumb or done; 400
  *Type your name first.* without a `name`, for a text over 1,000 characters, or an empty one but a
  thumb; 404 for a screen not in the mockup; `about` is kept to 120 characters, `tag` to 20 lower case
  letters and digits, `nth` to an integer 0-999, `label` to 80; a comment with `label` is one at a dead
  control), `GET /api/s/:token/feedback?visitor=` → `{feedback}` (that visitor's own comments,
  thumbs and answers with `resolved`; empty for an unknown or malformed visitor; never another
  visitor's), `POST /api/s/:token/trip {id, visitor, name, screens, dead}` (400 without a `name`;
  replaces the trip with that id; at most 50 screens and 50 dead clicks). All three are 403 for a view
  link. A mockup keeps 500 of each: comments, thumbs, answers (Done, and the old dead controls), trips.
  The two POSTs save the file at most once a second. `POST /api/feedback {app, id, resolved}` (the
  owner only: 403 through an edit link) sets or clears a comment's `resolved` → `{ok}`; 404 for an
  unknown id. Every request body is at most 64 KB (`maxRequestBodySize`).
- **An edit link**: its page sends `x-uxwoz-share: <token>` on every `/api` call. It may use
  `/api/config`, `/api/apps` (its mockup only), `/api/map`, `/api/screen`, `/api/settle`,
  `/api/revise`, `/api/undo`, `/api/box` and `/api/delete`, each for its own mockup only: the mockup
  is a GET's `?app=`, or a POST body's `app` or the first part of its `key`; a POST whose `app` or
  `key` is not a string, or whose `?app=` names another mockup than its body, is 403. It may not use
  `/api/share`, `/api/shares`, `/api/share-theme`, `/api/unshare`, `/api/feedback`, `/api/delete-app`, `/api/backup`, `/api/admin`, or `/api/delete` of
  its first screen (all 403). Its budget (`cap`) counts each call that makes a model work: a new
  screen that is not a cache hit, a `/api/settle` that starts a filing, `/api/revise`, and `/api/box` with `edit` or
  `visit`. A unit is taken before the call and given back when the call is refused; past the cap,
  429 *This link's budget is used up.*
- **The owner**: with `UXWOZ_OWNER` set, `/`, `/m/…`, `/tour/…`, `/design`, `/admin` (public mode) and every `/api` route but `/api/s/*` need the cookie
  `uxwoz_owner=<secret>` (401 on the API, a one-line 403 page on `/` and `/design`; `/og.png` and share links
  answer everyone); `/?owner=<secret>` sets it
  (`HttpOnly; SameSite=Lax`, and `Secure` when the public origin is https) and redirects to the same path without it. The server fetches the
  pages it proxies from itself (`127.0.0.1` and its port), never from the request's Host.
- `GET /design`: the design sheet, built from the app's own CSS and classes on static markup: the logo, every
  colour token, type, controls, surfaces, motion, and a ▶ per sound.
- `GET /og.png`: the share preview image (1200×630, `design/brand/og.png`) that `player.html`'s `og:image` names.
- `GET /themes/{pico,mockup}.css`: the stylesheets. Theme `clean` is `pico.css`; `mockup` is
  `pico.css` followed by `mockup.css`.
- `GET /themes/comic-neue-{400,700}.woff2`: Mockup's font, to any origin
  (`Access-Control-Allow-Origin: *`), `Cache-Control: public, max-age=31536000, immutable`.

## Frame messages

The script we add to every screen talks to the app with `postMessage`; the app accepts a message
only from a card's own frame.

```ts
{ uxwoz: 'action', prompt, label, part, key } // a real click on a control with an action prompt
{ uxwoz: 'open', url, key }               // a real click on a link to a full web address (http or https): the app opens it in a new tab
// `key`: the one the app gave `framePage` for this load; the app drops 'action' and 'open' without it. The frame's
// script holds it out of the mock's script's reach and sends these only for a trusted event (`isTrusted`).
{ uxwoz: 'touch' }                   // any press in the screen: it becomes the current screen
{ uxwoz: 'key', key, code, shift, mod } // a zoom key (⌘/Ctrl with + − 0), ⌘[ ⌘], ⇧1 outside a text field,
                                     // or Esc: the app handles it as if pressed outside the screen
{ uxwoz: 'scroll', above, below, min?, max?, h? } // whether content lies beyond the frame's top and bottom edge, at
                                     // load and as it changes: the card's scroll corners, and the pins asked for again;
                                     // min, max: for a component's card in its box (framePage's `natural`), its
                                     // min-content and max-content widths and h, its height at its width now,
                                     // a pinned bar in the flow; none while it streams (canvas's componentWidth
                                     // and componentHeight size its card)
{ uxwoz: 'wheel', dx, dy }           // a scroll over the screen that nothing in it can take: the canvas pans;
                                     // also the rest of a one-finger swipe once the page under it is at its
                                     // end, its steps measured on the device's screen (swipeStep)
{ uxwoz: 'zoom', dy, x, y }          // Ctrl/Cmd + scroll or a pinch over the screen, at (x, y) in
                                     // the frame: zooms the canvas around that point
{ uxwoz: 'pinch', x, y, d, sx, sy, sd, start } // two fingers over the screen: their middle and spread
                                     // `d` in the frame, and the same on the device's screen (sx, sy, sd);
                                     // the first step is put on the window by the frame's place, the later
                                     // ones by the screen's points (pinchPoint), so the frame moving under
                                     // the fingers does not count; the canvas follows the middle and, once
                                     // the spread changed by more than 5% (touchStep), zooms by how it grew
{ uxwoz: 'part', text, tag, nth, x, y, w, h } // the part clicked after the page sent { uxwoz: 'name-part' }:
                                     // its words (60 characters), tag, place among the parts with the same
                                     // tag and words, and its rectangle in the frame's own pixels; while
                                     // picking, the part under the pointer has an outline
{ uxwoz: 'located', n, spots: [{ id, x, y, w, h, side }], away: [id] } // the answer to locate (n echoed): an
                                     // anchor not found, or outside the frame's view, has no spot; `away` names the
                                     // ones found outside the view (their part is still there, its pin hides);
                                     // `side` ('tl' | 'tr' | 'bl' | 'br') is the part's corner its pin sits on,
                                     // chosen in the anchors' order (pinBoxes, pinSide); none means 'tl'
```

A frame has its device's size and scrolls inside, so it reports no size; one finger on it moves the
canvas only once the page under it can scroll no further that way. An `action` also carries `part`, the control clicked as above. The page sends the frame
`{ uxwoz: 'name-part' }` to pick a part, `{ uxwoz: 'name-part', off: true }` to stop picking, and
`{ uxwoz: 'locate', anchors: [{ id, text, tag, nth }] }` (at most 200) to find parts again: the `nth`
element with that tag and words (the first if there are fewer), else the first part of any tag with
those words. `locate` may carry `n`, a number the page bumps for each screen it shows; `located` echoes it
back, so the page drops a late answer about the screen before. While a screen streams, the page sends
`{ uxwoz: 'stream', html }`: the reply's finished parts so far (`finishedParts`, components pasted, then
`inert`: no script element, no `on…` attribute, no `srcdoc`), which the frame parses in a template and
grows into its `main` in place (`growInto`). The frame keeps the parts it was last given and compares
those with the new ones, not its live page: a node whose source did not change is kept as it is (a
`details` opened while streaming stays open), so what shows neither moves nor flashes. A streaming page is loaded once, at its first
parts; a page that has not loaded yet gets the latest parts when it does; the final page and a new theme
load a page again. A final page ignores `stream`. The frame accepts these from its parent only and
does nothing until asked.

## Types

```ts
CacheEntry { key; app; action: string | null; name?: string; parent: { key; label } | null;
             versions: Version[]; redo?: Version[]; draws?: number; settled?: string; filed?: { at; screen; ms; costUsd; added; changed; refused; error? } }
             // filed: the screen's last filing, shown in its Info
             // mid (the first screen only): the mockup's ID in its address, 6 of [a-z0-9], unique in the cache;
             // sid: the entry's ID in the address, 2-4 of [a-z0-9], unique in its mockup. Made from a hash
             // (the prompt and its first design's time; the key) where missing or taken twice, at load and save.
             // name never changes: "home" for the first screen, else the one in the link that
             // opened it ("@sleep-report: …"); unique in the mockup; links use it as "@sleep-report".
             // action is the screen's prompt (without "@name: "). parent is the screen and
             // click that first made it.
             // A planned screen (plannedScreens) has the same shape with no versions; it is never stored.
             // The last of versions shows. redo holds the versions newer than it, oldest first, after
             // an Undo; versions and redo together keep 10. draws counts the designs drawn from the
             // current prompt (an Edit is not one). settled is the createdAt of the version filed.
             // A version 5 file's proposals (an open A OR B) load as versions: B, then A, which shows.
             // A component has kind: 'component', its ID as name, where it belongs as action,
             // the screen it was taken from as parent, and by, at, seen (as Mark); its key is
             // normalize(app) + ' » #' + ID. It is in no tree; its links count where it is pasted.
Mark       { by: 'filing' | 'fixer' | 'user'; at; seen }   // who last wrote an entry, when, and whether its box was looked at since
Boxes      { rules: (Mark & { id; text })[]; data: (Mark & { id; columns: string[]; rows: string[][] })[];
             gone: { components, rules, data: string[] }   // IDs used and deleted, never used again
             visits?: Visit[]; settled?: number;   // the fixer's last 20 visits, oldest first; screens settled so far (`picks` in a version 5 file)
             visitedAt?: number }                 // `settled` when the last visit began
Visit      { at; ask?: string; undone?: boolean; ms; costUsd; screens; changes: Change[]; refused: string[]; error?; seen }
Change     { text; note?; undo?: Undo; undone? }   // text says what changed: "merged a into b"
Undo       { put: box; entry; index } | { drop: box; id } | { key; createdAt }
           // put a removed or changed entry (a component's whole CacheEntry) back; delete an added one; drop a redraw's version
Version    { html; model: ModelId | a retired id; servedModel; createdAt; costUsd: number | null;
             costEstimated; firstChunkMs; totalMs; finishReason; device?: Device;
             name?; idea?; links?: Link[]; feedback?; prompt?; by?: 'fixer' }
             // name comes from the model's <title>, idea from its <meta name="idea">, links from its data-action
             // controls: the server reads a finished reply once (reader.ts, Bun's HTMLRewriter) and stores them;
             // a version made otherwise (a part filed, the tour) or whose HTML changes (a paste placeholder put
             // in, a component inlined) gets its links at save, an older file's versions at load (name and idea
             // are not filled in, so no label changes);
             // feedback is the Edit request that made this version, by: 'fixer' when a visit asked;
             // prompt is the new words of a Draw again
Link       { action; label } | { component; links: Link[] }
           // a control with data-action, its action ("@name: …", "back", words) and its words (aria-label, value or
           // its text in the reply), in the order they come; or a place with data-component that pastes a component,
           // with the links it holds itself (its own data-action first). The reply is read as a browser reads it:
           // comments, <textarea> and <noscript> hold no links or rules, a <meta> takes its attributes in any order,
           // an element with no end tag ends with its parent; a script's text is read too (controls and places), as
           // a script writes them; a place still open when the reply ends holds only its own action, as
           // pasteComponents pastes over its opening tag alone. The tree (shownLinks) takes the component's links in the place, three levels deep
           // as pasteComponents pastes its HTML; a place of an unknown ID keeps its own; a control's words are never
           // read from a pasted component
Shared     { shares: Share[]; feedback: Feedback[]; trips: Trip[]; theme? }   // per mockup, in the cache file under `shared`;
           // theme: the one the owner works in, which the links show (none: mockup)
Share      { token; role: 'view' | 'comment' | 'edit'; createdAt; cap?; used; opens }   // token: 32 hex characters
Feedback   { id; at; visitor; name; screen: key; title; kind: 'comment' | 'thumb' | 'dead' | 'done'; text?; about?; tag?; nth?;
             up?; label?; resolved? }   // id: 16 hex, given on load to old entries; 'dead' is read, no longer
             // written; about, tag, nth: the anchor; resolved: when the owner resolved it
Trip       { id; visitor; name; at; screens: string[]; dead: string[] }   // the last 500 feedback and trips are kept
TreeNode   { level; parent: key | null; label }
             // from screenTree: level 1 is the first screen, the fewest clicks from it otherwise; the
             // canvas's rows and the dropdown's indent, never shown as a number
ModelId    'gpt-6.1-terra-screens' | 'gpt-6.2-sol' | 'gemini-4-hydrogen' | 'claude-sonnet-5.5' | 'claude-haiku-5.5'
           | 'deepseek-v4.1-flash' | 'gpt-6.1-terra'
           // the screen models in the chooser's order; a version keeps a retired id ('gpt-6-luna-fast',
           // 'gpt-6.1-sol-ultrafast'), named by `modelLabel` from `RETIRED_LABELS`
           // 'gpt-6.1-terra' is the background model (filing, the fixer): never a screen model, never in
           // /api/config; Terra as a screen model is 'gpt-6.1-terra-screens', through OpenRouter
Device     'small-phone' (360 × 500 px) | 'large-phone' (412 × 620) | 'laptop' (1280 × 560) | 'monitor' (1920 × 780):
           the frame of every screen of the mockup. 'phone' (390 × 844) and 'desktop' (1024 × 768) are read
           from mockups made before, never offered
key        normalize(app) for the first screen, normalize(app) + ' » @' + name for any other
           (version 3 and 4 files also hold screens under normalize(app) + ' » ' + normalize(prompt));
           normalize turns » into >; action "home" or "@home" means the first screen
```

## Env vars

Read from the repo-root `.env` by `bun --env-file=../.env`; the browser never sees them.

| Var | Use |
|---|---|
| `OPENROUTER_API_KEY` | every model: the six screen models (GPT-6.1 Terra, GPT-6.2 Sol, Gemini 4 Hydrogen, Claude Sonnet 5.5, Claude Haiku 5.5, DeepSeek V4.1 Flash) and GPT-6.1 Terra in the background (filing, the fixer) |
| `OPENAI_API_KEY` | not needed: only the archived direct OpenAI client reads it, and no model uses that client |
| `PORT` | server port, default 3000 |
| `UXWOZ_HOST` | listen address, default `127.0.0.1` |
| `UXWOZ_CACHE_FILE` | screen cache `{version: 7, entries, boxes, states, shared}`, default `temp/screen-cache.json` |
| `UXWOZ_USERS_DIR` | people's caches, `<id>.json` each (see Desks), default `users/` beside the cache file |
| `UXWOZ_OWNER` | the owner's secret: when set, only a browser with its cookie uses the app (see Sharing) |
| `UXWOZ_PUBLIC`, `UXWOZ_URL`, … | the public app: see [public.md](public.md#mail) |
| `UXWOZ_RECORD` | `1` makes tests call the live APIs and rewrite `cassettes/` |

## Tests

`bun test` runs `src/tests/*.test.ts`. Model calls go through `tests/cassette.ts`, which replays
`cassettes/<test file name>.json` keyed by a hash of URL and request body; `tests/no-network.ts` makes any
other non-localhost call throw. Two test files call models and have a cassette of the same name:
`generate-screen.test.ts` and `server.test.ts`. The others use a fake provider.
