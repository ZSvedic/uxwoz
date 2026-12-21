---
type: bug
status: done
priority: low
created: 2026-12-21
closed: 2026-12-21
---
# XWZ035 Any you-are-here mark in a shared part becomes a link

When a part becomes a component, every item marked `aria-current` turns into a link to the mock it was drawn on. That is right for a row of links, wrong for anything else: a calendar's *today* cell, or the current step of a wizard, becomes a link to Home.

**Case:** a shared part holds a calendar with today marked. Click *today* on any mock: it opens Home.

**Why:** `currentAsLink` in `core/src/frame.ts` reads one mark as one meaning ("this item is the screen you are on"). Models also use it for "today" or "the current step". See [the ten defects, limit 2](process/plans/2026-12-15-xwz031-ten-defects.md#any-item-marked-you-are-here-becomes-a-link-when-its-part-is-shared).

## Options

### A: Only "page" becomes a link (recommended)
`aria-current` already says what it means: `page` is "the screen you are on", while `date`, `step`, `time` and `location` mean other things. `currentAsLink` turns only `page` (and `true`, the plain "current one of a set" a model may write on a row of links) into a link. Other values just lose the mark, so a calendar's today cell stays a plain cell. One condition in `core/src/frame.ts`, a test for each value. No prompt change.

### B: Guess by where the item sits
Turn the mark into a link only inside a `<nav>` or a row of links. A guess about what a part "is": the kind of special case the ten defects taught us to avoid.

### C: Leave it until it happens
No real mock has shown it yet. Fix it when one does.

## Thread
- 2026-12-21 Claude: resolved. Gone with XWZ036: shared components and currentAsLink were removed; old components were pasted once by the migration.
- 2026-12-21 Zeljko: Option D: Wait for architecture review, then we will be smarter.
- 2026-12-21 Claude: added three options; A recommended, it reads the mark's own value instead of guessing.
- 2026-12-21 Claude: filed from limit 2 of the ten-defects plan; `currentAsLink` treats every non-false value alike.
