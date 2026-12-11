---
type: bug
status: done
priority: low
created: 2026-12-11
closed: 2026-12-11
---
# XWZ020 Empty or wrong input is ignored without a word

*Draw it* with an empty box, *Make the change* with an empty box, and a bad email at sign-up do nothing and say nothing.

Seen by: HN engineer, Designer.

![Fixed: Draw it with an empty box says what to do](pics/XWZ020-fixed.png)
*Fixed: Draw it with an empty box says what to do*

## Thread
- 2026-12-11 Claude: resolved. Empty boxes and a bad email say a word
- 2026-12-11 Claude: verified on the live site: Draw it with an empty box said *Type what your product does first, or pick an example.*; Make the change with an empty box said *Say what should change first.*; Send the code with *not-an-email* said *That email does not look right.*
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
