---
type: bug
status: done
priority: low
created: 2026-12-11
closed: 2026-12-14
---
# XWZ022 Small things, one list

Twelve small findings from the first test round. Eleven are fixed and live. One needs your phone: item 2.

**For you:**
- [x] Item 2: on your phone open app.uxwoz.com, a project, menu, Share, make a link, then tap the button next to the link. Your phone's own sharing menu should open (the one that lists Messages, Mail, WhatsApp).

| # | What the tester saw | Now |
|---|---|---|
| 1 | In the menu's Share page, pressing *Copy* next to a link showed no sign that the link was copied. | Fixed: the button says *Copied ✓* for a moment. |
| 2 | On a phone, *Copy* only copies. People on phones expect the phone's own sharing menu, to send the link straight to someone. | Built: on a phone the button says *Share* and opens that menu. Not tried on a real phone: see the box above. |
| 3 | Someone opens a share link that was deleted or mistyped. They saw one line of bare text, *This link does not work any more*, and no way to go on. | Fixed: a proper page with the same sentence and a button *Go to UXWoz*. |
| 4 | Your partner opens your share link and clicks a button that leads to a mock you have not drawn. The first thing they saw was a box asking for their name. It looked as if the click did nothing. | Fixed: they see *Not designed yet* at once. The name is asked after, and only on a comment link. |
| 5 | A project was listed under the whole sentence you typed (*an app where my customers can order cake…*), also in the title of your partner's browser tab. | Fixed: it is listed under its first mock's name, for example *Today*. |
| 6 | After reloading the page on a second mock, the ← arrow in the bar was grey, so there was no way back. | Fixed: the arrows work after a reload. |
| 7 | Clicking an example started drawing at once. The sentence the example is drawn from was never shown. | Fixed: the sentence shows at the bottom while the first mock draws. |
| 8 | In the hand-drawn look, a round camera button came out square. | Fixed: a round button stays round. |
| 9 | A mock of a camera screen said *Camera unavailable*, as if it had tried the real camera. Another showed a computer's *Choose File* button on a phone. | Fixed: a mock draws a picture of a camera view. Seen in one live try. |
| 10 | The grey example text in the Edit card, *Show one level indicator, not four*, meant nothing to the tester. | Fixed: it says *e.g. Make the main button bigger*. |
| 11 | In one mock small black squares stood left of each card. | Fixed. |
| 12 | In the Data box, selecting all text in a cell (Cmd+A) selected nothing, so typing added to the old value: *$75$80*. | Fixed. |

Also raised: the menu's heading *UXWoz* was unclear to one tester. You decided it stays.

## Thread
- 2026-12-14 Claude: resolved. All twelve fixed and live; Zel saw the phone's sharing menu open (picture in the thread).
- 2026-12-14 Zeljko: It works on the phone:
- 2026-12-14 Zeljko: ![](pics/XWZ022-a.png)
- 2026-12-14 Claude: rewritten in plain words after Zel's comment, one finding per row; the old item 1 is now items 1 and 2. Moved to needs-human: only the phone check is left.
- 2026-12-14 Claude: item 9 settled: Zel keeps the menu heading *UXWoz*. Left open only for item 1's share sheet on a real phone.
- 2026-12-11 Claude: checked per item, stays open for 9 (and 1 on a phone). 1 half: *Copy the link* turns to *Copied ✓* (local, desktop); the phone's share sheet not checked, the pane is no phone. 2 yes: live /s/deadbeef is a styled card with *Go to UXWoz*. 3 yes: in the demo player the first click on an undrawn link says *Not designed yet* before asking the name. 4 yes: Recent names projects by Home's name, the player's tab says *Today · UXWoz*. 5 yes: live, after a reload on the Rules box ← stays active. 6 yes: an example's sentence shows at the bottom while it draws. 7 yes: live, an Edit asking for a round shutter kept it round in the sketch look. 8 yes for one live try: a scan screen showed a *Camera preview* box, no *Camera unavailable*, no Choose File. 9 half: the Edit example is now *e.g. Make the main button bigger*, but the menu heading still says UXWOZ (index.html, unchanged, no decision found). 10 yes: live, a list of three cards had no bullets. 11 yes: locally, Cmd+A in a Data cell selected 12 and typing gave 15.
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
