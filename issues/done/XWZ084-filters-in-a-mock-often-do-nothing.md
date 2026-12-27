---
type: decision
status: done
priority: mid
created: 2026-12-23
picked: B
closed: 2026-12-27
---
# XWZ084 Filters in a mock often do nothing

You pick *Last week* on a dashboard, and nothing changes. The model draws the filter but gives it no script. One line in the prompt cures most of it, but Haiku, the fast model, gets slower.

Tried on 8 small apps, three draws each, old words beside new:

| | Filters that did nothing, before | after | Time for a mock, before | after |
|---|---|---|---|---|
| Terra (what new projects use) | 23 of 42 | **0 of 39** | 7.4 s | 7.6 s |
| Haiku 5.5 | 45 of 48 | **8 of 51** | 3.7 s | **5.0 s** |

Mocks also link to slightly fewer other mocks: 1.6 each instead of 1.9 on Terra. A *Week* tab now switches inside the mock instead of opening a new one.

My pick: **A**. A mock should feel real when clicked, and Haiku stays the faster of the two.

## Options

### A: Take the new line
All models. The recorded examples stay as they are.

### B: Leave it
Filters stay mostly for show.

## The new line

Replaces *One <script> at the end works, once the screen is complete.* in `prompt.ts` and `spec/prompt-screen.md`; then `bun run test:record`.

> One <script> at the end works, once the screen is complete. A control that filters, sorts or switches what shows (a date range, tabs, a toggle) must do so in that script, for every choice it offers. Links to other screens stay as many as without it.

## Thread
- 2026-12-27 Claude: resolved. Zel picked B, leave it: no change.
- 2026-12-23 Zeljko: picked B (Leave it).
- 2026-12-23 Claude: filed, from XWZ082. Not taken without asking: I had set a limit of 15 % slower, and Haiku went over it.
