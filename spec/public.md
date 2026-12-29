# The public: people, the meter, sign-up, recordings

This doc owns the shapes behind the public app: who a request is, what a person may spend, the routes
for the account and the admin, and the recordings of the examples (`starters` in code). What a visitor sees is in
[behavior.md](behavior.md); the other routes are in [code-contract.md](code-contract.md). Why each
choice was made: `process/plans/2026-11-11-public-users.md`.

## Example

```
POST /api/screen {app: "a dog walking app"}     no cookie
  → a person is made (a visitor, $0.50), Set-Cookie: uxwoz_who=<token>
  → a design by the default model (or the one of the public's three it names) streams; the call's cost is taken from the person when it ends
GET /api/me → {role: "visitor", left: 0.4912, allowance: 0.5, more: 0.5, …}
…
POST /api/screen → 402 {error: "Your free credit is used up.", reason: "allowance"}
POST /api/signin {email} → 204, a six-digit code by email
POST /api/verify {email, code} → {me, created?}; the $0.50 top-up is in the allowance at once
```

## Modes

`UXWOZ_PUBLIC=1` opens the app to everyone; it needs `UXWOZ_OWNER`, and the server refuses to start
without it. Unset, the app is as before (private, or open on a dev machine), `/api/me` answers
`{role: "owner"}`, `POST /api/step` is 204 and counts nothing, and nothing below applies. In public
mode `/` is open to everyone; `/design` stays the owner's. `web/src/public.ts` holds who a request is,
the address, the cookie, and the gate below; `createServer` takes `public`, `owner`, `people` and
`addressHeader` as options for tests.

## Who a request is

- The owner's cookie → `owner`: the owner's cache, every model, no meter.
- Cookie `uxwoz_who=<token>` (32 hex; `HttpOnly; SameSite=Lax; Max-Age` a year; `Secure` on https) → the
  person whose session it is. The database keeps a SHA-256 of the token, never the token. A session not used
  for 90 days (`SESSION_DAYS`) is no session.
- No cookie, or one that is no session → `new`: may load the page, `/api/config`, `/api/me`,
  `/api/step`, `/api/tour`, `/api/signin`, `/api/verify` and `/api/signout` (a second browser signs in with no person); `GET /api/map`
  answers an empty mockup (the page reads the map before it draws the first screen) and `GET /api/shares`
  `{shares: [], feedback: [], trips: []}`, neither making a person; `/api/apps` answers `{apps: []}`; any other route is
  401 `{error, reason: "new"}`. The first `POST /api/screen` (from this app's page: a cross-site one is
  refused first) makes a person (a visitor) and sets the cookie, whatever it answers.
- An edit link (`x-uxwoz-share`) works as before: the owner's mockup, the public's default model, its cap.

**Who is counted.** Everybody but the owner and a test browser, in the steps by day and in Umami. Any page opened with
`?test` (`https://app.uxwoz.com/?test`) answers 302 to the same address without the word and sets `uxwoz_test=1` for a
year: from then on that browser is a visitor like any other, credit and caps included, and nothing it does is counted. The
cookie holds nothing secret, and the page's script reads it (`analytics.ts`). A step done uncounted stays on the person's
own list, so it does not count later in another browser. A browser that is the owner's too stays the owner.

A person has an id (hex, the name of their cache file, never sent to a browser), an email once
registered, an allowance and what they spent, both in USD. A visitor is a person with no email.

## Stored

`bun:sqlite` in one file (`UXWOZ_DB`, default `uxwoz.db` beside the cache file; `:memory:` in tests),
behind `web/src/people.ts`. No other file reads it. Money is integer micro-dollars in the tables; the
store's methods take and give USD. Times are milliseconds since 1970, days and months are UTC.

| Table | Holds |
|---|---|
| `people` | id, email (unique or null), created, seen (each request), allowance, spent, blocked, steps done |
| `sessions` | token hash, person, created, seen (each request) |
| `codes` | email, code hash, the person who asked, expires, wrong tries. The rows of expired codes go at each new code, at a start and daily, so an email that never registered is not kept |
| `calls` | one row per model call: at, person, usd, model. A deleted person's rows stay, with no person, so the day's and the month's sums hold |
| `addresses` | per day and hashed address: usd spent by visitors, visitors made, accounts made, `arrived` counted. A new salt deletes the days before |
| `requests` | a quota request: person, note, at, answer (`approved`, `refused` or null), answeredAt, usd |
| `steps` | per day and step: how many people |
| `settings` | the mode (`open` or `starters`), the caps, the day's salt, the day's count of emails sent, when the owner's last mail of requests went and which it told of, `dollars` once the old allowances were replaced |
| `shares` | share token or handout token → person |
| `emails` | per UTC day and hashed email: codes asked, wrong tries, when it last asked. Kept apart from `codes`, whatever the mails did; the days before go |
| `blocked` | hashed emails the owner blocked; it outlives the person |

## The meter

- `Io.allow?: () => void` (core, `providers.ts`): `streamModel` calls it right before a live call is
  sent, never for a replay. If it throws, the call ends with that error and costs nothing.
- `Io.spent?: (usd: number | null, model: ModelId) => void`: `streamModel` calls it once per call that
  was sent, when the call ends, however it ends. `null` means the cost never arrived; the server
  charges what a mock is taken to cost with that model (`mockUsd`), or $0.005 (`UNKNOWN_USD`) for a model
  without that figure. `0` when the provider refused the call with an HTTP error
  before it ran (a 429, a 503: nothing was billed), so a draw that failed so costs nothing. A replay, a
  call `allow` refused and a call that failed before it was sent (no key) never call it.
- **Every live call is checked when it starts**, whatever route or race started it. A person's `Io` has an `allow` that
  reserves $0.009 for the call (`RESERVE_USD`, `reserve` in `people.ts`, held in memory) or throws the reason's words
  below; its `spent` frees the reservation, adds a `calls` row, adds to the person's `spent`, and to the
  day's address row when the person is a visitor.
- A reservation holds against the person's allowance, a visitor's address and the public's day and
  month. A check counts what is spent plus what the running calls hold: a call may start while
  something is left and the reservations do not pass the cap. So spend passes a cap by at most one
  reservation beyond the calls' real costs.
- **Paid** requests are the ones an edit link's cap counts (`costs` in `share.ts`). A request a
  recording answers is free (`replayed` in `drawing.ts`). A paid request is refused before any model
  call with 402 `{error, reason}`:

| `reason` | When | `error` |
|---|---|---|
| `allowance` | the person's `spent` is at or over their `allowance`, or with the running calls' reservations over it | *Your free credit is used up.* |
| `address` | a visitor, and visitors from this address spent $2 today | *This network has used today's free credit. Register to carry on.* |
| `guests` | a visitor, and the public spent 70% of the day's cap (`dayUsd`) today, the running calls' reservations counted | *Today's free credit for guests is used up. Register to carry on.* |
| `paused` | the mode is `starters`, or the public spent $25 today or $100 this month | *Live designs are paused for now. The examples still work.* |
| `blocked` | the owner blocked the person | *This account is closed. Write to https://github.com/ZSvedic/uxwoz/issues* |

So registered users go on to the whole day's cap after guests stop. The store checks in the order
`blocked`, `paused`, `guests`, `allowance`, `address`: a reason the person cannot fix
comes before one that registering fixes, so a refused person is never sent to a sign-up that would not
help. The 21st new visitor from an address in a day gets 402 `address` at their first `POST /api/screen`.

- A person runs one paid request at a time (409 *One at a time: wait for this one.*): a new screen or
  a revise holds until its stream ends or the browser leaves. There is no background work. Two
  people share a cap (the address's, the day's) through the reservations, as one person's calls do.
- The public chooses from three models (`PUBLIC_MODELS` in `public.ts`, in this order): GPT-6.1 Terra
  (`PUBLIC_MODEL`, the default, `DEFAULT_MODEL`), GPT-6.2 Sol and Claude Haiku 5.5. A request of the public
  draws with the model it names when that is one of the three; any other model, offered to the owner or
  retired, draws with the default: a tab left open across a release still sends the model it knew. A `model`
  nobody knows is 403 *That model is not open to the public.* on any route. Through an edit link (the
  owner's mockup, no meter) a request draws with the default whatever it names. The meter is the same for all three: each call's real cost, so Sol takes
  more. Each model's `mockUsd` is what one mock is taken to cost with it, for the words *N mocks per $1*:
  Terra `SCREEN_USD` $0.008 (125), Sol $0.0115 (86), Haiku $0.0054 (185) (`SCREEN_USD` plus the model's
  median a mock less Terra's, [ui-generation.md](ui-generation.md), Models). These figures were measured
  before a request carried Home's and the clicked-from mock's HTML (XWZ036), so a mock now costs somewhat
  more; they stay until they are measured again with the new requests. The page counts
  `floor(1 / mockUsd)` for each line of its Model select, whatever the balance. **Everywhere else the
  balance is dollars**, two decimals, rounded down to the cent in the menu and the account card (the emails round to the nearest cent):
  no count of mocks left anywhere, so nothing can disagree. The menu's Ask for more comes when the
  balance no longer pays for one mock with the chosen model.
- Defaults, each changeable on the admin's page: visitor allowance $0.50, top-up $0.50 at sign-up (so a
  registered person starts with $1.00), $2 a day per address for visitors, 20 new visitors and 3 new accounts a day per address, $25 a day
  and $100 a month for the public as a whole, 100 emails a day (Resend's free plan). Until 21 December 2026
  those three were $0.60, $3 and $20: a database whose saved caps hold exactly those gets the new
  defaults at its first start with this code, once (`settings` key `launchCaps`); another amount the owner
  chose stays. Until 11 December 2026
  the allowances were $0.20 and $0.32: a database whose saved caps hold exactly those (the admin's form
  saves every cap) gets the new defaults at its first start with this code, once (`settings` key
  `dollars` marks it done), so $0.20 set on purpose later stays; another amount the owner chose stays.
  People's allowances stay as they are: someone who came before has what they had.
- **The address** is the header named by `UXWOZ_ADDRESS_HEADER` (default `x-real-ip`), else the
  socket's. Of a list the first value counts, except for `x-forwarded-for`, whose last value counts:
  the one the proxy added (the ones before it are the client's own claim). An IPv6 address counts by its /64. It is stored only as an HMAC under a salt made new each
  UTC day.

## What a role may do

A person uses every app route on their own cache, with these limits (403 `{error, reason: "register"}`
for a visitor, plain 403 otherwise):

| Route | Visitor | Registered |
|---|---|---|
| `/api/share` with role `view` or `comment`, `/api/shares`, `/api/unshare`, `/api/feedback` | no | yes |
| `/api/share` with role `edit` | no | no |
| `/api/export`, `/api/handout` | no | yes |
| `/api/backup`, `/design`, `/admin`, `/api/admin` | no | no |

A visitor's cache file and rows are deleted after 30 days with no request, by a check once a day (the first a
day after the server starts). A cache file that passed 5 MB takes no
new screen and no revise (413 *This account is full: delete a project first.*); a cache hit still opens.

A person's share links are in the `shares` index: added by `/api/share`, dropped by `/api/unshare`, by
`/api/delete` of a mockup's Home and by `/api/delete-app` (Start over). A handout's token is there too, from
`/api/handout` until its 7 days are over or its project goes. `whose(token)` looks in the
owner's cache first, then opens the index's person's desk, closed or not. The owner's links are not in
the index.

## Routes

- `GET /api/me` → `{role: "owner" | "user" | "visitor" | "new", email?, left, allowance,
  more?, request?: {at, answer?}, paused, may: {share, exportZip}}`, money in USD. `left` is allowance minus
  spent, never below 0; `more`, for `new` and `visitor` only, is what a new account adds (`topup`); `paused` is
  true when a paid request would get `paused`.
- `POST /api/step {step}` → 204 for `arrived` and `toured` (the tour's last mock came into view); another step
  is 400. The other steps (`starter`, `picked`, `own`, `limit`, `asked`, `verified`) the server counts itself,
  each once per person (`asked` when the code is made, also for somebody who is no person yet: once a day per email then; a visitor whose code registered somebody else's account counts again with their next email): `starter` and `own` at a `POST /api/screen` for a Home not in the person's cache, with
  a starter's prompt (at any size) or another; `picked` (the admin's page calls it *Mock clicked*; the stored name
  stays) at the person's first click into a new screen (a `POST /api/screen` with `from`); `limit` at a 402 `allowance`. `arrived` and `toured` together are counted at most 50 times
  a day per address, and an `arrived` before the person exists counts for the day only.
- `POST /api/signin {email}` → 204, and a code is sent: six digits, good for 15 minutes, dead after 5
  wrong tries; a new one replaces the old. 400 for a bad email, 429 *Sign-ups are full for today.*
  when the day's 100 emails are used or the network asked for its 10 codes today, 429 *A code is on its
  way: wait a minute before asking again.* when this email asked less than a minute ago, 429 *Too many
  codes for this email today. Try again tomorrow.* when it asked for its 5 codes today or made its 15
  wrong tries (all counted in the store, the email's in `emails`, whatever the mails did). The day's
  email is counted when the code is made, before the send, and never given back, so emails sent
  together cannot pass the day's cap; a code whose email did not go is deleted. A blocked email gets 204
  like any other. Asking never depends on the address's accounts nor on whether the email has one, so a
  network that made its 3 accounts still lets its users sign in; the fourth new account is refused at
  verify only. 503 *Sign-up is not set up yet.* in production with no mail
  key, 503 when the email did not go. The code is never logged in production.
- `POST /api/verify {email, code}` → `{me}` and a new session cookie, with `created: true` when the code made a
  new account (the card thanks it; for an account that existed it closes). A new email takes over the
  visitor's person (the mockups stay where they are) and adds the top-up (`topup`, $0.50) to its
  allowance at once; with no visitor it makes a person with the visitor's allowance and the top-up. An email with
  an account signs in to it: the visitor's mockups move in, except those whose sentence the account
  already has at the same size (one whose id is not free there, or is being drawn, comes in with its size in its id), and the visitor's person is deleted; signing in again adds nothing. 400 *That code is not right.* (each wrong one counts
  toward the email's 15 a day), 429 *Too many codes…* past them, 403 *This account is closed. Write to …* (as above) for a
  blocked email (after the right code, so only its owner learns it), 429 when the address made its
  accounts and the email is new; the right code stays good then, to use from another network.
- `POST /api/signout` → 204, the session is deleted and the cookie cleared.
- `POST /api/delete-account {email}` (registered; `email` must be the account's) → 204 and the cookie
  cleared: the cache file, every row and share link of the person go (their `calls` stay with no
  person). 400 for another email.
- `POST /api/ask {note}` (registered, 1 to 500 characters) → 204, and the owner is told by email (see
  below). One open request per person (409). A blocked person gets 403 *This account is closed. Write to …* (as above)
- `GET /api/admin` (owner) → `{spent: {today, month}, drawn: {today, month}, caps, mode, steps: {day, …counts}[] (30 days),
  people: {id, name, email, created, seen, allowance, spent, drawn, mockups, blocked}[], requests[],
  address, mailToday, startersCurrent, screenUsd}`. `address` is the caller's as the server sees it;
  `drawn` counts the mocks drawn, one for each model call that cost something. A call that was paid for but stopped or failed counts too. `name` is the email, or *visitor* and
  the first 6 characters of the id. `screenUsd` is `SCREEN_USD`, so the page says about how many mocks an amount not
  yet spent would make.
- `POST /api/admin {op, …}` (owner): `mode`, `caps`, `give {id, usd}`, `block {id, blocked}`,
  `delete {id}`, `answer {request, approved, usd?}`. `block` blocks the person's
  email too (hashed, in `blocked`); a blocked person may still delete their account, and the email stays
  blocked; unblocking takes it off. `caps` takes only `CAPS`'s own keys. It answers the same body as
  `GET /api/admin`, with `said`, what it did in words for the page to show beside the button, and for `answer`
  `mailed`, whether its email went. A bad input is 400, its `error` in plain words, with `cap` when a cap's value is bad (an unknown
  op or cap, a cap below 0 or over its ceiling, an amount over $100, `give` of 0 or below −$100, an
  `answer` amount of 0 or less), an unknown person or request 404, an answered request 409. `answer`
  emails the answer; each sent email counts toward the day's.
- `GET /admin` (owner: anyone else gets 403, as at `/design`; the page itself is served from a path with a
  secret made per process, which only the server's own fetch knows), `GET /privacy` and `GET /about` (everyone; [code-contract.md](code-contract.md#http-api)): pages. The privacy page
  is one fixed text (`web/src/privacy.html`), served with public mode on or off. It names the owner's GitHub
  profile as who runs the site, GitHub Issues as where to write, and who handles the data: Railway (the host),
  Resend (mail), OpenRouter and the company whose model draws, and the browser's maker for Hold to talk. No page
  or message for the public shows `UXWOZ_ADMIN_EMAIL`.
- `GET /api/config` gains `public: true`, `starters: Starter[]` (both only in public mode, the owner's
  too) and, for the public, its three models (`defaultModel` Terra), each `{id, label, costEstimated,
  mockUsd, note?}`; `note` is `best` (Sol) or `fastest` (Haiku).
- `GET /api/backup` in public mode is a zip, `uxwoz-backup.zip`: `screen-cache.json` (the owner's), `uxwoz.db`
  (a snapshot of the database) and `users/<id>.json` for every person with a cache, open or on disk.
  `src/scripts/backup.sh` keeps either kind, and deletes copies older than 53 days while a newer one remains, when its `.env.local` says so (README.md, *Backups*).

The owner hears of quota requests in one email an hour at most, listing every open request: a request
sends it at once when none went in the last hour, and a check once a minute (`startAsks`) sends it when
the hour is up and a request is new since the last one (not when the day's emails are used up). When that mail went and which
requests it told of are kept in `settings`, so a restart does not send it again. A
database from when the top-up waited 12 hours gives each waiting top-up when the server starts. These
routes and the check are `web/src/account.ts`. The links in every email start with
`UXWOZ_URL` (default `https://app.uxwoz.com/`).

## Mail

`web/src/mail.ts` sends through Resend: `POST https://api.resend.com/emails` with
`Authorization: Bearer $RESEND_API_KEY` and `{from, to: [to], subject, text}`, through the server's
`Io.fetch` (so tests fake it). With no key outside production it logs the message instead. The owner
(`UXWOZ_ADMIN_EMAIL`) gets the open quota requests, one email an hour at most.

| Var | Use |
|---|---|
| `UXWOZ_PUBLIC` | `1` opens the app to the public |
| `UXWOZ_DB`, `UXWOZ_USERS_DIR` | the database file and the folder of people's cache files |
| `UXWOZ_ADDRESS_HEADER` | the header with the visitor's address, default `x-real-ip` |
| `RESEND_API_KEY`, `UXWOZ_MAIL_FROM`, `UXWOZ_ADMIN_EMAIL` | mail: the key, the sender (default `UXWoz <hello@mail.uxwoz.com>`), the owner's address |
| `UXWOZ_URL` | the app's address in emails, default `https://app.uxwoz.com/` |

## What the counts send

`web/src/analytics.ts` counts visits in our own Umami (3.5.1, `https://stats.uxwoz.com`). Example, for a view of
`/s/<token>` opened from a link on another site:

```
POST https://stats.uxwoz.com/api/send
{"type": "event", "payload": {"website": "701b6c2e-…", "hostname": "app.uxwoz.com", "url": "/review",
  "title": "UXWoz", "screen": "1440x900", "referrer": "https://news.ycombinator.com/"}}
```

- **Built, not cleaned.** Our addresses hold keys (`/s/<token>`, `/m/<project>/<mock>`) and titles hold names, so
  `clean` builds what is sent from lists. A field on no list is left out, and an address or a word on no list means
  nothing is sent. It runs before a count waits for the script, and again inside the script (`data-before-send`).
- **The address** is one of `/`, `/tour/<mock>` (the names in `tour/`), `/tour/rules`, `/project`, `/project/rules`,
  `/review` (every share link, an edit link too), `/privacy` and `/about`. The title is always *UXWoz*. The page before is
  another site's name alone, on the first view only; our own pages, IP addresses and
  names inside a private network are left out. The screen is one of four sizes, for the kind of device; its real size and
  the browser's language are not sent.
- **Views**: Umami's automatic ones are off (`data-auto-track="false"`). The page sends one when the address to send
  changes, once the page has opened what its address names.
- **Events**: `count(name, words)` takes only what the list `EVENTS` holds, so a typo does not compile, and `clean`
  checks it again. An event is sent when the thing worked; names and words stay as they are once live.
- **Who**: only on the host `app.uxwoz.com`, and only once `/api/me` says `visitor`, `user` or `new`; the script loads
  after that. The app reads `/api/me` anyway; the player, the privacy page and `/about` ask it for this. An `owner`, no
  answer, or a test browser's cookie (*Who is counted*) means nothing is sent. The admin's page and `/design` have no counting code.
- **The script** is our copy, `web/umami/script-3.5.1.js`, served at `/umami.js`, so nobody who gets into Umami can
  change what runs on our pages. Each page has the referrer policy `strict-origin-when-cross-origin`, so the
  request's own `Referer` header names the site only.
- **Failing** is silent: at most 50 counts wait for the script, and a script that does not load drops them.

| Event | When | Words |
|---|---|---|
| `tour-end` | the tour's last mock came into view, once in a browser | |
| `new-project` | New project opens because a person asked, not after a failure | `from`: tour (its first mock's link or sketch, or its last mock's button), menu |
| `draw-home` | a Home is finished | `kind`: example, own · `example`: its ID, none for an own sentence · `size` · `model` |
| `draw-mock` | a new mock is finished, from a click or the name's dropdown | `kind`: example, own (the project's) |
| `draw-failed` | a design failed | `what`: home, mock (also Another and Draw again), change (an Edit, a Redraw) · `why`: too slow, cut off, refused (by our server: credit, budget, one at a time), other |
| `another` | Another, or its Draw again with new words, is finished | |
| `edit-mock` | an Edit is finished | `by`: typing, voice (some of its words were spoken) |
| `redraw-old` | Redraw old mocks starts | |
| `undo`, `redo` | in History, a tap on an older or a newer version too; Rules have no Redo | `on`: mock, rules |
| `change-rule` | a rule is saved | `how`: add, change, delete |
| `make-link` | a share link is made | `role`: view, comment, edit |
| `export` | the zip is there | `all drawn`: yes, no |
| `copy-prompt` | the prompt for a coding agent is copied | `all drawn`: yes, no |
| `review-comment` | a reviewer's comment is stored | |
| `limit-hit` | a design is refused because the person's own free credit is used up | `who`: visitor, user |
| `ask-code` | a sign-in code is sent, a new one too | |
| `signed-in` | the code is right | `new`: yes (a new account), no |
| `ask-more` | more credit is asked for | |

## Recordings

A recording is what the models said for one example at one size, with its timing; it is replayed
where the model would be called. `recordings/<id>.<device>.json`, four per starter in
`core/src/starters.ts` (seven starters, 28 files):

```
{starter, device, prompt, promptHash, recordedAt,
 screens: {<name>: {action, designs: Recorded[2]}}}  // home and every @name two clicks deep
Recorded = {events: [ms, text][], final: FinalEvent}   // ms since the call began
```

- Two clicks deep (XWZ085): Home, every mock a Home design links to, and every mock those mocks'
  designs link to, two designs each. `recordingProblems` names a linked mock that is missing. Recorded
  one click deep, a sample's second click was a live design, and the visitor was told it used their
  credit. A third click still is.
- `Io.record?: (r: Recorded, call: {model, user}) => void` captures a live call; `recorded?: Recorded`
  on a call replays one: the same events at twice the recorded speed (each after half its recorded
  delay, `REPLAY_SPEED`), no network, no `spent`.
- In a mockup whose sentence, normalized, is a starter's and whose device has a recording: a recorded
  screen's first design is `designs[0]`, and Another on it, while its prompt is the recorded one and
  one design shows in its History, is `designs[1]`. Anything else (a screen with no recording, Draw
  again, a third design, an Edit) is a live, paid call.
- This holds for everyone, the owner too. A replayed design costs 0, and Home's replayed rules go to
  Rules as a live Home's do. `replayed(path, body)` says whether a request to `/api/screen` or
  `/api/revise` would be answered by a recording, with no model call.
- `bun run starters:record [id…] [--device <id>] [--out <folder>] [--homes <folder>] [--only <mock,mock:from…>]` (live calls, about $0.006 a design)
  drives the real server on a temporary cache, once per size: Home, Another on it, then each linked
  name. A mock is clicked from a design that links to it, while that design shows: a mock's first
  design, the mocks it links to, Another on it, the mocks that one links to. A name is recorded once;
  what Home links to is clicked from Home. One process draws one design at a time; many files are made
  by one process each, all at once. A call that fails is made again, three tries. Each file's last
  line says what it cost. `promptHash` is a hash of the system prompt and Home's seed of rules;
  `startersCurrent` is false when a recording's differs from today's.
- `--only result,leaderboard:result` draws just those mocks of one file again (after the colon, the mock it is
  clicked from) and leaves every other mock as it is, `promptHash` too.
- No broken mock is recorded. A design is broken when, shown as the app shows it (its device's size, the
  themes, the frame's sandbox) in headless Chrome, it hangs at load, its script throws at load, its page
  is more than 8 px wider than its device, or a text that shows lies over a control it is no part of (what a box
  around it cuts or scrolls away, and a part pinned or positioned on purpose, do not count). The check measures a design as recorded. `starters:record` checks each design as soon as it is drawn; a broken
  one is taken out of the server's cache, so no later design is drawn from it, and drawn again. After
  three broken tries the example fails with the mock's name and its file is not written. The same
  check for every example. `bun run starters:check` runs it on every design in `recordings/`: one
  line a broken design (file, screen, design, why), then PASS or FAIL, exit code 1 on FAIL.
- The tour is not a recording: its mocks are files (`tour/`, see `GET /api/tour` in the contract).
- The tests' cassettes are separate and never read these files.
