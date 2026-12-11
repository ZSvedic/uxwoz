---
type: bug
status: done
priority: high
created: 2026-12-11
closed: 2026-12-11
---
# XWZ004 The number of free mocks left changes from place to place

All four testers could not tell what they have. One saw the menu say 25, then 35; another 37, then 36. After sign-up the card says *about 40 more free mocks*, then the menu says 94 or 95, and the Model list says 64, 45 and 95 depending on the model.

Seen by: all four.

- The cause is honest (a dollar allowance, counted in mocks of the chosen model), but nothing says so.
- *About 40 more* next to *95 left* reads as a bug.
- Wanted: one number in one place, or a line that says the count depends on the model.

![After sign-up, phone](pics/XWZ004-a.png)
*After sign-up, phone*

![The menu, HN engineer](pics/XWZ004-b.png)
*The menu, HN engineer*

## The fix (Zel, 2026-12-11)

Show the balance in dollars, in round amounts, and turn each model's price around.

- **Round amounts.** A visitor starts with **$0.50** of free credit (today $0.20). Registering adds **$0.50** (today $0.32), so a registered person has **$1.00**.
- **The balance is dollars everywhere**, two decimals: the menu says *$0.50 free credit*, the offer *Register for $0.50 more free credit*, the thanks *Thanks. You now have $1.00.* No count of mocks left anywhere, so nothing can disagree.
- **The Model list says mocks per $1**, worked out from each model's price: *Haiku · fastest · 185 mocks per $1*, *Terra · 125 mocks per $1*, *Sol · best · 86 mocks per $1*. The line does not change as the balance goes down.
- **Info on a mock** keeps its exact cost (*$0.0005*).
- Later, *Add $5* fits with no new words.

To settle while building:

- **The caps were sized for $0.20.** A network's visitors share $0.60 a day, so two visitors on one network now use it up. All the public shares $3 a day and $20 a month: six full visitors end the day. Raise them with the allowance, or the Hacker News day stops early.
- **People who already have a balance**: leave it, or lift it to the new amounts.
- The messages that say *free mocks* (*You have used your free mocks*, *used one of your free mocks*) change to *free credit*.

![Fixed: the offer in dollars on the live site](pics/XWZ004-fixed.png)
*Fixed: the offer in dollars on the live site*

## Thread
- 2026-12-11 Claude: resolved. The balance is in dollars everywhere, $0.50 then $0.50 more; the Model list says mocks per $1
- 2026-12-11 Claude: verified on the live site: the menu says *$0.09 free credit · Register* (then $0.06 after my draws), the offer says *Register for $0.50 more free credit*, the Model list says *GPT-6.1 Terra · 125 mocks per $1*, Sol 86, Haiku 185. A fresh visitor's /api/me gives $0.50. Locally, signing up said *Thanks. You now have $1.00.* No count of mocks anywhere. Note: the pane's own old visitor still has a $0.10 allowance, as designed (balances stay).
- 2026-12-11 Claude: added the fix Zel chose: dollars for the balance, $0.50 then $0.50 more, mocks per $1 in the Model list.
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
