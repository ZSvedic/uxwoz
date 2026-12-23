---
type: decision
status: needs-human
priority: high
created: 2026-12-23
---
# XWZ076 Croatian letters look broken in mocks

Our handwriting font, Comic Neue, has no **č, š, ž, đ** (it has ć). Those letters come from another font, heavier, in the middle of a word. Czech, Polish and Turkish have the same problem. It matters if your friends type in Croatian. It is the look, and it needs a new font file, so it is yours.

![A Croatian mock, zoomed](pics/XWZ076-a.png)

My pick: **B**, since it keeps English mocks as they are today.

## Options

### A: Another handwriting font for all mocks
One font for every language, for example [Playpen Sans](https://fonts.google.com/specimen/Playpen+Sans/about) or [Patrick Hand](https://fontsource.org/fonts/patrick-hand/about). Every mock changes its look a little.

### B: Another font only when a mock needs those letters
A mock with letters that Comic Neue lacks is drawn whole in the second font. English mocks stay as they are.

### C: Leave it
Fine if your friends write in English.

## Thread
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
