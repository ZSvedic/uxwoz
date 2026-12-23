---
type: bug
status: done
priority: mid
created: 2026-12-23
closed: 2026-12-23
---
# XWZ074 Turning the phone, and the mouse wheel's zoom

- After any tap, turning the phone no longer fits the mock: it runs off the edge. It should stay as it is only when the person zoomed or moved the canvas.
- One notch of a mouse wheel with Ctrl jumps from 100% to 37%. It should be about one step of the zoom menu. A trackpad's pinch is fine and stays.

## Thread
- 2026-12-23 Claude: resolved. Fixed: a mock fits again after a turn, and a wheel notch zooms one step. The touch check passes.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
