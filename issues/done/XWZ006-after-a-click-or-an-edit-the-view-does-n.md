---
type: bug
status: done
priority: high
created: 2026-12-11
closed: 2026-12-11
---
# XWZ006 After a click or an Edit the view does not come to rest on the new mock

Clicking *View Chablis stock* in a mock: the bar said *Wine details* but the view settled on empty sky with the new mock half off the top right, until the crosshair was pressed. Milder after an Edit: the mock stayed half below the fold.

Seen by: Designer.

- Seen on a Large phone project, pane about 800 px wide, tab in front.
- Not reproduced by me yet. A background tab pauses the glide, so check with the tab in front first.

![Where the view came to rest](pics/XWZ006-a.png)
*Where the view came to rest*

![Fixed: after a click the view rests on the new mock (Large phone, live)](pics/XWZ006-fixed.png)
*Fixed: after a click the view rests on the new mock (Large phone, live)*

## Thread
- 2026-12-11 Claude: resolved. A new mock is drawn where it stays and the view rests on it
- 2026-12-11 Claude: verified on the live site: on a Large phone project (Recipe box) at 429 px wide, a click on *Lemon chickpea pasta* drew the new mock below its parent and the view came to rest on it, whole and in view. Same after a click in a Laptop mock at 375 px and after an Edit at 750 px. Not tried at exactly 800 px with a Large phone mock: the pane cannot click inside a scaled frame.
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
