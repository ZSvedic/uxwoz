---
type: bug
status: todo
priority: high
created: 2026-12-29
---
# XWZ105 On a phone the menu is hard to close

A friend on an Android phone could not close the menu: ✕ scrolls out of view, and the phone's Back does not close it.

![The menu scrolled down on a small phone: ✕ is almost gone](pics/XWZ105-a.png)

| Way to close | What happens (small phone, 360 × 640, headless Chrome with touch) |
|---|---|
| ✕ | Scrolls away with the menu. One project in Recent is enough; ten make it worse |
| Back | The mock behind changes, and the menu stays open. Checked with the page's own history, not with Android's button |
| A tap beside the menu | Closes it, at five heights tried. The friend said it did not |

## Done means

- [ ] ✕ stays in view while the menu scrolls, on its pages too (Share, Feedback, Export).
- [ ] Back closes the menu and changes nothing behind it. The next Back works as before. Look first at `CloseWatcher`, which Chrome on Android ties to Back, before adding steps to the history: [XWZ064](done/XWZ064-back-does-nothing-the-first-time-after-a.md) and XWZ083 were bugs there.
- [ ] Look at the other things that open over the canvas (New project, the account card, the name's dropdown): Back should close those too.
- [ ] Tried on an Android emulator, before and after the fix: ✕, Back by button and by swipe, and a tap beside the menu.

The code: `menu.ts`, `nav.ts` (`popstate`), `.side-head` in `design/bar.css`.

## Thread
- 2026-12-29 Claude: filed. This Mac has no Android emulator, so Android itself is not tested yet.
