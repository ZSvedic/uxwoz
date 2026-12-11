---
type: bug
status: done
priority: mid
created: 2026-12-11
closed: 2026-12-11
---
# XWZ010 A tall mock cannot be scrolled, and its rows spill off the right edge

After an Edit the time slots went below the fold of a Large phone mock. The wheel over the mock moved the canvas, dragging selected text. The founder's only way out was another Edit, *make it compact*. In the same mock *Large · $75* and *Sun, Dec 13* were cut off on the right.

Seen by: Founder.

- Expected: the mock scrolls like a phone screen, or a hint how.
- Check first whether this was a mock that was not the current one, or the pane's wheel.

![The slots are below the fold](pics/XWZ010-a.png)
*The slots are below the fold*

![Rows cut off on the right](pics/XWZ010-b.png)
*Rows cut off on the right*

![Fixed: the tall recipe mock scrolled to its end by a mouse drag](pics/XWZ010-fixed.png)
*Fixed: the tall recipe mock scrolled to its end by a mouse drag*

## Thread
- 2026-12-11 Claude: resolved. A mouse drag scrolls a tall mock; wide rows wrap
- 2026-12-11 Claude: verified on the live site: a tall Large phone mock (Lemon chickpea pasta, 429 px wide, 100%) scrolled to its last step by a mouse drag inside it; in the pantry mock a drag scrolled the list of cards inside the mock while the canvas stayed. Rows wrap inside the mock; nothing cut off on the right. The wheel was not tried (the pane has none).
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
