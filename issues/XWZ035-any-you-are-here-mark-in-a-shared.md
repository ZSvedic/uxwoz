---
type: bug
status: todo
priority: low
created: 2026-12-21
---
# XWZ035 Any you-are-here mark in a shared part becomes a link

When a part becomes a component, every item marked `aria-current` turns into a link to the mock it was drawn on. That is right for a row of links, wrong for anything else: a calendar's *today* cell, or the current step of a wizard, becomes a link to Home.

**Case:** a shared part holds a calendar with today marked. Click *today* on any mock: it opens Home.

**Why:** `currentAsLink` in `core/src/frame.ts` reads one mark as one meaning ("this item is the screen you are on"). Models also use it for "today" or "the current step". See [the ten defects, limit 2](process/plans/2026-12-15-xwz031-ten-defects.md#any-item-marked-you-are-here-becomes-a-link-when-its-part-is-shared).

**Likely fix:** turn the mark into a link only for `aria-current="page"` (the value that means "this page"); for `date`, `step` and others just drop the mark. Not seen in a real mock yet, so low priority; the architecture review may replace it.

## Thread
- 2026-12-21 Claude: filed from limit 2 of the ten-defects plan; `currentAsLink` treats every non-false value alike.
