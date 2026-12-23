---
type: bug
status: done
priority: high
created: 2026-12-23
closed: 2026-12-23
---
# XWZ070 Typed words are lost when something goes wrong

| When | What happens |
|---|---|
| A rule is over 120 characters, or the connection is down | the sentence is gone, and the message speaks of *the box* and *a line* |
| An Edit fails | the card stays closed; the spec says it opens again with the words |
| The page is reloaded while a first Home is drawn | the sentence is gone, with no word |
| Over 2,000 characters are pasted in New project | the end is cut off, with no word |

## Thread
- 2026-12-23 Claude: resolved. Fixed: a refused rule, a failed Edit and a first sentence cut by a reload all keep their words. Edit checked by me.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
