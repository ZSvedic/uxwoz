---
type: decision
status: done
priority: mid
created: 2026-12-11
picked: A
closed: 2026-12-21
---
# XWZ014 A share link shows the sketch look when the owner works in Clean

The owner worked in the Clean theme; the partner opening `/s/<token>` saw the same mock hand-drawn. *It looked like a doodle for him and not like mine, weird.* The spec says the player always uses the Mockup theme, so this is as designed.

Seen by: Phone friend.

![What the partner saw](pics/XWZ014-a.png)
*What the partner saw*

## Options

### A: Follow the owner
The player shows the theme the owner had when the link was made. My recommendation.

### B: Keep sketch
Sketch tells a reviewer it is unfinished; add nothing.

## Thread
- 2026-12-21 Claude: resolved. Built A: every link of a project shows the theme the owner works in now.
- 2026-12-21 Claude: built A, with one change: a link shows the theme the owner works in now, not the one they had when it was made, so a switch never leaves old links in the old look. The owner's page tells the server the theme with a new link, on a switch, and when the project's links load.
- 2026-12-21 Zeljko: picked A (Follow the owner).
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
