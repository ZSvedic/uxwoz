---
type: bug
status: done
priority: low
created: 2026-12-14
closed: 2026-12-14
---
# XWZ027 After Run fixer the notes still count down to the next visit from the old number

After three mocks Zel pressed *Run fixer*. The notes then said *The next visit comes after 2 more mocks.* A visit just happened, so the next one should be 5 mocks away. Reproduced on a copy of the project: same sentence after a run by hand.

![The fixer's notes after a run by hand](pics/XWZ027-a.png)
*Zel's picture, live site*

## Why

The count is `5 - (mocks settled % 5)` (`web/src/boxes.ts:206`, `web/src/flip.ts:124`), and the server visits when the settled count reaches a multiple of 5 (`web/src/drawing.ts:172`). A run by hand, or an Edit of a box, does not enter into either.

## Fix

Count from the last visit of any kind: the next visit comes 5 newly settled mocks after it. The sentence and the server must use the same count, or the notes promise a visit that does not come.

![Notes after Run fixer, live](pics/XWZ027-b.png)
*Live site, clinic example on Laptop, 3 mocks, after Run fixer: The next visit comes after 5 more mocks.*

## Thread
- 2026-12-14 Claude: resolved. Live: after Run fixer on 3 mocks, the notes say the next visit comes after 5 more mocks.
- 2026-12-14 Claude (verifier): live, clinic (Laptop) and plant care (Large phone), 3 mocks each, Run fixer: both notes say the next visit comes after 5 more mocks. Done.
- 2026-12-14 Claude: filed from what Zel saw on the live site in the clinic example (Laptop), then checked on a local copy of that project.
