---
type: bug
status: done
priority: mid
created: 2026-12-22
closed: 2026-12-22
---
# XWZ059 Our style glues checkbox lines and cuts bullets

In three recorded mocks a name touches its amount or its checkbox (*Lemons2*, *Maya☐*), or bullets are cut off at the left edge. Each pair: now, and with two lines of CSS, tried on the pictures only.

![Now and with the fix, three mocks](pics/XWZ059-a.png)

## Cause

Our style, not the model's HTML, as in [XWZ045](done/XWZ045-small-text-after-a-checkbox-sits-on.md). Drawing again does not help: it came back.

- Pico makes a checkbox's label only as wide as its text, so an amount the model puts at the right edge has nowhere to go.
- Pico gives every list item a bullet, also when the model wrote `list-style:none` on the list.

## Fix (done)

Two lines in `SCREEN_CSS` (`core/src/frame.ts`), which the app, the player and the export use:

```css
label:has([type=checkbox], [type=radio]) { width: auto; }
[style*="list-style"] > li { list-style: inherit; }
```

No prompt change and no new recording: old mocks are right as soon as it is live. Of the 244 new and 312 older recorded designs, 4 look different with it, all for the better.

![After the fix, four mocks](pics/XWZ059-b.png)

## Thread
- 2026-12-22 Claude: resolved. Zel said yes. Live and checked on Split a bill, New tab, the second design; a test in headless Chrome keeps it.
- 2026-12-22 Claude: found in XWZ042's review.
