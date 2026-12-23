---
type: decision
status: done
priority: high
created: 2026-12-23
picked: F
closed: 2026-12-23
---
# XWZ076 Croatian letters look broken in mocks

Our handwriting font, Comic Neue, has no **č, š, ž, đ** (it has ć). Those letters come from another font, heavier, in the middle of a word. Czech, Polish and Turkish have the same problem. It matters if your friends type in Croatian. It is the look, and it needs a new font file, so it is yours.

![A Croatian mock, zoomed](pics/XWZ076-a.png)

Pick a font: **D** to **H**. Each picture shows the tour's Bill mock, the Recipe box example, and one line of Croatian, Polish, Turkish and Czech, all at real size.

My pick: **F**. It is your Playpen Sans, almost as narrow as today's font.

## Options

### D: Comic Neue, as today
The letters č š ž đ stay heavier than the rest.

![Comic Neue](pics/XWZ076-d.png)

### E: Playpen Sans, untouched
Every letter is there. Text is 15% wider than today, and headings are heavy.

![Playpen Sans](pics/XWZ076-e.png)

### F: Playpen Sans, a bit smaller and less bold
Letters at 90% size, so the small letters are as tall as today's. Bold is one step lighter (600, not 700). Text is 3.5% wider than today, and lines break almost as they do now. Letter spacing is not touched.

![Playpen Sans, tuned](pics/XWZ076-f.png)

### G: Balsamiq Sans
[Made for wireframes](https://fonts.google.com/specimen/Balsamiq+Sans/about). Tidy and easy to read, as wide as today, a little darker. It looks less like handwriting. Shown at 95% size.

![Balsamiq Sans](pics/XWZ076-g.png)

### H: Comic Relief
[The closest to today's look](https://fonts.google.com/specimen/Comic+Relief/about), with every letter. Text is 3% wider than today, and words in bold stand a little far apart. Shown at 93% size.

![Comic Relief](pics/XWZ076-h.png)

## Thread
- 2026-12-23 Claude: resolved. Mocks are drawn in the tuned Playpen Sans (F). The files come from src/scripts/make-font.sh.
- 2026-12-23 Zeljko: picked F (Playpen Sans, a bit smaller and less bold).
- 2026-12-23 Claude: for the build of F: make the letters smaller inside the font file, not with CSS, so every browser shows the same. The file is then about 46 KB (today 26 KB), and 23 KB more only for a mock with letters like č. The cut drops Playpen's spare letter shapes, so an *a* always looks the same.
- 2026-12-23 Claude: checked on all 127 recorded and tour mocks: with F, G or H nothing is cut off and no tour mock scrolls. Two phone mocks get one line longer with F and H, none with G.
- 2026-12-23 Claude: Zel likes Playpen Sans best, but it is a bit too wide (said in chat). Removed A, B, C and Patrick Hand (the old F). Added a tuned Playpen Sans and two other fonts, chosen by three reviewers from 11 I tried.
- 2026-12-23 Claude: added D, E and F, the three fonts on the same two mocks.
- 2026-12-23 Claude: Zel leans to A (said in chat) and asked to see the three fonts on two typical mocks each.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
