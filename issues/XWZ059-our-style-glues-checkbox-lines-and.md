---
type: bug
status: needs-human
priority: mid
created: 2026-12-22
---
# XWZ059 Our style glues checkbox lines and cuts bullets

In three recorded mocks a name touches its amount or its checkbox (*Lemons2*, *Maya☐*), or bullets are cut off at the left edge. Each pair: now, and with two lines of CSS, tried on the pictures only.

![Now and with the fix, three mocks](pics/XWZ059-a.png)

## Cause

Our style, not the model's HTML, as in [XWZ045](done/XWZ045-small-text-after-a-checkbox-sits-on.md). Drawing again does not help: it came back.

- Pico makes a checkbox's label only as wide as its text, so an amount the model puts at the right edge has nowhere to go.
- Pico gives every list item a bullet, also when the model wrote `list-style:none` on the list.

## Fix (recommended)

Two lines in `SCREEN_CSS` (`core/src/frame.ts`), which the app, the player and the export use:

```css
label:has([type=checkbox], [type=radio]) { width: auto; }
[style*="list-style"] > li { list-style: inherit; }
```

No prompt change and no new recording: old mocks are right as soon as it is live. Of the 244 designs, 3 are hit, and all 3 come out right. `starters:check` can learn to see both.

## Thread
- 2026-12-22 Claude: found in XWZ042's review.
