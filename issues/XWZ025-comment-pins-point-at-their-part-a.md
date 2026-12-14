---
type: feature
status: todo
priority: mid
created: 2026-12-14
---
# XWZ025 Comment pins point at their part: a corner pin

A comment's pin becomes a circle with one sharp corner, and the sharp corner touches the part the comment is about. Today the pin is round and sits outside the part's top left corner, so the pin for *Settings* lands on *Add a habit* next to it.

![Now, and the corner pin](pics/XWZ025-a.png)
*Pin 2 belongs to Settings in both. Mock: `temp/pin-mock.html`.*

## The rule

1. The pin sits outside the part, with its sharp corner on one of the part's four corners.
2. It tries them in this order: top left, top right, bottom left, bottom right.
3. It takes the first where it covers no other part and no pin placed before it, and stays inside the mock.
4. If all four are taken, it uses the top left.
5. The number in the comment list beside the mock stays a plain circle.

## Build

One builder, then one critic. About 80 lines.

1. **The mock's frame picks the corner** (`core/frame.ts`, its `locate` answer): only the frame knows where the other parts are. It adds `side: 'tl' | 'tr' | 'bl' | 'br'` to each spot it reports.
2. **The page places the pin** (`web/pins.ts`): `pinAt` reads `side`; none means top left. `pinSpots` keeps its step aside for the case in rule 4.
3. **The look** (`design/base.css`): four classes, each makes one corner of `.pin` sharp. Size and colours stay.
4. The player and the owner's canvas both get it: they share `pinLayer`.
5. **Tests** (`pins.test.ts`, `frame.test.ts`): the Settings case from the picture; a part in each corner of the mock; all four corners taken; a spot with no `side`.
6. **Spec**: the pin's sentence in `spec/behavior.md` (Sharing), `located` in `spec/code-contract.md` (Frame messages).
7. **Check**: the demo's comment link with comments on *Settings* and *Add a habit*; `bun run check`; `bun run touch:check`.

Not changing: saved comments, the pin's number and size, where a comment's card opens.

## Thread
- 2026-12-14 Claude: the flag variant is removed from the issue and the picture; the open point is now rule 5.
- 2026-12-14 Claude: filed with the plan after Zel chose A from the mock. Not built: waits for a go.
