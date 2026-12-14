---
type: bug
status: todo
priority: high
created: 2026-12-14
---
# XWZ028 A Laptop mock gets a bar pinned to its bottom, like a phone

The clinic example on Laptop has a bar across the bottom of every mock. A web app on a laptop does not look like that. The cause is one sentence of ours, and the fix is to delete it for every screen size.

## Why

With each request we tell the model what screen it draws for. For all four sizes that line ends with the same advice:

> a laptop browser window, 1280 × 560 px; the page scrolls inside it, **and a bar pinned to its bottom stays in view**

The model takes the advice and draws a bottom bar, on a laptop too. The fixer did not add the bar; it is in the recorded example.

## Fix

Delete the words in bold from all four sizes. The line then says only facts: what the screen is, its size, and that the page scrolls.

- No sentence is added and no size gets its own wording. Where a bar or a menu goes is the model's choice.
- The line is in every request, so the test recordings and all 28 example recordings are made again (about $2).
- Check after, for XWZ029: run the fixer on three Laptop and three phone examples and count the mocks where a part lies on top of the page's end or touches the mock's edges. If there are some, file a new issue.
- Check after: do phone examples still get a bottom tab bar where one fits, and are Laptop and Monitor examples free of it? If phones lose it, that is a new finding to look at, not a reason to put the sentence back for phones.

## Related

- XWZ029 (the broken pinned bar, closed) most likely had the same cause. Its check moved here.

## Thread
- 2026-12-14 Claude: the note on XWZ024's line removed (Zel: ignore it); XWZ029's check after the fix moved here.
- 2026-12-14 Claude: rewritten after Zel's comment: no wording per screen size, say facts and let the model decide. The fix is now a deletion for all four sizes.
- 2026-12-14 Claude: filed from what Zel saw on the live site in the clinic example (Laptop), then checked on a local copy of that project.
