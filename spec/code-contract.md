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

GET /api/map?app=A%20coffee%20shop%20ordering%20app
{"root":"a coffee shop ordering app","entries":[...],"boxes":{...Boxes},"past":{"rules":[{"what":"Home picked the rules","at":"…"}]}}
```

## Packages

- `@uxwoz/core` (`src/packages/core`): models, prompt, provider streaming, screen cache with Rules,
  cache keys, frame page and devices. `frame.ts`, `keys.ts`, `models.ts` and `tree.ts` run in the browser too, so they use
  no Node or Bun APIs; `reader.ts` reads a reply with Bun's HTMLRewriter and is server only.
- `@uxwoz/web` (`src/packages/web`): `Bun.serve` server, the page (`index.html`, `app.ts`
  as the entry, `state.ts`, `screens.ts`, `nav.ts`, `cards.ts`, `bar.ts`, `menu.ts`, `net.ts`, `canvas.ts`,
  `boxes.ts`, `focus.ts`, `sharing.ts`, `comments.ts`, the CSS in `design/`, bundled by Bun's HTML import), the player (`player.html`,
  `player.ts`, `pins.ts` (shared with the app), its CSS in `design/player.css` on the shared tokens), the design sheet (`design/sheet.html`, `design/sheet.ts`), the share routes (`share.ts`), the desks (`desks.ts`), the tour (`tour.ts`, reading `tour/`), and the themes in `themes/`.

There are no runtime dependencies; `@types/bun` and `typescript` are dev-only.

## HTTP API

The server listens on 127.0.0.1 by default (`UXWOZ_HOST`). Every POST must be `application/json` (else 415) and must not
come from another origin (`Origin` or `Sec-Fetch-Site: cross-site`, else 403), so no other web page
can spend model credits. The `Origin`'s host is compared with the request's host (`X-Forwarded-Host` when a proxy sets it, else `Host`), scheme left out,
so a proxy that ends HTTPS and forwards plain HTTP still passes; a request with no `Origin` passes.
A link the server builds (a share's `url`, the player's `og:image`) uses the request's public origin: the
scheme from `X-Forwarded-Proto` (its first value) when present, else the request's own, and that same host.

- **Desks**: every `/api` request works on one person's desk, a screen cache with the designs it
  draws, and no route can name another's. `createServer`'s `who(req)` says whose request it is
  (default: always `owner`, the cache it is given). Any other id must be 16-40 lowercase hex, else
  400; it opens `<dir>/<id>.json` (today's format) on its first request, where `dir` is the option
  `usersDir`, else `UXWOZ_USERS_DIR`, else `users/` beside the cache file (`server.ts` run directly;
  no dir keeps it in memory), and closes after 10 idle minutes, saved first. A share token (`/s/:token`, `/api/s/*`, `x-uxwoz-share`) finds its desk with
  `whose(token)`: the owner's and the open ones are searched (in public mode the owner's, then the
  person the share index names, opened if closed: spec/public.md), and an edit link works on its desk.

- `GET /healthz` → 200 `ok` (text) for the host's health check: open with `UXWOZ_OWNER` set, touches nothing.

- `GET /api/config`: models (id, label, costEstimated), themes (`mockup`, `clean`), devices (id,
  label, width: the four sizes; the two older ones are not offered), and the default model, theme and device; `warning` when the cache file is from a
  newer app (it is left alone and nothing is saved).
- **A project's id** (`app` everywhere; `keys.ts`): one sentence may have a project at each size. The first is the
  sentence alone; a further one is `sizedApp(sentence, device)`, `A plant care app. [small-phone]`. Requests, keys,
  storage and share links go by the id (the first no project has: with the size twice when an older sentence has it typed in); what a model or a person reads, and every comparison with a starter's
  prompt, by `sentenceOf(app)`. An id and its key read the same (`sizeIn`, `sentenceKey`), and a sentence never
  ends in a size: one typed there is taken as the size. The length limits count the sentence (`appFits`).
- `POST /api/screen {app, action?, model?, device?, from?, label?}`: a new screen, as an NDJSON
  stream of one design: `meta`, `chunk`*, `version`, `done` with the screen, or `error`. A project's
  first screen (no `action`) is asked with the app, the device and `SEED_RULES` only (`drawRequest`'s
  `seed`); no other call is. Every other request gives
  the screens and lines, Rules as a list and Home's showing HTML (`Paper.home`, its rule tags left out; left out when the
  screen asked for is Home). `drawRequest` (in `prompt.ts`) adds the HTML of the screen clicked from (left out when that is Home) and, for
  Another, the design showing; `editRequest` adds the screen as it is now instead. Then comes the job: see [prompt-screen.md](prompt-screen.md). `generateScreen`'s `done` carries the rules
  read from the HTML's `<meta name="rule" content="<id>: <text>">` tags (`readReply` in `reader.ts`:
  the ID lowercased; a tag with no ID or no text gives none), and the version's `html` leaves every
  rule tag out, with the spaces and one line break after it (`withoutRules`; `recordedHtml` gives a
  recorded design the same way, `recordedReply` as the model wrote it). The server adds the rules to
  Rules with `setBox(..., 'filing')` in one group named *Home picked the rules*, before it stores
  Home, so Home's `drawnFrom` names the Rules it made; a refused one is logged and left out. When
  they changed Rules, `done` has `rules: true`, and the page fetches the map for
  them (when no answer comes, again: once the connection is back, or after 5 s and then ever longer). No other screen's rule
  tags are taken. Each version stores `drawnFrom`, what the request was built from: Home's showing
  `createdAt` (not on Home's own) and `Boxes.rev`, taken when the request starts. A mock is stored as drawn: a
  `data-component` attribute is an attribute like any other, and nothing is pasted. An `error`'s
  `message` is plain words the page puts after *Could not draw this mock:*, never a provider's own error
  or its JSON (only the server's log keeps that; `plainOf` in `drawing.ts`): *the model is busy, try
  again in a minute* (an HTTP error or a stream error from the provider), *the model took too long, try
  again* (the 20 s deadline), *the design came back unfinished, try again* (cut off, empty), *live
  designs are not set up on this server* (no key), and *something went wrong, try again* for anything
  else (a reply that does not parse, a network error). Only the meter's words (`Refusal`) pass as they
  are. `action` is
  `@name: prompt`, `@name` alone (a screen the mockup has or plans; one with no plan is made from the
  name and `label`); anything else but `home` is 400. A screen with that name is a cache hit: `meta`
  (cached true) and `done` only. `device` counts for a first screen only: every later screen takes
  the first screen's, and the first screen of an id with a size has that size, whatever `device` says. When the
  first screen there, or being drawn, has another size than the `device` sent (another tab took the id), the request works on
  the id `/api/map` would give now, in the gate and the meter too, and `done`'s `entry.app` says which; not through an
  edit link, which keeps to its own. The first screen
  is stored with the project's name (`CacheEntry.project`): a starter's label, else the `project` of
  `generateScreen`'s `done`, cut to 60 characters, else none; no later design changes it. `from` is the key of the screen clicked in and `label` the control's text: they
  are the new screen's parent. The design is stored
  when it finishes and makes the screen. One that finishes after the screen clicked in or its mockup
  was deleted (the cache remembers when each key was deleted) is dropped. A `from` that is not a
  drawn screen gets `error` before any model call, and so does a later screen of a mockup without a
  first screen. 400 on an empty or too long `app` (2,000) or `action` (500), or an unknown model or
  device. A retired model's id (`RETIRED_LABELS`, sent by a tab left open across a release) reads as
  the default on every route that takes a `model`. A closed browser connection aborts the model call.
- **Rules' states**: Rules keeps its last 10 states (`BOX_STATES`), one before each change, with `what`
  that change was, `at` when and `rev` its number. Each change gives Rules the next number
  (`Boxes.revs` counts them, `Boxes.rev` is the one showing), and an Undo puts back the state's own,
  so a mock drawn from that state is current again; `cache.group(fn, change?, what?)` makes Home's picked rules one change
  (*Home picked the rules*), and the outermost group names it; a user's change is named by what it did
  (*You changed score-direction*). They are saved in the cache file under `states`, by mockup. No Undo
  frees an ID (`gone` keeps every ID it drops).
- `POST /api/revise {key, change?, prompt?, redraw?, model?}`: one new version of a drawn screen, streamed like `/api/screen` (`meta`,
  `chunk`*, `version`, `done`). With `change` (1-1,000 characters) it is an Edit: the model gets the
  showing version's HTML and the change, and the version stores it as `feedback`. With `redraw: true`
  it is Redraw old mocks: an Edit whose change is `REDRAW` (`REDRAW_HOME` for the first screen), and
  the version stores `redraw: true` and no `feedback`; `draws` stays. The page sends it for Home when
  Home is old, then for up to five old mocks, one after another (`redrawNext` in `flip.ts`). Only one
  of `change`, `prompt` and `redraw` (and `redraw` only as `true`), else 400. With neither it is
  Another: a design from the screen's own prompt, with the showing version's HTML and `ALTERNATIVE_REQUEST` added, and
  `CacheEntry.draws` goes up by one. With `prompt` (1-500 characters) it is Draw again: the prompt
  becomes the screen's `action`, the design is drawn from it, and `draws` is 1; for the first
  screen the mockup takes the prompt as its sentence, at its own size, with the id `/api/map` would give (every key of
  the mockup changes; the IDs in its address and its name stay), 409 when the person has another mockup of that
  sentence at this size. A new version goes to the end
  of `versions` after any `redo` ones, and the oldest goes past 10 (`VERSIONS`). All keep the
  screen's device. 400 on a bad `change`, `prompt` or model, 404 for an unknown screen, 409 while
  the screen is being drawn; `error` if the model fails or the screen was deleted meanwhile.
- `POST /api/undo {key, at?}`: show another version. Without `at`, the one before the one showing;
  with `at` (a version's `createdAt`), that one, so Redo sends the next one's. Versions newer than
  the one showing move to `redo`, so the last of `versions` is always the one showing. `{entry, root, entries,
  boxes, past}` (the entry and the map), or 404 when there is no such version.
- `GET /api/map?app=…&device=…`: `{app, root, entries: CacheEntry[], boxes: Boxes, past}`
  (`past`: Rules' changes that Undo can take back, oldest first, `{what, at}`, under `rules`)
  for one mockup, oldest first. Levels, the
  tree and planned screens are not stored: `screenTree` and `plannedScreens` in `core/src/tree.ts`
  work them out (server and browser). With `device`, `app` is a sentence (or any of its ids) and the answer is its
  project at that size, or an empty one: `app` is the id to use from then on, the bare sentence while no project has
  it, else the sized id. A first screen being drawn counts as there; one from before devices counts as every size. 400 for
  an unknown device. Without `device`, or through an edit link, `app` is the id as asked.
- `GET /api/apps`: `{apps: {app, id, name, device?, screens, updatedAt}[]}`, every mockup once by its id (`name`: the name it
  shows, `projectName` in `tree.ts`: its own, else the one the model gave Home, else its sentence; `device`: Home's),
  most recently changed first, for the Recent mockups lists; `id` is the mockup's ID in its address,
  which the page looks up there.
- `POST /api/name {app, name}`: name a project, 1 to 60 characters (an emoji is one) once trimmed and single-spaced (else 400); the whole
  mockup as `/api/map` sends it, 404 for no such project. Its owner only (403 through an edit link), never metered.
- `GET /m/:mockup`, `GET /m/:mockup/:screen`, `GET /tour` and `GET /tour/:name`: the app's page, as
  `/` serves it (the same gate); the page reads the IDs from its address (`web/src/address.ts`). A
  `:screen` that starts with `box-` names a box.
- `GET /api/tour`: the tour as `/api/map` sends a mockup, read from the folder `tour/` at each
  request (`web/src/tour.ts`): `<name>.html` is a screen whose name is the file's (`home.html`
  first), its `<title>` the screen's title, shown as the file holds it; `rules.md` in the form Export
  writes. Parents come from the links, as in any mockup. Every other route refuses the tour's `app`
  (404), so nothing changes it.
- `GET /api/export?app=…`: the mockup as a zip (`application/zip`, stored entries, written by
  `core/src/zip.ts`), `Content-Disposition: attachment; filename="<slug>.zip"`, the slug being the
  letters, digits and dashes of the project's own name, else of its sentence (40 at most, cut after a whole word when that keeps 20 or more; else cut at 40). It holds one folder, `<slug>/`, with `HANDOFF.md`,
  `README.md`, `rules.md` and `screens/<name>.html` per drawn screen
  (the showing version as stored but for its `<title>`, which moves to the page's head, Pico and `mockup.css` inlined, vh as pixels of the device's
  height, centred on a grey page, our link script in place of the frame's); see
  [behavior.md](behavior.md#export). 404 for a mockup with no drawn first screen.
  Two headers count for the page's hint: `X-UXWoz-Drawn`, the screens in the zip, and `X-UXWoz-Missing`, those
  they link to that are not drawn.
- **The handout** (`web/src/handout.ts`; what it shows: [behavior.md](behavior.md#export)). `POST /api/handout {app}` →
  `{url, until, prompt, missing}`: the project's link, the text to paste, and how many screens are linked but not drawn. One token a project (32 hex), kept as
  `Shared.handout`; asked again while it works, the same token gets 7 new days, else a new one is made. 404 before the first
  screen is drawn, 403 through a share link of any role. The pages answer everyone, with the owner's gate on too, set no
  cookie, make no person and call no model:
  - `GET /h/:token`: the page; no script in it.
  - `GET /h/:token/screens/<name>.html`: a drawn screen; 404 for another name.
  - `GET /h/:token/sketch.css` and `/h/:token/links.js`: the two files the screens share.
  - `GET /h/:token/<any>.zip`: the zip, as `/api/export` sends it.

  Every one is 410 with the same page, and names no project, for a token past its time (it is then deleted from the file and the index), of a deleted project, or
  that never was one, a share link's too; `/s/` does not know a handout's token. Each answer has `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy:
  no-referrer`, `X-Content-Type-Options: nosniff` and `Cache-Control: no-store` (the stylesheet: an hour). A screen's `Content-Security-Policy`
  is a header: `sandbox allow-scripts allow-forms`, then `contentPolicy`'s rules with `/h/<token>/` let in for the two
  files. The page has no policy of its own, since a second one would shut them out. `allow-forms` only lets our script
  hear a form's submit, as in the app's frame: `form-action 'none'` still stops the sending.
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
- `POST /api/delete-app {app}`: delete every screen and Rules of a mockup; `{removed}`, the
  number of screens.
- `POST /api/box {app, op, box, id?, text?}`: the user's edits of Rules; `box` is `rules`, anything
  else 400. `op` `add`, `set` or `delete` (`text`); a new rule's ID comes from `text`. `op: 'seen',
  ids?` clears the new marks. `op: 'undo-box'` puts Rules back as it was before its last change
  (`undoBox`; 400 when there is nothing to undo). Any other `op` is 400. The whole mockup as
  `/api/map` sends it; 400 with `{error}` for a refused edit, 404 for a mockup with no first screen.
- **Sharing** (`web/src/share.ts`): `POST /api/share {app, role, cap?, theme?}` makes a link (`role` view,
  comment or edit; `cap` 1-1,000, default 20, edit only) and answers the `Share` with its `url`; 404
  before the first screen is drawn. `GET /api/shares?app=` → `{shares, feedback, trips, theme}`.
  `POST /api/share-theme {app, theme}` → `{ok}` keeps the theme the owner works in (`mockup` or
  `clean`, else 400) as the project's `Shared.theme`, stored only for a project with links; the
  owner's page sends it with a new link, when the theme is switched, and when the project's links
  load in another theme. `theme` is `mockup` where none is kept. `POST /api/unshare
  {token}` (404 if unknown). `GET /s/:token` serves the player (`player.html`), or the app for an
  edit link, from the hidden routes `/_player` and `/_app`; 404 for a revoked link. A visitor's
  routes: `GET /api/s/:token/map` → `{role, app, name, theme, root, screens: {key, name, title, html,
  device, parent}[]}` (`app` the sentence, `name` the name the project shows; drawn screens' showing versions and their tree parents only; it counts an
  open in memory; a GET never writes the file), `POST /api/s/:token/feedback {visitor, name, kind,
  screen, text, about?, tag?, nth?, label?}` → `{ok, id, at}` (`kind` is comment, else 400 *Please reload the page.*; 400
  *Type your name first.* without a `name`, for a text over 1,000 characters, or an empty
  one; 404 for a screen not in the mockup; `about` is kept to 120 characters, `tag` to 20 lower case
  letters and digits, `nth` to an integer 0-999, `label` to 80; a comment with `label` is one at a dead
  control); with `id` it changes the visitor's own comment to `text`, or deletes it with `remove: true` (it stays as `gone`, for the numbers; again is no failure; 404 for
  another's or none, 409 for one the owner resolved), `GET /api/s/:token/feedback?visitor=` → `{feedback}` (that visitor's own comments,
  and the thumbs and answers they once sent, with `resolved`; empty for an unknown or malformed visitor; never another
  visitor's), `POST /api/s/:token/trip {id, visitor, name, screens, dead}` (400 without a `name`;
  replaces the trip with that id; at most 50 screens and 50 dead clicks). All three are 403 for a view
  link. A mockup keeps its last 500 comments and 500 trips; the thumbs and answers of before XWZ096 stay.
  The two POSTs save the file at most once a second. `POST /api/feedback {app, id, resolved}` (the
  owner only: 403 through an edit link) sets or clears a comment's `resolved` → `{ok}`; 404 for an
  unknown id. Every request body is at most 64 KB, its length stated or not (`BODY_MAX` in
  `body.ts`), else 413. On every route an `app` over 2,000
  characters, a `key` or `from` over 31,000, an `action` over 500, or an `app`, `key` or `from` that is not a string is
  400, and so is a new mockup's `app` over 30,000 once normalized (`CHARS` in `keys.ts`; an edit link gets 403 for one that is not a string).
- **An edit link**: its page sends `x-uxwoz-share: <token>` on every `/api` call. It may use
  `/api/config`, `/api/apps` (its mockup only), `/api/map`, `/api/screen`,
  `/api/revise`, `/api/undo`, `/api/box` and `/api/delete`, each for its own mockup only (not the same sentence at another size), and `/api/export`
  of it: everything a request names (`?app=`, and a POST body's `app`, `key` and `from`) is checked on its own, and
  one that is outside the link's mockup, or is not a string, is 403. So is a request without the one its route works
  on: `?app=` for map and export, `app` for screen and box, `key` for revise, undo and delete. It may not use
  `/api/share`, `/api/handout`, `/api/shares`, `/api/share-theme`, `/api/unshare`, `/api/feedback`, `/api/name`, `/api/delete-app`, `/api/backup`, `/api/admin`, or `/api/delete` of
  its first screen (all 403). Its budget (`cap`) counts each call that makes a model work: a new
  screen that is not a cache hit and `/api/revise`. A unit is taken before the call and given back when the call is refused; past the cap,
  429 *This link's budget is used up.*
- **The owner**: with `UXWOZ_OWNER` set and public mode off, `/`, `/m/…`, `/tour/…`, `/design` and every `/api` route but `/api/s/*` need the cookie
  `uxwoz_owner=<secret>`; in public mode `/design`, `/admin` and the owner's own routes do, and everyone else passes the gate in [public.md](public.md#who-a-request-is) (401 on the API, a one-line 403 page on `/` and `/design`; `/og.png`, `/og-app.png`, share links and handouts
  answer everyone); `/?owner=<secret>` sets it
  (`HttpOnly; SameSite=Lax`, and `Secure` when the public origin is https) and redirects to the same path without it. The server fetches the
  pages it proxies from itself (`127.0.0.1` and its port), never from the request's Host.
- `GET /design`: the design sheet, built from the app's own CSS and classes on static markup: the logo, every
  colour token, type, controls, surfaces, motion, and a ▶ per sound.
- `GET /og.png`: the share preview image (1200×630, `design/brand/og.png`) that `player.html`'s `og:image` names.
- `GET /og-app.png`: the same for a link to the app (`design/brand/og-app.png`, no line under the logo). `index.html` names it at
  `https://app.uxwoz.com`, whatever the host: the page is served as it is built.
- `GET /themes/{pico,mockup}.css`: the stylesheets. Theme `clean` is `pico.css`; `mockup` is
  `pico.css` followed by `mockup.css`.
- `GET /themes/playpen-sans-{400,700}{,-ext}.woff2`: Mockup's font, to any origin
  (`Access-Control-Allow-Origin: *`), `Cache-Control: public, max-age=31536000, immutable`.
- `GET /umami.js`: our copy of Umami's tracker, `web/umami/script-3.5.1.js`, byte for byte, open to everyone; `GET /privacy.js`: the
  script of the privacy page and `/about` (`privacy-page.ts`, built once). Both serve the visit counts ([public.md](public.md#what-the-counts-send)).
- `GET /about`: one fixed text (`web/src/about.html`), served as `/privacy` is, its styles inlined.
  `GET /about/{canvas,mock,rules}.webp`: its pictures (`web/about/`, under 150 KB each, kept a day); any other name is 404.
- An address with a slash at its end (`/about/`) answers 301 to the one without.
- `GET /robots.txt` allows everything and names the sitemap. Do not block `/s/` there: a crawler that may not open a
  share link never sees its `noindex`. `GET /sitemap.xml` lists `/`, `/about` and `/privacy` at `https://app.uxwoz.com`, whatever the host.
- **For crawlers**: these four answer everyone, with the owner's gate on or off, and set no cookie and make no
  person. `index.html` has the canonical link `https://app.uxwoz.com/` on `/`, `/tour…` and `/m/…`; `/about` and
  `/privacy` name themselves. `/m/…` needs no `noindex`: without its owner's cookie it is the same bytes as `/`.
  Every answer at `/s/:token` (each role, and the 404) has `X-Robots-Tag: noindex`, and an edit link's page leaves the canonical link out.

## Frame messages

The script we add to every screen talks to the app with `postMessage`; the app accepts a message
only from a card's own frame.

```ts
{ uxwoz: 'action', prompt, label, part, key } // a real click on a control with an action prompt
{ uxwoz: 'open', url, key }               // a real click on a link to a full web address (http or https): the app opens it in a new tab
{ uxwoz: 'nowhere', key }                 // a real click on a link that leads nowhere and that no script of the mock listens to,
                                     // or on a button or clickable row after which nothing happened for 250 ms
// `key`: the one the app gave `framePage` for this load; the app drops these three without it. The frame's
// script holds it out of the mock's script's reach and sends these only for a trusted event (`isTrusted`), or once within a
// second of a real press on a form's own button or Enter in its field (then `label` and `part` are that button's).
{ uxwoz: 'touch' }                   // any press in the screen: it becomes the current screen
{ uxwoz: 'key', key, code, shift, mod } // a zoom key (⌘/Ctrl with + − 0), ⌘[ ⌘], ⇧1 outside a text field,
                                     // or Esc: the app handles it as if pressed outside the screen
{ uxwoz: 'scroll', above, below, top } // whether content lies beyond the frame's top and bottom edge (false where
                                     // the mock pins a bar), at load and as it changes: the card's scroll corners, and the
                                     // pins asked for again; `top`: how far it is scrolled, for the next version of the mock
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
{ uxwoz: 'hold', part?, action?, dead? } // a press held still for 500 ms, only after the page sent { uxwoz: 'hold' }: the part
                                     // under it and the action a click on it has (`dead`: it leads nowhere), or no part
                                     // for the page itself; the click that follows is dropped. `part` is { text, tag, nth, x, y, w, h }: its words (60 characters;
                                     // a field's label, hint or kind, a card's heading), tag, place among the parts with the same
                                     // tag and words, and its rectangle in the frame's own pixels
{ uxwoz: 'released' }                // a mouse's button went up after a hold: the page moves the focus to its field
{ uxwoz: 'tapped' }                  // a click while the page has its sheet open: it does nothing in the mock
{ uxwoz: 'located', n, spots: [{ id, x, y, w, h, room? }], away: [id] } // the answer to locate (n echoed): an
                                     // anchor not found, or outside the frame's view, has no spot; `away` names the
                                     // ones found outside the view (their part is still there, its pin hides)
```

A frame has its device's size and scrolls inside, so it reports no size; one finger on it moves the
canvas only once the page under it can scroll no further that way. An `action` also carries `part`, the control clicked as above. The page sends the frame
`{ uxwoz: 'hold', only }` once it has loaded to have holds named (the player of a comment link only; `only` while its
sheet is open: a press uses nothing), and
`{ uxwoz: 'locate', anchors: [{ id, text, tag, nth }] }` (at most 200; `show`: the id to scroll to first) to find parts again: the `nth`
element with that tag and words (the first if there are fewer), else the first part of any tag with
those words. `room` is what is free after a line's words in its own box, for its pin. `locate` may carry `n`, a number the page bumps for each screen it shows; `located` echoes it
back, so the page drops a late answer about the screen before. While a screen streams, the page sends
`{ uxwoz: 'stream', html }`: the reply's finished parts so far (`finishedParts`, then
`inert`: no script element, no `on…` attribute, no `srcdoc`), which the frame parses in a template and
grows into its `main` in place (`growInto`). The frame keeps the parts it was last given and compares
those with the new ones, not its live page: a node whose source did not change is kept as it is (a
`details` opened while streaming stays open), so what shows neither moves nor flashes. A streaming page is loaded once, at its first
parts; a page that has not loaded yet gets the latest parts when it does; the final page
is loaded again. A final page ignores `stream`. `{ uxwoz: 'theme', css }` puts another theme's text into the page as it is, and
`{ uxwoz: 'scroll-to', top }` scrolls a page just loaded to where the version before it was. The frame accepts these from its parent only and
does nothing until asked.

## Types

```ts
CacheEntry { key; app; action: string | null; name?: string; parent: { key; label } | null;
             versions: Version[]; redo?: Version[]; draws?: number }
             // mid (the first screen only): the mockup's ID in its address, 6 of [a-z0-9], unique in the cache;
             // project (the first screen only): the project's name, by the model or a person; none on older ones;
             // sid: the entry's ID in the address, 2-4 of [a-z0-9], unique in its mockup. Made from a hash
             // (the prompt and its first design's time; the key) where missing or taken twice, at load and save.
             // name never changes: "home" for the first screen, else the one in the link that
             // opened it ("@sleep-report: …"); unique in the mockup; links use it as "@sleep-report".
             // action is the screen's prompt (without "@name: "). parent is the screen and
             // click that first made it.
             // A planned screen (plannedScreens) has the same shape with no versions; it is never stored.
             // The last of versions shows. redo holds the versions newer than it, oldest first, after
             // an Undo; versions and redo together keep 10. draws counts the designs drawn from the
             // current prompt (an Edit is not one).
Mark       { by: 'filing' | 'fixer' | 'user'; at; seen }   // who last wrote a rule ('filing': Home picked it; 'fixer'
                                                          // only in stored files: the fixer is gone), when, and whether
                                                          // Rules was looked at since
Boxes      { rules: (Mark & { id; text })[]; gone: { rules: string[] }; rev?; revs? }
           // gone: IDs used and deleted, never used again; rev: the number of the state showing (none: 0), revs:
           // the last number given; each change takes revs + 1, an Undo the state's own
Version    { html; model: ModelId | a retired id; servedModel; createdAt; costUsd: number | null;
             costEstimated; firstChunkMs; totalMs; finishReason; device?: Device;
             name?; idea?; links?: Link[]; feedback?; prompt?; redraw?: boolean;
             drawnFrom?: { home?: string; rules: number }; by?: 'fixer' }
             // by: 'fixer' only in stored files (the fixer is gone); History says Fixer: <its words>
             // name comes from the model's <title>, idea from its <meta name="idea">, links from its data-action
             // controls: the server reads a finished reply once (reader.ts, Bun's HTMLRewriter) and stores them;
             // a version made otherwise (the tour, the demo) gets its links at save, an older file's versions at
             // load (name and idea are not filled in, so no label changes);
             // feedback is the Edit request that made this version;
             // prompt is the new words of a Draw again; redraw marks a Redraw of an old mock;
             // drawnFrom: Home's showing createdAt (none on Home's own) and Boxes.rev when it was asked for.
             // isOld (tree.ts): a mock is old when drawnFrom.rules is not Boxes.rev, or drawnFrom.home is not
             // Home's showing createdAt; Home only by rules. None: never old (a file converted to format 8 before the migration was removed has each showing version stamped). oldMocks lists them,
             // Home first, then by level
Link       { action; label }
           // a control with data-action, its action ("@name: …", "back", words) and its words (aria-label, value or
           // its text in the reply), in the order they come. The reply is read as a browser reads it:
           // comments, <textarea> and <noscript> hold no links or rules, a <meta> takes its attributes in any order,
           // an element with no end tag ends with its parent; a script's text is read too, as a script writes it
Shared     { shares: Share[]; feedback: Feedback[]; trips: Trip[]; theme?; handout?: { token; until } }   // per mockup, in the cache file under `shared`;
           // theme: the one the owner works in, which the links show (none: mockup)
Share      { token; role: 'view' | 'comment' | 'edit'; createdAt; cap?; used; opens }   // token: 32 hex characters
Feedback   { id; at; visitor; name; screen: key; title; kind: 'comment' | 'thumb' | 'dead' | 'done' | 'gone'; text?; about?; tag?; nth?;
             up?; label?; resolved? }   // id: 16 hex, given on load to old entries; 'thumb', 'dead' and 'done' are
             // read, no longer written; 'gone': deleted by its reviewer, no words, part or name (`numbered` counts it); about, tag, nth: the anchor; resolved: when the owner resolved it
Trip       { id; visitor; name; at; screens: string[]; dead: string[] }   // the last 500 feedback and trips are kept
TreeNode   { level; parent: key | null; label }
             // from screenTree: level 1 is the first screen, the fewest clicks from it otherwise; the
             // canvas's rows and the dropdown's indent, never shown as a number
ModelId    'gpt-6.1-terra-screens' | 'gpt-6.2-sol' | 'gemini-4-hydrogen' | 'claude-sonnet-5.5' | 'claude-haiku-5.5'
           | 'deepseek-v4.1-flash'
           // the screen models in the chooser's order; a version keeps a retired id ('gpt-6-luna-fast',
           // 'gpt-6.1-sol-ultrafast'),
           // named by `modelLabel` from `RETIRED_LABELS`
Device     'small-phone' (360 × 500 px) | 'large-phone' (412 × 620) | 'laptop' (1280 × 560) | 'monitor' (1920 × 780):
           the frame of every screen of the mockup. 'phone' (390 × 844) and 'desktop' (1024 × 768) are read
           from mockups made before, never offered
key        normalize(app) for the first screen, normalize(app) + ' » @' + name for any other
           (a file converted from version 3 or 4 may also hold screens under normalize(app) + ' » ' + normalize(prompt));
           normalize turns » into >; action "home" or "@home" means the first screen
```

## Env vars

Read from the repo-root `.env` by `bun --env-file=../.env`; the browser never sees them.

| Var | Use |
|---|---|
| `OPENROUTER_API_KEY` | every model: the six screen models (GPT-6.1 Terra, GPT-6.2 Sol, Gemini 4 Hydrogen, Claude Sonnet 5.5, Claude Haiku 5.5, DeepSeek V4.1 Flash) |
| `PORT` | server port, default 3000 |
| `UXWOZ_HOST` | listen address, default `127.0.0.1` |
| `UXWOZ_CACHE_FILE` | screen cache `{version: 8, entries, boxes, states, shared}`, default `temp/screen-cache.json`; a file older than format 8 is refused at load: moved aside as `<file>.corrupt-<time>`, as an unreadable file is, with one line in the log, and the cache starts empty (the code that converted one: README, Removed, kept in Git) |
| `UXWOZ_USERS_DIR` | people's caches, `<id>.json` each (see Desks), default `users/` beside the cache file |
| `UXWOZ_OWNER` | the owner's secret: when set, only a browser with its cookie uses the app (see Sharing) |
| `UXWOZ_PUBLIC`, `UXWOZ_URL`, … | the public app: see [public.md](public.md#mail) |
| `UXWOZ_RECORD` | `1` makes tests call the live APIs and rewrite `cassettes/` |

## Tests

`bun test` runs `src/tests/*.test.ts`. Model calls go through `tests/cassette.ts`, which replays
`cassettes/<test file name>.json` keyed by a hash of URL and request body; `tests/no-network.ts` makes any
other non-localhost call throw. Three test files call models and have a cassette of the same name:
`generate-screen.test.ts`, `one-screen.test.ts` and `server.test.ts`. The others use a fake provider.
