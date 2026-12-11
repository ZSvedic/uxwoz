---
type: bug
status: done
priority: mid
created: 2026-12-11
closed: 2026-12-11
---
# XWZ011 In a narrower window the box buttons vanish and 100% is not 100%

At 750 to 800 px wide the bar has no Rules, Components, Data or Fixer buttons; the founder found the boxes only after widening the window. At that size *100%* showed the mock at 0.67, and at another at 1.08.

Seen by: Designer, Founder.

- Also: the selects in New project are cut off (*Claude Haiku 5.5 · fast…*, *Large pho…*), which hides *mocks left*.
- Half a laptop screen is a common window size.

![Fixed: at 750 px the bar keeps the four box icons and New project's choosers wrap](pics/XWZ011-fixed.png)
*Fixed: at 750 px the bar keeps the four box icons and New project's choosers wrap*

## Thread
- 2026-12-11 Claude: resolved. Box buttons fall back to icons; New project's choosers wrap; 100% explained in its tooltip
- 2026-12-11 Claude: verified on the live site at 750 px: the bar shows Rules, Components, Data and Fixer as icons; New project puts Model on its own line with *GPT-6.1 Terra · 125 mocks per $1* whole. The zoom's tooltip says *100% is the current mock fitted to the window*.
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
