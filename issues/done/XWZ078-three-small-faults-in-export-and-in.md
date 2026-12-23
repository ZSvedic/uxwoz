---
type: bug
status: done
priority: low
created: 2026-12-23
closed: 2026-12-23
---
# XWZ078 Three small faults in Export and in Rules

- After *Another*, a mock not drawn yet loses its description, also in the export: the agent reads *The pull detail screen* only.
- The prompt to paste in `HANDOFF.md` cuts a long sentence with *…*.
- When the connection drops during a first draw, Rules says *0 of 20* and offers a paid redraw of a fresh mock, until a reload.

## Thread
- 2026-12-23 Claude: resolved. Fixed: planned mocks keep their words, the prompt to paste is whole, Rules come after a dropped connection.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
