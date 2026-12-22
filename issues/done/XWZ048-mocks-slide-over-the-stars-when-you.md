---
type: bug
status: done
priority: high
created: 2026-12-22
closed: 2026-12-22
---
# XWZ048 Mocks slide over the stars when you zoom, and the corner is empty

Zoom out, and the mocks move one way and the stars another. Then flick to the top left corner: you land in empty sky, not on Home.

Both have one cause: **the empty sky before Home changes size with the zoom.** The canvas should be one sheet of paper, with the stars and the mocks printed on it.

| Now: 30%, flicked to the top left | Wanted: same zoom, same flick |
|---|---|
| ![Home far from the corner](pics/XWZ048-b.jpg) | ![Home near the corner](pics/XWZ048-c.jpg) |

The right picture is the app's page, moved for the picture only. Zel's own: [picture](pics/XWZ048-a.jpg).

## Measured

The demo project, a window of 1455 × 1201, scrolled to the top left corner:

| Zoom | Empty sky left of Home | Empty sky above Home | Mocks slid over the stars since 100% |
|---|---|---|---|
| 100% | 504 px | 90 px | 0 |
| 75% | 560 px | 219 px | 182 px right, 152 px down |
| 50% | 615 px | 351 px | 362 px right, 306 px down |
| 30% | 659 px | 456 px | 506 px right, 428 px down |
| 30%, zoomed out near the corner | **990 px** | **691 px** | |

On a sheet of paper, the empty sky would shrink with the zoom: at 30%, about 150 px on the left.

## Cause

All in `canvas.ts`. The stars are fixed to the canvas's corner and scale correctly. The mocks are what moves.

1. **The room before Home is worked out again at every zoom** (`edges`), so that Home sits in the middle of the window when you scroll to the corner. Zoomed out, Home is small, so the room must be large. This came with phone round 2 (2026-11-26), which made *a flick ends on Home* mean *Home in the middle*. At 100% that is right. Zoomed out it is half a window of empty sky.
2. **Zooming near the corner adds more room** (`slack`, same day), to keep the point under the fingers still. It goes away only as you scroll away from the corner. Zoomed out at the corner you are already there, so a flick does nothing and the empty sky stays.
3. **A smaller slide between rows.** Names keep their size on screen, so zoomed out each row is pushed down to make room for them: about 22 px a row at 30%.

## Fix

- **Work out the room once, for 100%, and let it shrink with everything else.** Home is still in the middle at 100%, and moves towards the corner as you zoom out. Keep enough above Home for its name.
- **Up to 100%, no extra room.** At the corner the paper stops at the window's edge.
- **Above 100%** the room must not grow on screen, or a flick would end in empty sky there instead. Keep today's rule for that range, and drop the extra room as soon as the zoom is back at 100% or less.
- **Fix the stars to Home**, not to the canvas's corner, so they stay with the mocks also where the room does change.
- **Keep the rows still**: let the gap between rows hold the names. There is room for that down to about 25%.
- The canvas still fills the window when the project is small.

What changes with it:

- Zooming out near the corner no longer keeps the point under your fingers exactly still: the paper meets the edge first, as in a map or a photo.
- Zoomed out, ← to Home shows it near the corner, not in the middle. At 100% it is in the middle, as now.

The blue behind the stars is a gradient on the window and stays put. It is so soft that this should not show; look at it after the fix.

## Done means

- Test: from 100% down to 10%, Home keeps its place on the stars, and the room before it shrinks with the zoom.
- Test: zoom out near the corner, flick there, and Home is next to the corner. Today's test asks for Home in the middle at 25% too; that part changes.
- *The edges* and *The stars zoom with the canvas* in `spec/behavior.md` rewritten.
- `bun run touch:check` says PASS; looked at on a laptop and a phone, zooming in and out at the corner and in the middle of a large project.

## Thread
- 2026-12-22 Claude: resolved. live since 2026-12-22, 17:02, and checked on app.uxwoz.com.
- 2026-12-22 Claude: built, checked and merged; goes live with the next push. Fit all on a small project now sits near the top left.
- 2026-12-22 Claude: reproduced and measured in the demo. The fix is worked out from the code, not built.
- 2026-12-22 Zel: canvas and mocks do not move together on zoom. The canvas should have a size and start at Home, as asked before; zoomed out, a flick goes into empty canvas.
