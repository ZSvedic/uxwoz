---
type: bug
status: todo
priority: low
created: 2026-12-14
---
# XWZ026 An empty Components box is almost three times as wide as the other boxes

In a Laptop project the Components box is 1,335 px wide and the other three are 520 px, even with nothing in it. Reproduced: measured on a copy of Zel's project.

![The Components box between Rules and Data](pics/XWZ026-a.webp)
*Zel's picture, live site*

## Why

By design a component is shown at the mock's own width, so its box is as wide as a mock plus its edges (`componentsWidth` in `web/src/canvas.ts`). The other boxes stop at 520 px (`boxWidth`). The rule does not look at whether the box holds anything.

## Fix

An empty Components box is as wide as the other boxes; it grows to the mock's width when its first component arrives.

- To settle: a box that holds only narrow components (a Back link, a tab bar) on a Laptop project is still 1,335 px wide and mostly empty. As wide as its widest component would be the fuller fix.

## Thread
- 2026-12-14 Claude: filed from what Zel saw on the live site in the clinic example (Laptop), then checked on a local copy of that project.
