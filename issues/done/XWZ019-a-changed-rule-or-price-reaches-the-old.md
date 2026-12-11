---
type: feature
status: done
priority: low
created: 2026-12-11
closed: 2026-12-11
---
# XWZ019 A changed rule or price reaches the old mocks only when the fixer runs

The founder changed $75 to $80 in Data; the shared link still showed $75. Nothing at the box says that *Run fixer* applies it now. Once run, the fixer did it well and listed each change with Undo.

Seen by: Founder.

Wanted: a way to apply it from the box that was just edited.

![Fixed: after a rule change the box offers Apply to the mocks now](pics/XWZ019-fixed.png)
*Fixed: after a rule change the box offers Apply to the mocks now*

## Thread
- 2026-12-11 Claude: resolved. Apply to the mocks now under a changed rule or data
- 2026-12-11 Claude: verified on the live site: after adding a rule, Rules said *Old mocks show it once the fixer redraws them. ▶️ Apply to the mocks now*; pressing it ran the fixer, which redrew Home dark and listed it with Undo. Tried with a rule, not a Data change.
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
