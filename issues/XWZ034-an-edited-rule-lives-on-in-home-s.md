---
type: bug
status: todo
priority: mid
created: 2026-12-21
---
# XWZ034 An edited rule lives on in Home's code

You change or delete a rule in the Rules box, but Home's HTML still holds the old rule as a `<meta name="rule">` tag. Later mocks and *Export project* get Home's HTML, so they still see the old rule.

**Steps:** start a new project. Wait for Home. Open *Rules*, change one of the picked rules. Export the project and look at Home's file: the old text is there.

**Why:** the rule is stored in two places, the Rules box and Home's HTML, and only the box is edited. The same pattern as defect 1 in [the ten defects](process/plans/2026-12-15-xwz031-ten-defects.md#a-rule-stays-in-homes-code-after-you-change-it).

**Likely fix:** once the rules are read into the box (`screenRules` in `core/src/frame.ts`, called for the first Home in `web/src/drawing.ts`), drop the `<meta name="rule">` tags from Home's saved HTML. The box is then the only copy. Better still, wait for the architecture review the plan ends with: it should answer this class of defect as a whole.

## Thread
- 2026-12-21 Claude: filed from limit 1 of the ten-defects plan; checked in the code, nothing removes the tags.
