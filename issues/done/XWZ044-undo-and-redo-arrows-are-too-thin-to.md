---
type: bug
status: done
priority: mid
created: 2026-12-22
closed: 2026-12-22
---
# XWZ044 Undo and Redo arrows are too thin to see

On the History card, the arrows on *Undo* and *Redo* are tiny, hair-thin hooks. On a phone they are hard to see, even when the button works.

| Now | Suggested |
|---|---|
| ![Thin hooks](pics/XWZ044-a.jpg) | ![Thick arrows](pics/XWZ044-b.jpg) |

Both at phone width (375 px). The right one is a trial in the page only; nothing in the app has changed.

## Cause

The arrows are text characters (`↶`, `↷`), so the phone's own font draws them, thin and small, and each device draws them differently.

## Fix

- Draw them as small SVG icons: 20 px, line 2.75 px, round ends, in the button's colour. Redo is Undo mirrored.
- Three places in `cards.ts` (`historyCard`): Undo and Redo of a mock, and Undo of Rules. The design sheet (`design/sheet.html`) shows the same two buttons.
- The words *Undo* and *Redo* stay, and the button's size stays.
- `spec/behavior.md` writes them as **↶ Undo** and **↷ Redo**: name the words only.

## Done means

Seen at phone width: the arrows are clear on a live button and still readable on a grey one, on a mock's History and on Rules' History. Both draw the same on an iPhone and on Android.

## Thread
- 2026-12-22 Claude: resolved. live since 2026-12-22, 17:02, and checked on app.uxwoz.com.
- 2026-12-22 Claude: built, checked and merged; goes live with the next push.
- 2026-12-22 Claude: filed at Zel's request, with a trial picture. Not fixed.
