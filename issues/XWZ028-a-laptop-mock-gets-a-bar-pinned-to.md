---
type: bug
status: todo
priority: high
created: 2026-12-14
---
# XWZ028 A Laptop mock gets a bar pinned to its bottom, like a phone

The clinic example on Laptop has a bar across the bottom of every mock: *Front desk* on the left, *Waiting room* and *Book appointment* on the right. A web app on a laptop has its bar at the top or its menu at the side; a bottom bar is a phone pattern. The fixer then worked on that bar (*Keep the bottom bar pinned to the viewport*), which made it worse: see XWZ029.

## Why

The bar is in the recorded example itself, drawn by the screen model, not added by the fixer. Our request invites it. The device line for every size ends the same way (`core/src/frame.ts:45-48`):

- Laptop: *a laptop browser window, 1280 × 560 px; the page scrolls inside it, and a bar pinned to its bottom stays in view*
- Monitor: the same sentence.

On a phone that sentence explains how a tab bar behaves. On a laptop it reads as a suggestion.

## Fix

- Laptop and Monitor lose *a bar pinned to its bottom stays in view*. One generic sentence on where navigation goes on a wide screen (top or side) may be needed: try without it first.
- The device line is part of every request, so the cassettes and the 14 Laptop and Monitor recordings are recorded again (about $1). Do it together with any other prompt change that is waiting.
- Check after: no recorded Laptop or Monitor example has a bottom bar.

## Thread
- 2026-12-14 Claude: filed from what Zel saw on the live site in the clinic example (Laptop), then checked on a local copy of that project.
