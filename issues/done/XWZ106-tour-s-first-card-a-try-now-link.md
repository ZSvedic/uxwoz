---
type: decision
status: done
priority: high
created: 2026-12-29
picked: A
closed: 2026-12-29
---
# XWZ106 Tour's first card: a try now link

The first card shows a little app that looks clickable and is not, and trying UXWoz comes five clicks later. Zel wants no second button: the card should end with a sentence that has a *try now* link.

![Today, A, B and C on a small phone](pics/XWZ106-a.png)

In A and B the link opens New project; I clicked both. In all three, a press on the little app should do the same as the link, since people press it.

## Options

### A: A sentence, then the button
*Have an idea for an app? **Try it now**.* The smallest change. The big button still pulls people into the story first.

### B: The sentence instead of the button
***Try it now**, no account needed. Or read why build this way first.* The card really ends with the sentence, and trying comes first. **My pick.** It breaks the tour's own rule, *Each mock ends with one button*, so that rule and the spec change too.

### C: The sentence opens the plant app itself
*Try it now: **open this plant app** or **describe your own**.* The little app turns out to be real, and it is recorded, so it costs nothing. It needs a new kind of link in the tour, so it is the most work.

## Thread
- 2026-12-29 Claude: resolved. Live since 12:42. The tour's first mock ends with *Have an idea for an app? Try it now.*, and its little mock opens New project too.
- 2026-12-29 Zeljko: picked A (A sentence, then the button).
- 2026-12-29 Claude: filed with three mocks, made from the real tour card.
- 2026-12-29 Zel: no button; end the card with a sentence that has a try now link.
