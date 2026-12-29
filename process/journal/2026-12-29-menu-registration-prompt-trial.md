# A menu that closes, a registration people find, and a trial of prompts

On 29 December Zel brought the feedback of four friends. It became four issues, XWZ105 to XWZ108. Three builders worked side by side, a fourth agent tried prompts, and a critic read each of the two bigger changes.

- **The menu closes on phones** (XWZ105). ✕ stays in view, a tap anywhere beside the menu closes it, and Android's Back closes what is open and moves nothing behind it. That works by the browser's `CloseWatcher`, in the new `back.ts`; Safari and Firefox go on as before.
- **The tour's first mock says *Try it now*** (XWZ106), in a sentence with a link. Its little mock opens New project too.
- **Registration is easy to find** (XWZ107). A one-time hint after the first own mock, the account first in the menu, and a card that says what an account gives.
- **Other prompts for the first screen** (XWZ108) are tried, not chosen. Telling the model to decide the layout first gives maps, weeks, boards and charts. It takes 8 to 13 s where today takes 6. Nothing of it is in the app.

**We now have an Android emulator.** Tapping beside the menu had looked fine in headless Chrome; on Android a tap over a mock did nothing, 13 of 13 times. The device is called `uxwoz`, a 360 × 640 phone, under `/opt/homebrew/share/android-commandlinetools`. Real taps and Back go in with `adb`, and the page is read over Chrome's debugging port.

**What the critics found.** Someone who registered in a second tab was told their credit was used up. A tap beside the menu could throw away the account card under it. And on the last Android run: the menu opened again where it was scrolled to, which hid the new account line.

**Money.** $0.79 for about 130 trial calls, no recording.

**Released** once, at 12:41, and tried on the live site from the emulator. No stored data changed, so no backup.

**Not checked.** A real phone with its keyboard over the account card, iPhone and Firefox for the menu, screen readers.

**Next.** Zel gives points on the pictures of XWZ108; the parts that win become one prompt, tried again before it is chosen. The trial's scripts wait in the worktree `agent-ae7db14bde43ef89c`, its pictures in `temp/xwz108/`; keep both until then. Only after that are the examples recorded again.
