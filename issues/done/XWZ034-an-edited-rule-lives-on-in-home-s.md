---
type: bug
status: done
priority: mid
created: 2026-12-21
picked: C
closed: 2026-12-21
---
# XWZ034 An edited rule lives on in Home's code

You change or delete a rule in the Rules box, but Home's HTML still holds the old rule as a `<meta name="rule">` tag. Later mocks and *Export project* get Home's HTML, so they still see the old rule.

**Steps:** start a new project. Wait for Home. Open *Rules*, change one of the picked rules. Export the project and look at Home's file: the old text is there.

**Why:** the rule is stored in two places, the Rules box and Home's HTML, and only the box is edited. The same pattern as defect 1 in [the ten defects](process/plans/2026-12-15-xwz031-ten-defects.md#a-rule-stays-in-homes-code-after-you-change-it).

## Options

### A: Home keeps no rule tags (recommended)
Once Home's rules are read into the Rules box, the `<meta name="rule">` tags are removed from Home's saved HTML. The same for a recorded Home when it is played back. The box is then the only copy: an edit there is the only truth, and nothing has to be kept in step. About five lines next to `adoptDrawn`, which already rewrites Home's HTML the same way. No prompt change, no re-recording.

### B: An edit in the box rewrites Home's tags too
Every change in the Rules box also finds and changes the tag in Home's HTML. Two copies kept in step by code: more code, and the next place that edits rules can forget it. This is the pattern defect 1 warned about.

### C: Wait for the architecture review
The prompt at the end of the ten-defects plan asks for one rule against "a thing stored twice". Leave this open until that review is written, then fix it by its rule.

## Thread
- 2026-12-21 Claude: resolved. Fixed by XWZ036: rule tags leave Home's stored HTML (new drawings, recordings and the format 8 migration); Rules is the only copy.
- 2026-12-21 Zeljko: picked C (Wait for the architecture review).
- 2026-12-21 Claude: added three options; A recommended, it removes the second copy instead of syncing it.
- 2026-12-21 Claude: filed from limit 1 of the ten-defects plan; checked in the code, nothing removes the tags.
