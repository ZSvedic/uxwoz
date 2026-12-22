---
type: feature
status: done
priority: low
created: 2026-12-22
closed: 2026-12-22
---
# XWZ050 Remove Export the rules from the menu

*Export the rules* downloads the list in Rules as a text file. It is a leftover: it came on 2026-11-07, when there was no other export. Two days later came *Export project…*, whose zip has the same rules in `rules.md`.

## What goes

- The menu row (`index.html`), its code (`cards.ts`), `boxesMarkdown` (`boxes.ts`) and its test (`cards.test.ts`).
- The mentions in `spec/behavior.md` (the menu, an edit link's menu, what needs an account), in the code map in `AGENTS.md`, and in the comments of `menu.ts` and `cards.ts`.

## What is lost

- A visitor without an account can no longer download the rules. They can still read them on the canvas.
- A person on an edit link has no download at all. Their menu keeps Theme, Sound and Privacy.

## Done means

*Export project…* is the only export in the menu, its zip still has `rules.md`, and an edit link's menu has no empty *This project* heading.

## Thread
- 2026-12-22 Claude: resolved. live since 2026-12-22, 17:02, and checked on app.uxwoz.com.
- 2026-12-22 Claude: built, checked and merged; goes live with the next push.
- 2026-12-22 Zel: asked what it is for, then: file an issue to remove it.
