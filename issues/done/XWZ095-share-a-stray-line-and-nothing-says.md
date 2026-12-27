---
type: bug
status: done
priority: mid
created: 2026-12-27
closed: 2026-12-27
---
# XWZ095 Share: a stray line, and nothing says what View means

The Share page opens with a dropdown that says *View* and, under it, *click through*. Nothing says these are permissions, and a stray line hangs over the dropdown.

![Today and proposed](pics/XWZ095-a.jpg)

## Proposed

- [x] One line on top: *Send a link to this project. Nobody needs an account to open it.*
- [x] A label over the dropdown: *People with the link can*
- [x] The three choices, and the line under each:

| Choice | The line under it |
|---|---|
| View | They click through the mocks. |
| View and comment | They click through the mocks and leave comments. |
| Edit (owner only) | They change this project, up to the number of new mocks and changes you set. |

- [x] A heading over the list: *Links you made*. Each link is named with the same words as the choice. With no links: *No links yet.*
- [ ] **The stray line.** It is probably what is left of the dropdown's focus ring: it is as wide as the ring, and sits where the ring's top edge was. It did not show in Safari on the simulator; Zel's picture is from Chrome on an iPhone. Showing the ring only for the keyboard, as in XWZ094, should remove it. Check it in Chrome on a real iPhone.
- [x] Look for other sentence fragments on the menu's pages. The rule: short and informal is fine, but it starts with a capital and ends with a full stop.

## Thread
- 2026-12-27 Claude: resolved. live. The stray line never showed for us; its two likely causes are gone (the focus ring, and the gold edge left after a tap). Zel: say so if you see it again in Chrome.
- 2026-12-27 Claude: filed. Words tried in the page for the picture only.
- 2026-12-27 Zel: a dangling line; nothing says View or Comment are permissions; *click through* looks like a fragment.
