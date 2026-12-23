---
type: bug
status: done
priority: low
created: 2026-12-23
closed: 2026-12-23
---
# XWZ061 Two messages still say starters and mockup

Everywhere else a person reads *examples* and *project*. Two messages from the server kept the old words, and the specs already quote the new ones.

| When | It says | It should say |
|---|---|---|
| Live designs are paused | *Live designs are paused for now. The starters still work.* | *... The examples still work.* |
| An account is full | *This account is full: delete a mockup first.* | *... delete a project first.* |

Both are in [public.ts](/src/packages/web/src/public.ts), lines 36 and 216. The first is also sample text in [account-ui.test.ts](/src/tests/account-ui.test.ts), line 101.

## Thread
- 2026-12-23 Claude: resolved. Both messages fixed, and twelve more in the same files that still said mockup, starter or screen.
- 2026-12-23 Claude: filed. Found while checking the specs against the code.
