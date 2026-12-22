---
type: feature
status: done
priority: mid
created: 2026-12-21
closed: 2026-12-22
---
# XWZ039 Every test earns its place

The app got simpler in XWZ036, but it still has 516 tests. Go through them one by one, and keep only those with a reason to exist. Fewer tests mean less to read and less to fix with every change. Do this after XWZ038, which already removes about 70 (the benchmark's, the migration's later, the ones that check removed routes are gone).

## What the tests cover today (2026-12-21)

| Area | Tests | Files |
|---|---|---|
| Public accounts and money: sign-in, the meter, credit, codes, admin, mail | ~100 | people 40, public 19, account 14, admin 13, signin 7, mail 5, account-ui 21 (part) |
| Mock frame: clicks, scroll, pinch, streaming, sizes | 45 | frame |
| Sharing: view, comment and edit links, the player, pins, comments | ~44 | share 24, pins 14, comments 6 |
| Design benchmark (cut by XWZ038) | ~53 | bench 25, bench-vote 11, bench-draw 7, bench-page 7, bench-shoot 3 |
| Saved data: entries, versions, Undo, the format 8 migration | ~55 | cache 30, migration 11, tree 10, demo-cache 4 |
| Canvas and top bar: tree layout, ropes, address, bar, old browsers | ~50 | ropes 28, address 8, bar 8, old-browser 5 |
| Cards and the Rules box | ~36 | cards 18, boxes 12, voice 6 |
| Server routes and races | ~38 | server 16, journey 8, replay 4, bursts 4, races 3, desks 3 |
| Model replies: reading a reply, cut-off replies, recordings | ~31 | reader 12, recordings 11, cut-off 6, generate-screen 2 |
| Other | ~45 | design (CSS caps) 15, export 6, tour 6, mock-check 5, fx (sound) 4, account-ui's other half |

## How to do it

Go test by test, file by file. For each test, write down the one reason it exists: a promise in `spec/` it checks, or a bug it once caught (its issue or commit). Then decide:

- **Keep** it when it has a reason that no other test already covers.
- **Merge** it when two or more tests check the same promise. One test with a few cases is better than five copies.
- **Delete** it when it is bogus: it tests a mock of the code instead of the code, checks a removed feature is gone, repeats what the type checker already proves, checks an exact wording nobody promised, or always passes.
- **Ask** when a test guards money or access (sign-in, the meter, credit, share links) and the reason is unclear. Those stay unless Zel agrees.

Give each kept test a name that says the promise, so the reason is readable without a comment.

Done means: a table in this issue's thread per area (kept, merged, deleted, with one line why for each delete), `bun run check` green, nothing in `spec/` left without a test that checks it, one builder and one critic as AGENTS.md says.

## For Zel: cut these five too?

The builder kept them because they guard money or access and their reason is unclear. Tick one to cut it.

Decided 2026-12-22 (389 → 387 tests):

- [x] mail: exact subjects and "no dash" cut.
- [x] admin `/privacy`: how the page is built cut; the check for an unfilled `{{` stays.
- [x] share: the player source tests cut. No test now covers *Not designed yet* in the player or its scroll on Comment.
- [ ] share *the player's words say mock*: kept.
- [x] account-ui: the old text cut, and `sideOf` no longer accepts it.

## Result, per area (516 → 389 tests, with XWZ038's cuts)

### Money, access and sharing (162 → 145)

| File | Before → after | Deleted | Merged |
|---|---|---|---|
| people | 39 → 35 | 2 | 2 |
| public | 19 → 16 | 1 | 2 |
| account | 14 → 13 | 1 | 0 |
| admin | 13 → 11 | 2 | 0 |
| signin | 7 → 7 | 0 | 0 (took one check from public) |
| mail | 5 → 5 | 0 | 0 |
| account-ui | 21 → 17 | 0 | 4 |
| share | 24 → 22 | 2 | 0 |
| pins | 14 → 14 | 0 | 0 |
| comments | 6 → 5 | 0 | 1 |

Deleted:
- people *byToken marks the person as seen*: the idle-30-days test checks it.
- people *codes asked before the cap cannot make a fourth account at verify*: account's *codes asked together* checks it through the route.
- public *a reply that does not parse shows the generic phrase*: `plainOf`'s unit test, and the 429 test shows the stream uses it.
- account *the check's timer does not keep the process alive*: always passed.
- admin *topup is no op any more*: a removed feature checked gone.
- admin *`/admin` is the admin page*: signin's owner-pages test covers it.
- share *without UXWOZ_OWNER, everything works as before*: every other test runs without an owner.
- share *a click into a drawn screen is free for an edit link*: guarded filing, which is gone; the budget test shows a cache hit is free.

Merged: people's raw-address test into the HMAC salt test, people's `starters` mode into the guests test, public's retired model into the model-choice test, public's page-open check into signin's owner-pages test, account-ui's three Model-select and card tests, comments' tab count into the Info count test.


### Screen and engine (165 → 138)
frame 45→37, ropes 33→23, bar 8→7, address 8→7, old-browser 5→4, tour 7, design 15→14, fx 4→3, reader 12→10, recordings 11, cut-off 5→4, generate-screen 7, mock-check 5→4.
Deleted: frame *no vh fix, no size report, no one-finger pan* (removed features checked gone); bar *Rules by its name with its icon* (a constant against itself); fx *loads under bun* (always passed).
Merged: frame's two wheel tests, the rule and step script tests, five XWZ025 pin-corner tests into one; ropes' pinchPoint, glide, glideZoom and curve tests; address, old-browser, design, reader (comparisons with the unused screenIdea/screenRules dropped), cut-off, mock-check pairs.

### Saved data, cards, Rules (82 → 68)
cache 30→23 (2 went with the migration), tree 10→9, demo-cache 4→2, desks 3, cards 18→16, boxes 11→10, voice 6→5.
Deleted: cache *the idea is read from its meta tag* (tests the unused screenIdea); demo-cache *stays small* (no spec promise); boxes *an old project has no picked rules* (always passed).
Merged: cache's key, Undo, one-project and takeIn pairs; tree's action-prompt test; demo-cache's share links; cards' plain-words time and header limit; voice's empty state.

### Server routes (41 → 36)
server 16→14, races 3→2, export 6→4, replay 4, journey 8, bursts 4. No whole test deleted.
Merged: three cache-hit tests into one; the two deleted-while-drawing races; CRC-32 into the zip test; the two file-name tests.
Cut checks of removed things: /api/pick 404, clean.css 404, map.links, the prompt's old sections, data.md in the export.

## Thread
- 2026-12-22 Claude: resolved. Zel agreed: four of the five cut, the player's mock wording test kept. 387 tests, check green.
- 2026-12-21 Claude: done in four parallel builders by area, two critics. 516 → 389 tests; `bun run check` green, touch:check PASS. Critics restored six checks that had lost their last test (a parse error's plain words end to end, the player reports no size, a mock scrolls inside its frame, a fresh visitor paused in `starters`, a real click free on an edit link, the phone's side margin). Five tests kept for you to decide, above.
- 2026-12-21 Claude: filed at Zel's request, with the breakdown of the 516 tests.
