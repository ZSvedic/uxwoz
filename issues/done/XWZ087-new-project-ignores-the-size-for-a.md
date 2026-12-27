---
type: decision
status: done
priority: high
created: 2026-12-27
picked: A
closed: 2026-12-27
---
# XWZ087 New project ignores the size for a sample opened before

You open a sample at Monitor size. Later you pick the same sample in New project with **Design for: Small phone**. The old Monitor project opens again, and nothing says that your size was ignored. It looks as if new mocks were drawn in the wrong shape.

![After picking Small phone: the old 1920 × 780 project, with the sample's sentence at the bottom](pics/XWZ087-a.jpg)

**What really happens.** No new mock is drawn and nothing is stretched. UXWoz keeps one project per sentence, so the same sentence opens the project that is there, at the size it was first drawn. The size is used only for a new project's Home.

Two things make it look like a new drawing:
- The sample's sentence shows at the bottom, as it does while a new sample draws.
- New project showed *Small phone* and took the click without a word.

There is also no way to change a project's size: Start over keeps it too. Only Delete, then New project, does it. The same should happen with a sentence of the person's own, as it goes through the same code (not tried).

## Seen on the live site, 2026-12-27
1. 12:11:37 Freelancer invoices opened at Monitor: Home drawn (recorded).
2. 12:12:20 and 12:12:42 the project was loaded again, with no drawing call. Design for says *Small phone*.
3. Repeated by Claude in a tab of its own: picked Small phone, pressed Freelancer invoices. One call to load the project, none to draw; all four mocks still 1920 × 780.

## Options

### A: Another size makes another project (recommended)
The same sentence at Small phone makes a second project beside the Monitor one. The same sentence at the same size still opens the old one. This is what *New project* promises, and nothing is lost. The biggest change: today the sentence alone is the project's key.

### B: Open the old one, and say so
A hint: *You already have this project, at Monitor size.* Small change, but the person still does not get the phone version.

### C: Ask
*You have this project at Monitor size. Open it, or draw it again at Small phone?* Drawing again deletes the old mocks, as Start over does.

## Where
`openProject` in `src/packages/web/src/app.ts` uses `device` only when there is no Home; `openFrom` and the samples' click in `menu.ts`; `screenKey` in `src/packages/core/src/keys.ts`; in `spec/behavior.md`, *A sentence the person already has a project for opens that project* and *Design for*.

## Thread
- 2026-12-27 Claude: resolved. Another size makes another project. Live 2026-12-27: Plant care at Monitor and Small phone, both in Recent, each at its own size.
- 2026-12-27 Zeljko: picked A (Another size makes another project), in chat. No code yet.
- 2026-12-27 Claude: filed from Zel's feedback on the live site: "I have selected a small phone [...] but they still have the aspect ratio of a monitor." Reproduced.
