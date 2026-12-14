---
type: bug
status: todo
priority: mid
created: 2026-12-14
---
# XWZ030 Undo of the fixer's redraws showed nothing for minutes

Zel pressed Undo on *redrew home*, then Undo on all four changes. The mocks looked the same. About 20 minutes later they showed the old design. **Not reproduced.**

## What was checked

- On the live site the Undo itself worked: in the backup taken at 14:55 all four changes are marked undone and each mock is back to its one first design.
- On a local copy of the project (private mode): the fixer redrew three mocks, Undo on one change put the old design into that mock's frame within 2 seconds.
- In the code the server answers every Undo with the whole project and the page redraws from it (`/api/box` in `web/src/server.ts`, `boxOp` in `web/src/cards.ts`).

## What could explain it

1. **The old design looks almost the same.** The bar is in the first design too (XWZ028), only not pinned. After Undo there is still a bar at the bottom, so the mock may have looked unchanged.
2. **Public mode differs from the local check.** The local copy ran in private mode; the live site keeps a desk per person.
3. **The mock was not redrawn** while the Fixer box was the current thing, and was when the tab came back into view.

## Next

Reproduce on the live site or a local public copy: a Laptop project, a fixer visit that redraws a mock, Undo from the notes, and compare the mock's frame before and after without leaving the tab. If 1 is the answer, the fix is a sign that Undo worked: the view glides to the mock that changed.

## Thread
- 2026-12-14 Claude: filed from what Zel saw on the live site in the clinic example (Laptop), then checked on a local copy of that project.
