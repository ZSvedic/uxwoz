---
type: bug
status: todo
priority: mid
created: 2026-12-14
---
# XWZ029 A bar pinned to the bottom touches the mock's edges and hides the end of the page

After the fixer redrew the clinic's mocks with the bar *pinned to the viewport*, two things were wrong in each mock. Both reproduced on a copy of the project by pinning the bar the way a model does (`position: fixed; bottom: 0; left: 0; right: 0`).

1. **The bar's ends touch the mock's edges.** *Front desk* starts 8 px left of the mock's edge and *Book appointment* ends 8 px past the right one.
2. **The end of the page cannot be reached.** The last table ends 12 px under the bar, and the mock does not scroll: the wheel moves the canvas.

![A pinned bar on the Front desk mock](pics/XWZ029-a.png)
*Local copy: the bar's words at the edges, the last row under the bar*

## Why

- A pinned bar leaves the page: it no longer sits inside the mock's 24 px side padding, and Pico pulls a nav's items 8 px outward.
- It also takes no room, so the page is exactly as tall as the mock (560 of 560 px) and there is nothing to scroll, while the bar covers the last 79 px.
- With the model's first choice, `position: sticky`, neither happens: the bar keeps the padding and the page is 615 px tall.

## Fix

Generic, in the mock's own page (`core/src/frame.ts`), no prompt change:

- a bar pinned to the top or bottom keeps the mock's side padding;
- the page keeps room for a bar pinned to the bottom, so its end can be scrolled into view.

To settle: do it in CSS for `[style*="position:fixed"]`, or have the frame's script turn a bar pinned to an edge into a sticky one. The second is simpler and also mends old mocks.

## Thread
- 2026-12-14 Claude: filed from what Zel saw on the live site in the clinic example (Laptop), then checked on a local copy of that project.
