---
type: bug
status: doing
priority: mid
created: 2026-12-27
---
# XWZ094 Try an example: the list looks odd and does not say it scrolls

New project, *Try an example*, on a phone. The list sits in a box inside a box, its round corners bump into a black and gold ring round the heading, and nothing shows that four more examples are below.

![Today and proposed](pics/XWZ094-a.jpg)

## Why

- **The ring** is the keyboard's focus ring. The page puts the focus on the heading as New project opens, and an iPhone then draws the ring although nobody uses a keyboard.
- **The list has its own frame and corners**, right under the heading's.
- **Each example shows its whole sentence**, five or six lines, so only two fit.
- **Phones hide the scrollbar.** The list is cut in the middle of a row as a sign of more, but the frame closes neatly round the cut.

## Proposed

- [ ] No frame round the list. Each example is a card of its own.
- [ ] Two lines of the sentence, then *…*. Four and a half examples fit instead of two and a half. The whole sentence still shows once an example is opened, as today.
- [ ] The last lines fade out while there is more below, and the first ones while there is more above, as mocks and Rules do.
- [ ] The focus ring shows only for somebody using the keyboard.
- [ ] The sentence on the examples in [spec/behavior.md](spec/behavior.md), *New project*, follows.

Done means it is looked at on an iPhone simulator, Small phone and a laptop window too.

## Thread
- 2026-12-27 Claude: filed, with a picture made by changing the page for the shot only.
- 2026-12-27 Zel: the box has strange rounded borders and no sign that it scrolls.
