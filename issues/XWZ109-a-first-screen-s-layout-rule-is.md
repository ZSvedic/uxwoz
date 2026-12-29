---
type: bug
status: todo
priority: mid
created: 2026-12-29
---
# XWZ109 A first screen's layout rule is repeated on every screen

In one new project the whole dashboard came back on top of every screen: on *Add client* the form starts under three totals and a table of invoices. Seen in 1 of 14 projects drawn for the examples on 29 December. Visitors' own projects use the same prompt, so it can happen to them too. The example itself was drawn again and is fine.

![Add client, with the dashboard's totals and invoices above the form](pics/XWZ109-a.png)

**Why, most likely.** The first screen writes four rules, each *a rule for every screen*. The first, `layout`, says what the main thing is and where it sits. That is true of the first screen only. Here it said: *Invoice totals and a recent invoice table sit at the top of the main area*, and the model did so on every screen. In projects where the rule names the home, or something every screen has, nothing went wrong.

**A likely fix.** The rule says that it is about the first screen (*On the first screen, ...*), or it describes a layout that fits every screen. One sentence in the prompt. Try it on about 20 projects, two screens deep, with today's words beside it: about $0.50. The prompt's words are Zel's to approve.

## Thread
<!-- Newest first, one line each: - 2026-12-29 Claude: what happened. -->
- 2026-12-29 Claude: filed, found while the examples for small phone and monitor were recorded.
