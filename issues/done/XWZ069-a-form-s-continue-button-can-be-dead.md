---
type: bug
status: done
priority: high
created: 2026-12-23
closed: 2026-12-23
---
# XWZ069 A form's Continue button can be dead

Some mocks check the form in their own script, and the script then opens the next mock. The app blocks that click without a word, since a script must not start a paid draw alone. It was so in 4 of 14 designs with a form, and an Edit does not cure it.

The cure: right after a real press on the form's own button, the script may open one mock. The rule from XWZ021 stays: no real press, no draw.

## Thread
- 2026-12-23 Claude: resolved. Fixed: a form's Continue opens the next mock after a real press; a script alone still cannot.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
