---
type: bug
status: done
priority: mid
created: 2026-12-23
closed: 2026-12-23
---
# XWZ077 The admin page hides its answers

- An error from *Give* or *Save the caps* shows only at the top of the page, out of sight, in words from the code (*usd must be…*).
- *Save the caps* says nothing when it worked, and a cap typed but not saved is lost when another button is pressed.
- *Asked for a code* leaves out everybody who registers before drawing anything.
- A friend's open card still says *Asked. The answer comes by email.* after the credit came.
- An email that asked for a code but never registered stays in the database for good. The privacy page says we keep an email *once you register*.

## Thread
- 2026-12-23 Claude: resolved. Fixed: the admin page answers beside the button pressed, and typed amounts stay.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
