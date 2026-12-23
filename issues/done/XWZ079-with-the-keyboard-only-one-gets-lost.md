---
type: bug
status: done
priority: mid
created: 2026-12-23
closed: 2026-12-23
---
# XWZ079 With the keyboard only, one gets lost

- When the menu, New project, a card or a mock opens or closes, the keyboard's place is lost or stays behind it.
- Tab walks out of an open panel into the dimmed page.
- The ring that shows the place inside a mock is almost invisible.
- A screen reader hears *Generated mock* for every mock, no names for the fields, and nothing when a mock is ready.

## Thread
- 2026-12-23 Claude: resolved. Fixed: the keyboard's place goes into what opens and back when it closes; every mock and field has a name; a mock that is ready is said once.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
