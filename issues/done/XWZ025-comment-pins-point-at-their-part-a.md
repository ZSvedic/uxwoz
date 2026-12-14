---
type: feature
status: done
priority: mid
created: 2026-12-14
closed: 2026-12-14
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

![Settings' pin and Add a habit's pin, comment link](pics/XWZ025-b.png)
*Comment link on the local demo: Settings' pin 2 sits at its top right with the sharp corner down-left; Add a habit's pin 3 at its top left. Pin 2 no longer sits on Add a habit.*

![The same pins on the owner's canvas](pics/XWZ025-c.png)
*The owner's canvas, same project.*

## Thread
- 2026-12-14 Claude: resolved. Local demo: Settings' pin sits at its top right with a sharp corner, Add a habit's at its top left, in the comment link and on the owner's canvas.
- 2026-12-14 Claude (verifier): checked on the local demo: comment link with comments on Settings and Add a habit, pins `tr` and `tl` with one 2 px corner; same pins on the owner's canvas. Done.
- 2026-12-14 Claude: the flag variant is removed from the issue and the picture; the open point is now rule 5.
- 2026-12-14 Claude: filed with the plan after Zel chose A from the mock. Not built: waits for a go.
