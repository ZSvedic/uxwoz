---
type: bug
status: todo
priority: low
created: 2026-12-11
---
# XWZ022 Small things, one list

Ten small findings that do not need an issue each.

Seen by: all four.

1. *Copy* on a share link shows no sign that it worked; a phone would want the system's share sheet. (Phone)
2. `/s/deadbeef` is a bare unstyled *This link does not work any more.* with no way to the site. (HN)
3. The player asks *Your name, so the owner knows who said it* before it explains *Not designed yet*; the first click seemed to do nothing. (HN)
4. A project is named by the raw sentence (*an app where my customers can order cake…*), also in the partner's tab title. (Phone)
5. After a reload on a second mock the ← arrow was grey. (Phone)
6. Clicking an example starts drawing at once: the prompt is never shown. (Designer)
7. In the sketch theme a round camera shutter became a square. (Designer)
8. A scan mock said *Camera unavailable*, as if it tried the real camera; another used a desktop *Choose File* on a phone. (Designer)
9. The Edit card's example *Show one level indicator, not four* meant nothing to the phone tester; the menu heading *UXWOZ* was unclear to the designer.
10. Stray bullet squares left of the cards in one mock. (Phone)
11. Maybe: Cmd+A in a Data cell did not select its text, so typing gave *$75$80*. Could be the test browser. (Founder)

![Items 7, 8 and 10 on the live site: a round shutter in the sketch look, a camera preview box, cards with no bullets](pics/XWZ022-fixed.png)
*Items 7, 8 and 10 on the live site: a round shutter in the sketch look, a camera preview box, cards with no bullets*

## Thread
- 2026-12-14 Claude: item 9 settled: Zel keeps the menu heading *UXWoz*. Left open only for item 1's share sheet on a real phone.
- 2026-12-11 Claude: checked per item, stays open for 9 (and 1 on a phone). 1 half: *Copy the link* turns to *Copied ✓* (local, desktop); the phone's share sheet not checked, the pane is no phone. 2 yes: live /s/deadbeef is a styled card with *Go to UXWoz*. 3 yes: in the demo player the first click on an undrawn link says *Not designed yet* before asking the name. 4 yes: Recent names projects by Home's name, the player's tab says *Today · UXWoz*. 5 yes: live, after a reload on the Rules box ← stays active. 6 yes: an example's sentence shows at the bottom while it draws. 7 yes: live, an Edit asking for a round shutter kept it round in the sketch look. 8 yes for one live try: a scan screen showed a *Camera preview* box, no *Camera unavailable*, no Choose File. 9 half: the Edit example is now *e.g. Make the main button bigger*, but the menu heading still says UXWOZ (index.html, unchanged, no decision found). 10 yes: live, a list of three cards had no bullets. 11 yes: locally, Cmd+A in a Data cell selected 12 and typing gave 15.
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
