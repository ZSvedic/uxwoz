---
type: decision
status: done
priority: high
created: 2026-12-11
picked: B
closed: 2026-12-21
---
# XWZ003 The first screen: tour first, or the pitch and the box first

`/` opens the tour, *This is Bill.* Three of four testers said the pitch comes too late: the line *Turn one sentence into a clickable mock* is what explains it, and the tour's first page says *Claude Code*, *2 million tokens*, *670 tests, Supabase, Railway, CI/CD*. The non-technical tester almost closed it.

Seen by: Phone friend, HN engineer, Designer.

- HN engineer: *on a 30-second budget the headline should be the first thing I see, not the third tour page.*
- Designer and Founder understood it from the tour and liked Bill.
- Related: there are two start dialogs with different headings (*Turn one sentence into a clickable mock*, later *What should we mock up?*), and closing the first one lands on `/tour/box-rules` with the bar saying Rules.

![The first thing a phone visitor sees](pics/XWZ003-a.png)
*The first thing a phone visitor sees*

## Options

### A: Pitch and box first
`/` opens the start dialog (headline, the box, the examples). The tour is one link in it. My recommendation for Hacker News.

### B: Tour first, plainer
Keep Bill first, rewrite page one so the pitch is in its first line and the stack names go.

### C: Keep as is
No change. Friends get the story; some HN readers leave before page three.

## Thread
- 2026-12-21 Claude: resolved. Built B: the tour's first page opens with the pitch; stack names gone; page two says the AI, not Claude.
- 2026-12-21 Zeljko: picked B (Tour first, plainer).
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
