---
type: decision
status: done
priority: mid
created: 2026-12-23
picked: A
closed: 2026-12-23
---
# XWZ083 Back in a mock does not go where you came from

In a bakery project, *Home* and *Orders* both link to one order. Go *Home*, *Orders*, *Mia Chen*, then press the mock's own *Back to orders*: *Home* opens.

You chose in November that Back goes to the mock it hangs under in the tree. The new fact: we tell the models that Back *returns to the screen the person came from*, so they write *Back to orders* on it. On a share link the page's own **← Back** does go to *Orders*, so two Backs disagree.

My pick: **A**. It is what the words say, and what people expect.

## Options

### A: Back goes to the mock you came from
In the app, on share links and in the export. With nowhere to come from, it goes up the tree as today.

### B: Keep the tree, tell the models
One line in the prompt changes, so that the label names the mock it hangs under.

### C: Leave it

## Thread
- 2026-12-23 Claude: resolved. A mock's own Back goes to the mock the person came from (A), in the app, on share links and in the export; with nowhere to come from, up the tree. Checked live.
- 2026-12-23 Zeljko: picked A (Back goes to the mock you came from).
- 2026-12-23 Claude: filed. Seen six times in the last check of XWZ062.
