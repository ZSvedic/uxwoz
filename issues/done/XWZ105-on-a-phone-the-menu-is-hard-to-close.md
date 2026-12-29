---
type: bug
status: done
priority: high
created: 2026-12-29
closed: 2026-12-29
---
# XWZ105 On a phone the menu is hard to close

On an Android phone all three ways to close the menu can fail. With no steps yet, Back even leaves UXWoz.

![Android: the menu scrolled down. ✕ is gone, and a tap on the mock at the right does nothing](pics/XWZ105-a.png)

Tried on an emulator: Android 16, Chrome 133, a small phone (360 × 640; the browser's bars leave 536).

| Way to close | What happens |
|---|---|
| ✕ | Scrolls away. In a project the menu is taller than the window even with one project in Recent |
| Back, after some steps | The mock behind goes back one step, the menu stays open |
| Back, with no steps yet | UXWoz closes and the phone's home screen shows |
| A swipe back from the right edge | The menu closes, and the mock behind goes back a step too |
| A tap beside the menu, on the sky or the bar | Closes it |
| **A tap beside the menu, on a mock** | **Nothing: 13 of 13 taps, scrolled or not.** On a phone the mock fills most of that strip |
| A tap beside it, on a button under a mock | Closes the menu, and presses the button too (Info opened) |
| Back in New project | The mock behind goes back, New project stays open |

**Why the tap fails.** The dim beside the menu is only a shadow, not a layer. A tap there lands on whatever is under it, and a mock is a page of its own that does not tell the menu.

## Done means

- [ ] ✕ stays in view while the menu scrolls, on its pages too (Share, Feedback, Export).
- [ ] The dim is a real layer: a tap anywhere on it closes the menu and presses nothing under it.
- [ ] Back closes what is open (the menu, New project, the account card, the name's dropdown) and changes nothing behind it. The next Back works as before. Look first at `CloseWatcher`, which Chrome on Android ties to Back and this Chrome has, before adding steps to the history: [XWZ064](done/XWZ064-back-does-nothing-the-first-time-after-a.md) and XWZ083 were bugs there.
- [ ] The table above again on the emulator after the fix, and `bun run touch:check`.

The code: `menu.ts`, `bar.ts` (`hideMenus`), `nav.ts` (`popstate`), `.side-menu` and `.side-head` in `design/bar.css`.

The emulator: `/opt/homebrew/share/android-commandlinetools/emulator/emulator -avd uxwoz`, then `adb reverse tcp:3131 tcp:3131` (in `platform-tools` there) and the demo at `127.0.0.1:3131`.

## Thread
- 2026-12-29 Claude: resolved. Live since 12:42. ✕ stays in view, a tap anywhere beside the menu closes it, and Android's Back closes what is open and nothing else. Tried on the Android emulator, before and after the release.
- 2026-12-29 Claude: tried on Android. The friend was right about the tap; my first test missed it because it tapped where no mock was. The account card and the dropdown were not tried.
- 2026-12-29 Claude: filed.
