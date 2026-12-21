---
type: decision
status: done
priority: mid
created: 2026-12-21
picked: B
closed: 2026-12-21
---
# XWZ037 Tour: say what UXWoz is before Bill

Reviewers did not see what UXWoz is for until a later tour card. The fix so far, one bold sentence on top of *This is Bill.*, reads out of place. Pick how the tour should open; the rough sketches below show each one. Comment on the sketches' words too: they are a first draft.

Today:

![](pics/XWZ037-b.png)

All three on one page: [XWZ037-tour.html](pics/XWZ037-tour.html) (picture: [XWZ037-a.png](pics/XWZ037-a.png)). The tour today: [app.uxwoz.com/tour](https://app.uxwoz.com/tour).

**The cards that no longer exist** are already gone. Step 2 of XWZ036 rewrote *How Woz works* (it names only Rules now, and says each mock is drawn from Rules, Home and the mock you clicked from) and *Meet Woz.*; live since 2026-12-21 18:23. If something still reads wrong there, say where.

Every tour card must still fit a small phone with no scrolling (360 × 500) and end in one button ([spec/behavior.md, The tour](spec/behavior.md)).

## Options

### A: Say it, then Bill
![](pics/XWZ037-c.png)

A new first card, *What is UXWoz?*, says in words what it does: one sentence in, a mock, click to get the next screen, change in 3 sec, hand to a coding agent. Its button, *Who is Bill?*, opens Bill's story, which loses the bold line. Five cards. Cost: one new file in `tour/`, one line in the spec.

### B: Show it, then Bill (recommended)
![](pics/XWZ037-d.png)

A new first card shows it instead of telling it: a typed sentence, an arrow, the little mock it became. Two lines below say clicking draws the next screen and a change takes 3 sec. Its button, *Why build it this way? Meet Bill.*, opens Bill's story, which loses the bold line. Five cards. A picture is understood in a glance, and Bill then answers *why*, which is what his story is good at. Cost: as A.

### C: Keep four cards, give Bill's card a header
![](pics/XWZ037-e.png)

No new card. The pitch becomes the first card's heading, set apart by a line: *UXWoz. One sentence in, a clickable app mock out. Here is why it exists.* Then *This is Bill.* starts the story. Cheapest, but the story has less room on a small phone.

## Thread
- 2026-12-21 Claude: resolved. B built and live
- 2026-12-21 Claude: built B: a new first card, *UXWoz*, a typed sentence becoming a plant-app mock in 3 sec; its button opens *This is Bill.*, without the pitch line. Five cards, each fits 360 × 500. Live at [app.uxwoz.com/tour](https://app.uxwoz.com/tour).
- 2026-12-21 Zeljko: picked B (Show it, then Bill (recommended)).
- 2026-12-21 Claude: filed with three sketches at Zel's request; the stale card text was already fixed by XWZ036 step 2.
