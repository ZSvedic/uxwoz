---
type: bug
status: done
priority: high
created: 2026-12-23
closed: 2026-12-23
---
# XWZ073 Comments in Info do not say who wrote them

Each comment in Info shows its text and date only. Its number, the reviewer's name and the part it is about are drawn out of sight, so two reviewers cannot be told apart.

![Three comments with no names](pics/XWZ073-a.png)

Also in sharing and sign-in:
- A reviewer who clicks a link in the mock loses a half-typed comment, with no question.
- Share offers an *Edit* link to everybody, then refuses it: only Zel may make one.
- A sign-in code pasted with a space in front loses its last digit.

## Thread
- 2026-12-23 Claude: resolved. Fixed: comments in Info say who wrote them; a half-typed comment is not lost to a link.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
