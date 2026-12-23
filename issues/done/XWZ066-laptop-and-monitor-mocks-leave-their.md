---
type: bug
status: done
priority: high
created: 2026-12-23
closed: 2026-12-23
---
# XWZ066 Laptop and Monitor mocks leave their right side empty

The content stops at 1450 of 1920 px on Monitor and at 1200 of 1280 px on Laptop, on every mock. Exported pages fill the width. The cause is a limit in Pico's own style that ours forgot to lift.

![The Clinic example on Monitor](pics/XWZ066-a.png)

## Thread
- 2026-12-23 Claude: resolved. Fixed: Laptop and Monitor mocks fill their frame. Checked by me at 1280 and 1920.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
