---
type: bug
status: done
priority: low
created: 2026-12-14
closed: 2026-12-14
---
# XWZ026 A component is shown as wide as a whole mock, so the Components box is huge

In a Laptop project the Components box is 1,335 px wide while the other three boxes are 520 px, even when it is empty. The reason: every component is shown as wide as a whole mock. A designer would show a component only as large as it needs to be.

![The Components box between Rules and Data](pics/XWZ026-a.webp)
*Zel's picture, live site*

## Fix (Zel, 2026-12-14)

- **A component is shown at the smallest size that shows it.** A menu with *File*, *Edit* and *Help* at the far end is shown as a short bar: the three words with a little space between, not 1,280 px of white.
- **The Components box is as wide as the other boxes.** It gets wider only when a component cannot be shown narrower.
- An empty Components box is therefore the same size as the others.
- In a mock nothing changes: there the component is as wide as the place it is pasted into.

![Live, Laptop: the four boxes, Components empty](pics/XWZ026-b.png)
*Live site, clinic example on Laptop: Rules, Components, Data and Fixer are each 520 px wide.*

![Local demo: tab-bar in its box](pics/XWZ026-c.jpg)
*Local demo (phone): tab-bar is a 128 x 88 px card, the box 390 px like the others.*

## Thread
- 2026-12-14 Claude: resolved. Live Laptop: all four boxes 520 px with Components empty; local demo: tab-bar shown as a 128 x 88 px card in a box as wide as the others.
- 2026-12-14 Claude (verifier): live Laptop project: all four boxes 520 px with Components empty (no component formed live); local demo: tab-bar shown 128 x 88 px, Components box 390 px like the others. Done.
- 2026-12-14 Claude: rewritten after Zel's comment: a component is shown at its smallest size, not at the mock's width; the box follows.
- 2026-12-14 Claude: filed from what Zel saw on the live site in the clinic example (Laptop), then checked on a local copy of that project.
