---
type: bug
status: done
priority: high
created: 2026-12-11
closed: 2026-12-11
---
# XWZ002 A failed draw shows the raw OpenRouter error and loses what was typed

When OpenRouter answers 429, the red pill shows `openrouter.ai HTTP 429: {"error":{"message":"OpenRouter could not verify available credits…` with JSON. The Edit text is gone when the card is reopened, and New project's *Design for* fell back to Laptop.

Seen by: Designer, Founder.

- Expected: one plain sentence (*Busy, try again*), the typed text kept, the choices kept.
- Designer saw the Sol and Haiku counts each drop by one at the failure; Founder saw no mock used. Check that a failed draw is not charged.
- Happened twice in about 60 draws, both at the same minute.

![New project, Designer](pics/XWZ002-a.png)
*New project, Designer*

![Edit, Founder](pics/XWZ002-b.png)
*Edit, Founder*

![Fixed: a failed Edit says one plain sentence and keeps its words (local demo)](pics/XWZ002-fixed.png)
*Fixed: a failed Edit says one plain sentence and keeps its words (local demo)*

## Thread
- 2026-12-11 Claude: resolved. A failed draw says one plain sentence, keeps the typed words and Design for; an HTTP refusal costs nothing
- 2026-12-11 Claude: verified locally (demo, no model keys, so every draw fails): a failed Edit showed one plain red sentence, and reopening Edit still held the typed words; a failed New project kept Small phone (picked by hand) and the typed idea. A real 429 cannot be made on purpose; the plain phrase and the zero charge for an HTTP refusal are covered by the test in public.test.ts (OpenRouter's 429 JSON in, *the model is busy, try again in a minute* out, nothing spent).
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
