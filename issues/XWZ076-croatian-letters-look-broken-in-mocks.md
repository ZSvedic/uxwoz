---
type: decision
status: needs-human
priority: high
created: 2026-12-23
---
# XWZ076 Croatian letters look broken in mocks

Our handwriting font, Comic Neue, has no **č, š, ž, đ** (it has ć). Those letters come from another font, heavier, in the middle of a word. Czech, Polish and Turkish have the same problem. It matters if your friends type in Croatian. It is the look, and it needs a new font file, so it is yours.

![A Croatian mock, zoomed](pics/XWZ076-a.png)

You lean to A, so the fonts are below: pick **D**, **E** or **F**. Each shows the tour's last mock, the Recipes example, and one line of Croatian, Polish, Turkish and Czech, all at real size.

My pick: **E**. It has every letter, a true bold, and stays close to today's look.

## Options

### A: Another handwriting font for all mocks
One font for every language, for example [Playpen Sans](https://fonts.google.com/specimen/Playpen+Sans/about) or [Patrick Hand](https://fontsource.org/fonts/patrick-hand/about). Every mock changes its look a little.

### B: Another font only when a mock needs those letters
A mock with letters that Comic Neue lacks is drawn whole in the second font. English mocks stay as they are.

### C: Leave it
Fine if your friends write in English.

### D: Comic Neue, as today
The letters č š ž đ stay heavier than the rest.

![Comic Neue](pics/XWZ076-d.png)

### E: Playpen Sans for all mocks
Every letter is there, and bold is a real bold. It is a little wider, so some lines break earlier. The file is large (460 KB, today 26 KB); I would cut it down first.

![Playpen Sans](pics/XWZ076-e.png)

### F: Patrick Hand for all mocks
Every letter is there, and the file is small (25 KB). It is narrower and looks smaller. It has no bold of its own: the browser thickens it, so bold is weak in small text.

![Patrick Hand](pics/XWZ076-f.png)

## Thread
- 2026-12-23 Claude: added D, E and F, the three fonts on the same two mocks.
- 2026-12-23 Claude: Zel leans to A (said in chat) and asked to see the three fonts on two typical mocks each.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
