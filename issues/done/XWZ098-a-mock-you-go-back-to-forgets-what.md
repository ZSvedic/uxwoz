---
type: bug
status: done
priority: mid
created: 2026-12-27
picked: A
closed: 2026-12-27
---
# XWZ098 A mock you go back to forgets what you did

A click that opens a *new* mock now remembers what you just did (XWZ091). A click that goes back to a mock already drawn shows it as it was. So you add a meal to the week, and the planner is still empty.

Seen by a tester on the live site on 2026-12-27, in the examples:

| Example | You do | The mock you return to |
|---|---|---|
| Recipe box, three sizes | *Add to Tuesday* | Tuesday still says *Add a meal* |
| Plant care, Small phone | Save a watering for 18 March | The log still starts at 11 March |
| Clinic, Large phone | Cancel an appointment | *Today* still says *Checked in* |
| Word puzzle, Laptop | Finish the puzzle | *Home* still says *Complete today's puzzle* |

It is by design: one link name is one mock, drawn once and kept. A paper mock behaves the same.

## Options

### A: Leave it
A mock shows which screens there are, not a working app. Nothing costs more. `/about` already says that nothing is saved behind the buttons. **My pick.**

### B: The model draws a second state
After an action, the link leads to a mock of its own, such as *week with Tuesday planned*. Truer walks, but more mocks to draw, pay for and keep alike, and a bigger tree.

## Thread
- 2026-12-27 Claude: resolved. Left as it is, Zel's pick. /about already says nothing is saved behind the buttons.
- 2026-12-27 Zeljko: picked A (Leave it).
- 2026-12-27 Claude: filed from the live test after XWZ091.
