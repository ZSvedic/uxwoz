---
type: feature
status: done
priority: mid
created: 2026-12-11
closed: 2026-12-11
---
# XWZ009 The mock vanishes while it is edited

The Edit card covers the mock, so you cannot look at it while you describe the change. After *Make the change* there is only sky and *Making the change…* for 8 to 20 seconds. The phone tester thought the work was lost.

Seen by: Phone friend, Designer.

- Wanted: the old design stays visible (dimmed) until the new one arrives.
- On a 720 px tall phone the *Drawing Home…* note also covered Edit and History.
- This is a look change: needs your word before building.

![While the change is made, phone](pics/XWZ009-a.png)
*While the change is made, phone*

![Fixed: while the change is made the old design stays, dimmed, with the note below the buttons](pics/XWZ009-fixed.png)
*Fixed: while the change is made the old design stays, dimmed, with the note below the buttons*

## Thread
- 2026-12-11 Claude: resolved. The old design stays dimmed while a change is made
- 2026-12-11 Claude: verified on the live site at 750 px: after *Make the change* the old design stayed in place, dimmed, and *Making the change…* sat at the bottom, clear of the buttons, until the new design replaced it.
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
