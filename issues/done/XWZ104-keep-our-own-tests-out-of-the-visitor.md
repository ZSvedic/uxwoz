---
type: bug
status: done
priority: high
created: 2026-12-28
closed: 2026-12-28
---
# XWZ104 Keep our own tests out of the visitor counts

Zel's and Claude's own visits to the live site mix with real visitors. The posts start on 29 December, so the numbers matter from then on.

| Who | Umami | Admin page |
|---|---|---|
| Zel, in a browser that opened the `?owner=` link | Not counted | **Counted once per browser** in *Arrived* and *Finished the tour*: a bug |
| Zel in incognito, or on a phone without that link | Counted | Counted |
| Claude on a local copy | Not counted | Not counted |
| Claude on the live site, local or cloud, without the link | Counted | Counted |

## What to do

1. **Fix the bug.** The owner is never counted, in any step.
2. **A test link: `app.uxwoz.com/?test`.** A browser that opens it works like a normal visitor's, but nothing it does is counted, in Umami or in *Steps by day*. The link holds no password, so cloud sessions can use it.
3. **A rule in `AGENTS.md`:** Claude always opens the live site with `?test`.

In incognito, open the `?test` link each time. Visits already counted stay in the numbers.

## For the builder

- The bug: `arrived` in `public.ts` handles `POST /api/step` and passes the owner on as nobody (`null`), which counts. Seen on a local public server on 2026-12-28: one `arrived` and one `toured` sent with the owner's cookie, both counted.
- Suggested for `?test`: a cookie, as `?owner=` sets one, and the address loses `?test` afterwards. It must work on the pages people land on: `/`, `/tour`, `/m/…`, `/s/…`, `/privacy`, `/about`.
- Steps are counted in more than one place: `store.step`, and the sign-in code's own count in `people.ts` (`asked`). A test browser skips them all.
- Umami: the page learns it from `/api/me` before the script loads, as it does for the owner.
- Money stays true: a test browser's mocks still count in *Spend*, the caps and its own free credit.
- If a browser is the owner and also opens `?test`, it stays the owner.

## Done means

- [x] The owner's `arrived` and `toured` count nothing (a test that fails today)
- [x] After `?test`, a visit, the tour, a mock and a sign-up add nothing to *Steps by day*, and nothing is sent to Umami
- [x] Without `?test`, visitors count as before
- [x] `AGENTS.md` has the rule, and `spec/public.md` says who is counted
- [x] The marketing plan's *Zel's own visits are never counted* is true
- [x] `ADMIN.local.md` (on Zel's Mac, not in Git) names `?test` in *See the site as a new visitor*

## Thread
- 2026-12-28 Claude: resolved. The owner is never counted, nor is a browser that opened any page with ?test; AGENTS.md tells Claude to use it.
- 2026-12-28 Zel: file it, one ticket with all three parts.
- 2026-12-28 Claude: found the owner bug while answering how to keep our own tests out of the counts.
