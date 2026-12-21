---
type: feature
status: todo
priority: mid
created: 2026-12-21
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

## Thread
- 2026-12-21 Claude: filed at Zel's request, with the breakdown of the 516 tests.
