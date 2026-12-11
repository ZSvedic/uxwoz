---
type: feature
status: done
priority: low
created: 2026-12-11
closed: 2026-12-11
---
# XWZ012 A mock is never fitted below a readable size

A Laptop project opened on a phone is fitted to the 375 px window: the mock is shown at about a quarter of its real size, and the four buttons, drawn at the canvas's scale, are about 30 px wide. Rare: a phone starts new projects and the examples at phone size, so it takes a project made on a desktop or an edit link.

![375 px wide](pics/XWZ012-a.png)
*A Laptop mock on a 375 px window*

## The rule (Zel, 2026-12-11)

Keep the same size on every screen. A mock's real size (one mock pixel is one screen pixel) is about the same in inches on a laptop and on a phone, so nothing needs saving.

- When fitting would show a mock below about half its real size, open it at real size from its top left corner. The person pans, or pinches out to see all of it.
- The four buttons stay in view: under the mock's middle they would be off the screen.
- Unchanged: on a large window a phone mock is still shown larger than real size (up to 1.5 times).

Open: what *100%* in the bar means then (fitted today). Touches the canvas's zoom math, so `bun run touch:check`.

The layout in the picture is its own issue: XWZ024.

Seen by: HN engineer, Phone friend.

![Fixed: a Laptop mock on a 375 px window opens at real size from its top left, buttons in view](pics/XWZ012-fixed.png)
*Fixed: a Laptop mock on a 375 px window opens at real size from its top left, buttons in view*

## Thread
- 2026-12-11 Claude: resolved. Below half its real size a mock opens at real size from its top left, buttons in view
- 2026-12-11 Claude: verified on the live site at 375 × 812: the todo project's Laptop mock opened at real size (no scaling) from its top left, the four buttons readable at the bottom of the view.
- 2026-12-11 Claude: rewritten. Was "the buttons are too small to tap"; Zel proposed the same size on every screen instead. Priority mid to low: a real phone rarely gets a Laptop mock.
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
