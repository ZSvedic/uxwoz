---
type: bug
status: done
priority: mid
created: 2026-12-11
closed: 2026-12-11
---
# XWZ015 A comment's pin landed on the wrong part in the player

In the player: Comment, then a click on *Book appointment*. The page jumped up about 100 px and the pin attached to *Dr. Patel*, drawn next to *Dr. Rivera*.

Seen by: Designer.

- The tester says it may be partly the test browser. The founder's pin on *Medium · $60* landed right.
- Not reproduced by me yet.

![The pin and where it was meant](pics/XWZ015-a.png)
*The pin and where it was meant*

![Fixed: pin 3 on Add a habit, no jump (demo player)](pics/XWZ015-fixed.png)
*Fixed: pin 3 on Add a habit, no jump (demo player)*

## Thread
- 2026-12-11 Claude: resolved. No page jump; a pin sits on its part's corner
- 2026-12-11 Claude: verified locally in the demo's comment link: Comment, then a click on *Add a habit*: the frame did not move (same place before and after) and pin 3 sits on Add a habit's top left corner, the note titled *Add a habit*. One thing to look at: a pin for *Settings*, next to it, sits just left of Settings' corner, which reads as Add a habit's right corner.
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
