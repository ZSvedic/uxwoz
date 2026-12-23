---
type: bug
status: done
priority: mid
created: 2026-12-23
closed: 2026-12-23
---
# XWZ065 Leaving a mock while it is drawn mixes things up

- **With the dropdown or ←**: the canvas goes to the other mock, but the bar keeps the first one's name, and the four buttons are gone. It stays so when the draw ends.
- **With the browser's Back**: another project opens, or UXWoz closes, and the new mock is never made.

## Thread
- 2026-12-23 Claude: resolved. Fixed: the mock you choose while another is drawn stays current; a reload keeps the steps.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
