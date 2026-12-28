---
type: feature
status: todo
priority: low
created: 2026-12-28
---
# XWZ103 Admin page: clearer names for the Live designs switch

On `/admin`, the switch *Live designs: Open / Starters only* does not say what it does. Rename its buttons:

| Now | New |
|---|---|
| Open | **Everybody** |
| Starters only | **Examples only** |

**What it does:** *Everybody* lets the public draw new mocks, which costs money. *Examples only* stops that: the public can then open only the seven recorded examples and the tour, for free. The owner can always draw.

## For the builder

- Only the words change. The stored values stay `open` and `starters`.
- The buttons are in `admin.html`; what the page says after a press is in `admin.ts` (*Live designs are open.* could be *Everybody can draw now.*).
- The same page also says *The starters were recorded with today's prompt.* (`admin-page.ts`): *examples* there too.
- Correct the sentence in `spec/behavior.md` that names the switch.

## Thread
- 2026-12-28 Claude: filed. Zel said both names on a voice call, going through the admin page.
- 2026-12-28 Zel: the names are not clear. Everybody, or Examples only.
