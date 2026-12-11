---
type: bug
status: todo
priority: high
created: 2026-12-11
---
# XWZ007 A button opens the wrong thing: the choice is not carried to the next mock

Three cases in two projects. *View patient record* on Jordan Lee opened Maya Chen. *Choose bath* opened *Book a full groom*. The groomer picked was Marko, the Review mock said Ana. For a test with real users this breaks the illusion at once.

Seen by: Designer, Founder.

- Info shows one link (`@patient-record`) for every row, so the next mock cannot know which row.
- The fixer then wrote *each service must open the matching booking* and reported it fixed; Bath still opened Full groom. Its notes read as facts.
- Size, time and price were carried correctly in the same flow.

![Clicked Jordan, got Maya](pics/XWZ007-a.png)
*Clicked Jordan, got Maya*

![Choose bath, after the fixer](pics/XWZ007-b.png)
*Choose bath, after the fixer*

## Thread
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
