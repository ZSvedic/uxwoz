---
type: decision
status: needs-human
priority: mid
created: 2026-12-22
---
# XWZ043 New project looks different the first time

The New project dialog has two layouts. With no projects yet, the examples are on top. As soon as you have one project, the prompt box is on top and the examples are at the bottom. The heading changes too.

It does not matter whether you open it from the tour or the menu; only whether you have a project. **Opening an example counts as having a project**: it is saved and listed under Recent like one of your own. So a visitor who has only looked at a sample, and made nothing, already gets the other dialog. It is on purpose (`placeStarters` in `menu.ts`, and `spec/behavior.md`), but it looks like a bug, and people have to find things again the second time.

| No projects yet | One project or more |
|---|---|
| ![Examples on top](pics/XWZ043-a.jpg) | ![Box on top](pics/XWZ043-b.jpg) |

## Options

### A: One dialog, box on top (recommended)
Always *What should we mock up?*, the box, then the examples. Writing your own is what the app is for, and all seven examples still show without scrolling, also on a phone (375 × 812). The code that moves things around goes.

### B: One dialog, examples on top
Always the examples first, then the box. Kinder to a first visitor, because an example is free and instant. Everyone else has to look past the examples each time.

### C: Keep both
No change. A newcomer is shown the examples, everyone else the box.

## Done means
One order and one heading every time (A or B), the paragraph on newcomers in `spec/behavior.md` corrected, and a test that the dialog is the same with and without projects.

## Thread
- 2026-12-22 Zel: only opened the plant sample, made no project, and still got a different dialog.
- 2026-12-22 Claude: filed after Zel noticed it. Checked in the running app: tour and menu, each with no project and with one.
