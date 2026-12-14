---
type: decision
status: needs-human
priority: mid
created: 2026-12-14
---
# XWZ031 Phone mocks no longer get a bottom tab bar

After XWZ028 no recorded example has a bar pinned to the bottom, on any screen size. That was the aim for Laptop and Monitor. Phones lost it too, and a phone app usually has one. You choose what happens for phones.

| Screen size | Designs with a pinned bottom bar, before | After |
|---|---|---|
| Small phone | 28 of 54 | 0 of 56 |
| Large phone | 42 of 54 | 0 of 58 |
| Laptop | 29 of 56 | 0 of 56 |
| Monitor | 35 of 54 | 0 of 56 |

What the mocks do now: links to the other screens sit in the page itself, as buttons or a row of links that scrolls with the page. All 226 designs pass the check for broken mocks.

## Options

- **A. Leave it.** Nothing to build. Phone mocks work, but look less like a phone app.
- **B. State the goal once, for every size.** One sentence in the prompt that says what navigation is for, with no word about where it goes and no wording per size. For example: *The main screens are one tap away from each other, the way apps on this kind of device do it.* Then record again (about $1) and count again. Recommended: it follows your rule of saying the goal and letting the model decide.
- **C. Put the old sentence back for phones only.** Not recommended: it is wording per screen size, which you ruled out.

**For you:**
- [ ] Pick A, B or C.

![Plant care on Large phone, live](pics/XWZ031-a.jpg)
*Live site, plant care on Large phone: links to other screens (Add a plant, Weekly schedule, View plant) sit in the page; no bottom tab bar.*

## Thread
- 2026-12-14 Claude (verifier): picture added of how a phone mock navigates now (live, plant care, Large phone).
- 2026-12-14 Claude: filed after XWZ028's re-recording. The counts are the builder's (`scratchpad/bars.py`); I confirmed that no recording has anything pinned now.
