---
type: feature
status: done
priority: mid
created: 2026-12-22
closed: 2026-12-23
---
# XWZ056 Umami: count what people do

After [XWZ055](XWZ055-umami-add-the-tracker-and-count.md). Each event is a fixed name with at most a word or two from a fixed list, never a person's own words.

## The events

**Do they get going?**

| Event | When | With |
|---|---|---|
| `tour-end` | the tour's last mock comes into view | |
| `new-project` | the New project dialog opens | from: tour, menu |
| `draw-home` | a Home is finished | kind: example, own · example: its ID · size · model |
| `draw-mock` | a click makes a new mock, finished | kind: example, own |
| `draw-failed` | a mock, a change or a Home fails | what · why: too slow, cut off, refused, other |

**Which features do they use?**

| Event | When | With |
|---|---|---|
| `another` | Another is finished | |
| `edit-mock` | an Edit is finished | by: typing, voice |
| `redraw-old` | Redraw old mocks is pressed | |
| `undo`, `redo` | on a mock or on Rules | on: mock, rules |
| `change-rule` | a rule is saved | how: add, change, delete |

**Does it leave the app?**

| Event | When | With |
|---|---|---|
| `make-link` | a share link is made | role: view, comment, edit |
| `export` | the zip is downloaded | all drawn: yes, no |
| `review-comment` | a reviewer sends a comment or a thumb | |
| `review-done` | a reviewer presses Done | |

**Do they stay, and do they run out?**

| Event | When | With |
|---|---|---|
| `limit-hit` | the free credit is used up | who: visitor, user |
| `ask-code` | a sign-in code is asked for | |
| `signed-in` | the code is right | new: yes, no |
| `ask-more` | more credit is asked for | |

## What we will read from it

1. **The main path**, as a funnel in Umami: visit → `draw-home` → `draw-mock` → `make-link` or `export`. Where do most people stop?
2. **Examples or own ideas?** `draw-home` by kind, and which examples nobody opens. Useful before we record them again ([XWZ042](XWZ042-re-record-the-examples-and-have-a.md)).
3. **Is it too slow?** `draw-failed` by reason, and visits that end there.
4. **What can go?** A feature nobody uses in two months is a candidate to remove.

## Good to know

- **Only on Umami's own service**, not on our own server: **the free plan's limit is 100,000 a month, and each extra word counts as one more event.** `draw-home` with four words counts as five. That is still room for thousands of visits a month.
- An event is sent when the thing worked, not when the button was pressed; `draw-failed` covers the rest.
- Some people block Umami, so its numbers are lower than the admin's page. Compare shares, not totals.
- Names stay as they are once live, or the history breaks.

## Done means

- One list of names and words in the code, so a typo does not compile. A test that no event takes free text.
- Each event done once on the live site and seen in Umami; the funnel set up there.
- The list in the spec. The privacy page still says the truth.

## Left for Zel

The owner is not counted, and an account needs a real email, so only you can do these. In a private window, as a visitor:

- [x] Register with a second email of yours (`ask-code`, `signed-in`).
- [x] Make a share link (`make-link`), and export the project (`export`).
- [ ] Ask for more credit (`ask-more`). The button shows only when the credit no longer pays for a mock, so not on a new account.

## Thread
- 2026-12-23 Claude: resolved. Zel closed it: 15 of the 19 events seen live. Not seen live: ask-more, draw-failed, limit-hit, redraw-old.
- 2026-12-23 Claude: Zel registered a test account; `ask-code`, `signed-in`, `make-link` and `export` are each seen once in Umami. 15 of the 19 are now seen live. Left: `ask-more`.
- 2026-12-22 Claude: live. 11 of the 19 events were done on the live site and seen in Umami. Five need an account (above). `draw-failed`, `limit-hit` and `redraw-old` were seen only on a local copy: they come when something fails, runs out or is old. Umami has two funnels, *Visit to share link* and *Visit to export*, because a step cannot be one or the other.
- 2026-12-22 Claude: filed. The list is a proposal: strike what you do not care about.
