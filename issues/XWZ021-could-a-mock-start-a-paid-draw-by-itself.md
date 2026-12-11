---
type: bug
status: todo
priority: low
created: 2026-12-11
---
# XWZ021 Could a mock start a paid draw by itself?

Unverified. The page around a mock accepted a click message the tester faked by script and started a paid draw. If HTML written by a model can post that message itself, a mock could spend the person's free mocks without a click.

Seen by: HN engineer.

Check whether the frame's script is the only thing that can post, and whether the page asks for a real click. The cost is capped by the meter either way.

## Thread
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
