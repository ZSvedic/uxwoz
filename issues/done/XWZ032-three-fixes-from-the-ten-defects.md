---
type: bug
status: done
priority: high
created: 2026-12-15
closed: 2026-12-15
---
# XWZ032 Three fixes from the ten-defects review: a component's current item, glued bars, rules as meta tags

Three fixes Zel approved on 15 December, from the review of ten defects left after XWZ031.

1. **Defect 2, a component's current item.** A part saved as a component from a mock kept that mock's
   current mark, so every mock that pasted it showed the wrong item as current. Now the marked item
   becomes a link to that mock (`data-action="@<mock's name>"`) and the mark is dropped. The same for
   filing and for Home.
2. **Defects 4, 5, glued bars.** `glued` in `frame.ts`, its call in the frame's script and its tests
   are deleted.
3. **Defects 6 to 9, Home's rules.** Home writes each rule as `<meta name="rule" content="id: text">`,
   like `<meta name="idea">`, and they are read the way the idea is. The rule-line reading in
   `readReply` and its tests are deleted. This changes prompt bytes: one re-recording at the end.

## Thread
- 2026-12-15 Claude: resolved. Built from Zel's message (the plan file was not in the repo), critic read it, re-recorded; on main, not pushed. Two limits noted in the journal of 15 December.
- 2026-12-15 Claude: the three fixes are merged; a critic read the diff and found nothing blocking. Two limits of the fixes as asked, for Zel: Home's rule tags stay in Home's HTML (as the idea's does), so a rule later changed in Rules still stands in Home's code that later mocks and the export get; and any item marked current becomes a link, a calendar's today cell too.
- 2026-12-15 Claude: filed; fix 2 done by the lead, builders on 1 and 3.
