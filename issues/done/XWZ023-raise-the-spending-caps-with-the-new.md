---
type: decision
status: done
priority: high
created: 2026-12-11
picked: B
closed: 2026-12-21
---
# XWZ023 Raise the spending caps with the new free credit

XWZ004 raises the free credit from $0.20 to **$0.50** for a visitor and **$1.00** once registered. The caps that protect your money were sized for $0.20: left as they are, the site stops giving live mocks early on a busy day. How high should they go?

| Cap | Today | What it means at $0.50 |
|---|---|---|
| Visitors on one network, a day | $0.60 | two visitors use it up (an office, a conference wifi) |
| All the public, a day | $3 | six full visitors end the day; guests stop at 70%, $2.10 |
| All the public, a month | $20 | 40 full visitors |
| New accounts on one network, a day | 3 | unchanged by this |

- When a cap is hit, the examples still open (recordings cost nothing); a new mock of one's own is refused until the next day.
- Most visitors spend far less than their credit: in the test round a whole visit cost about $0.01 to $0.05.
- The caps change from `/admin` at once, no deploy. The defaults live in `people.ts` (`CAPS`).
- The OpenRouter credit has to cover the day cap: see XWZ001 ($11.89 left).

## Options

### A: Same proportions
Network $1.50 a day, public $8 a day, $50 a month. The worst day costs $8. My recommendation for the friends' day.

### B: Launch size
Network $2 a day, public $25 a day, $100 a month. About 500 to 2,000 real visits a day. My recommendation for the Hacker News day, lowered again after. Needs a top-up first (XWZ001).

### C: Leave the caps
Worst day stays $3. On Hacker News live mocks stop within the first hour or so, and late visitors see only the examples.

## Thread
- 2026-12-21 Claude: resolved. Built B: defaults $2 a network a day, $25 a day, $100 a month; saved caps equal to the old defaults go back to the new ones once.
- 2026-12-21 Zeljko: picked B (Launch size).
- 2026-12-11 Claude: filed after Zel chose the new amounts in XWZ004.
