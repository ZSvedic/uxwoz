---
type: bug
status: done
priority: high
created: 2026-12-23
closed: 2026-12-23
---
# XWZ064 Back does nothing the first time after a mock is drawn

Press **←**, or the browser's Back, right after a new mock, an Edit or an Undo: nothing happens. The second press works. After a theme switch it takes one press for each mock on the canvas. The shared player has the same fault with the browser's Back.

Four of eight testers hit it by themselves, on every try. It makes the app feel broken.

Cause: a new page in a mock's frame adds a hidden step to the browser's history.

## Thread
- 2026-12-23 Claude: resolved. Fixed: one press of Back is one step, also right after a draw. Checked by me in the app.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
