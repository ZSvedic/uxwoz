---
type: feature
status: needs-human
priority: mid
created: 2026-12-14
---
# XWZ025 Comment pins point at their part: a corner pin

A pin is a circle with one sharp corner, and the sharp corner touches the part it belongs to. Today's round pin sits outside the part's top left corner, so the pin for *Settings* lands on *Add a habit* next to it (left over from XWZ015). Zel chose this shape (A) over a flag (B). The plan below waits for a go.

![Today's pin, A: corner pin, B: flag](pics/XWZ025-a.png)
*Pin 2 belongs to Settings in all three. The mock is `temp/pin-mock.html`.*

## The rule

1. The pin tries the part's four corners in this order: top left, top right, bottom left, bottom right.
2. At each it would sit outside the part, its sharp corner on the part's corner.
3. It takes the first corner where it covers no other part and no pin placed before it, and stays inside the mock.
4. If all four are taken, it uses the top left, as today.

## Plan

One builder (Sharing, plus a few lines in the frame's script), then one critic. About 80 lines.

1. **The frame picks the corner** (`core/frame.ts`, the `locate` answer). Only the frame knows where the other parts are: the page gets the rects of commented parts alone. For each spot the frame tests the four places against the parts on screen and adds `side: 'tl' | 'tr' | 'bl' | 'br'` to the spot. An old page ignores the field.
2. **The page places it** (`web/pins.ts`): `pinAt(spot, W, H)` reads `side` (none means top left); `pinSpots` keeps its step aside for two pins on one corner, tried after the four corners. No DOM, tested.
3. **The look** (`design/base.css`): four classes, each makes one corner of `.pin` sharp. About 4 lines; the size and colours stay.
4. **Both places get it**: the player and the owner's canvas share `pinLayer`.
5. **Tests** (`pins.test.ts`, `frame.test.ts`): the Settings case from the picture; a part in each corner of the mock; all four corners taken; a spot with no `side`.
6. **Spec**: the pin's sentence in `spec/behavior.md` (Sharing) and `located` in `spec/code-contract.md` (Frame messages).
7. **Check**: the demo's comment link with a comment on *Settings* and on *Add a habit*, at 100% and scaled; `bun run check`. The frame's messages change, so `bun run touch:check` too.

Not changing: saved comments and their anchors, the pin's number and size, where a card opens.

## Open

- A pin at the bottom of a part points up. In the comment list beside the mock the number is a plain circle (`.dot`); it stays round.

## Thread
- 2026-12-14 Claude: filed with the plan after Zel chose A from the mock. Not built: waits for a go.
