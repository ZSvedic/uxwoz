---
type: bug
status: done
priority: mid
created: 2026-12-22
closed: 2026-12-22
---
# XWZ045 Small text after a checkbox sits on top of the checkbox

In the Recipe box example on a large phone, the amounts in the shopping list (*2*, *1 head*, *12 oz*) are drawn over the checkboxes.

| Now | With the one-line fix, tried |
|---|---|
| ![Amounts over the checkboxes](pics/XWZ045-a.png) | ![Amounts beside the names](pics/XWZ045-b.png) |

## Cause

Our style, not the model's HTML. The model wrote something normal: `<label><input type="checkbox"> Lemons <small>· 2</small></label>`.

Pico, the stylesheet under every mock, treats a `<small>` after an input as help text under a text field: it goes on its own line and is pulled up. After a checkbox that puts it on top of the box. The word *Lemons* in between does not count for CSS.

It is so in both looks, clean and sketch. In the 312 recorded designs only this one has it, but any new mock can.

## Fix

One line in `SCREEN_CSS` (`core/src/frame.ts`), which the app, the player and the export all use:

```css
:where([type=checkbox], [type=radio]) + small { display: inline; width: auto; margin: 0; }
```

Help text under a real text field stays as it is. **No prompt change and no re-recording**: old mocks and the example are right as soon as this is live.

## So it does not come back

`bun run starters:check` said nothing: it looks for hangs, script errors and pages that are too wide. Add a fourth reason to `mock-check.ts`: *text lies over a control*. A trial of it on all 312 designs found this mock. It also gave two false alarms, text inside a closed `<details>`, so text that is not shown must be left out.

A test for each: the CSS line on this HTML, and the check on this mock.

## Thread
- 2026-12-22 Claude: resolved. live since 2026-12-22, 17:02, and checked on app.uxwoz.com.
- 2026-12-22 Claude: built, checked and merged; goes live with the next push.
- 2026-12-22 Claude: filed at Zel's request, cause found and the fix tried in headless Chrome. Not fixed in the app.
