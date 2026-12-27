---
type: feature
status: done
priority: mid
created: 2026-12-27
closed: 2026-12-27
---
# XWZ089 Project info: prompt, size, model, rename

There is no place that tells what a project is: the prompt it was made from, its size, its model. And no way to rename it. Zel looked for both in the menu.

**Today.** The prompt shows in full only when the mouse rests on the project's name, or in ℹ️ Info on Home. The model is in each mock's Info. The size is not shown anywhere.

## Proposal
A row **ℹ️ Project info** in the menu, first under *This project*. It turns the panel to a page, as Share and Feedback do:

- [ ] **Name**, a field: change it here (see XWZ088).
- [ ] **Prompt**, the whole sentence, with Copy.
- [ ] **Size**: *Small phone, 360 × 500*.
- [ ] **Model**: the one that drew Home, and any others used since.
- [ ] **Mocks**: how many are drawn, and what they cost in all.
- [ ] **Made**: the date.

No page in the tour. The look follows the menu's other pages.

## Where
`src/packages/web/src/menu.ts`, `sharing.ts` (how a menu page works), *This project* in `spec/behavior.md`. The size and models are already in each mock's versions; a name of its own is new stored data.

## Thread
- 2026-12-27 Claude: resolved. Project info in the menu: name (to change), prompt, size, model, mocks and cost, date. Checked live 2026-12-27, also at 390 px.
- 2026-12-27 Claude: filed from Zel's feedback on the live site: "There is also no way to rename a project, or to view info about it (what prompt was used, what model, what aspect ratio etc.)?"
