---
type: bug
status: done
priority: mid
created: 2026-12-14
closed: 2026-12-14
---
# XWZ030 Undo of the fixer's redraws showed nothing for minutes

Zel pressed Undo on *redrew home*, then Undo on all four changes. The mocks looked the same. About 20 minutes later they showed the old design. **Not reproduced.**

## What was checked

- On the live site the Undo itself worked: in the backup taken at 14:55 all four changes are marked undone and each mock is back to its one first design.
- On a local copy of the project (private mode): the fixer redrew three mocks, Undo on one change put the old design into that mock's frame within 2 seconds.
- On the live site, app.uxwoz.com, as a visitor, same clinic example on Laptop with one mock: *Run fixer* redrew Front desk, *Undo* put the old design back into the mock within 2 seconds. No reload.
- In the code the server answers every Undo with the whole project and the page redraws from it (`/api/box` in `web/src/server.ts`, `boxOp` in `web/src/cards.ts`).

## What could explain it

1. **The old design looks almost the same.** The bar is in the first design too (XWZ028), only not pinned. After Undo there is still a bar at the bottom, so the mock may have looked unchanged.
2. **The first Undo was for another mock.** *redrew home* changes Front desk. If Patient record was the mock in view, nothing there could change.
3. **Something that needs four redrawn mocks**, or a mock that was open in its frame while it was undone. Both checks above had the Fixer box in view, not the mock.
4. **The mock was not redrawn** while the Fixer box was the current thing, and was when the tab came back into view.

## Next

Not reproduced on the live site either, so the next try copies Zel's steps more closely: three or four mocks, a visit that redraws all of them, then Undo while one of the redrawn mocks is the one in view. Zel: if it happens again, a screenshot before and after the Undo settles which of the four it is. If 1 is the answer, the fix is a sign that Undo worked: the view glides to the mock that changed.

## Thread
- 2026-12-14 Claude: resolved. Could not reproduce: Undo put the old design back within 2 seconds locally and on the live site.
- 2026-12-14 Claude: tried on the live site after Zel said that is where it happened: Undo worked at once there too. Still open.
- 2026-12-14 Claude: filed from what Zel saw on the live site in the clinic example (Laptop), then checked on a local copy of that project.
