---
type: bug
status: todo
priority: mid
created: 2026-12-11
---
# XWZ008 Undo takes the edit back but leaves its rule in the Rules box

After the dark mode edit, History → Undo put the light mock back, but Rules still says *dark-mode: Use dark mode across the app* and Info still says *Added to the boxes: dark-mode*. Then *Another* drew a light Home, ignoring the rule.

Seen by: HN engineer.

Two things: Undo does not take back what filing added from that edit, and a new draw did not follow a rule in the box.

![Rules after Undo](pics/XWZ008-a.png)
*Rules after Undo*

![Another, still light](pics/XWZ008-b.png)
*Another, still light*

## Thread
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
