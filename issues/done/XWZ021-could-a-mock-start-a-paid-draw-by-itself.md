---
type: bug
status: done
priority: low
created: 2026-12-11
closed: 2026-12-11
---
# XWZ021 Could a mock start a paid draw by itself?

Unverified. The page around a mock accepted a click message the tester faked by script and started a paid draw. If HTML written by a model can post that message itself, a mock could spend the person's free mocks without a click.

Seen by: HN engineer.

Check whether the frame's script is the only thing that can post, and whether the page asks for a real click. The cost is capped by the meter either way.

## Thread
- 2026-12-11 Claude: resolved. A mock's own script cannot post a click: per-load key and trusted events
- 2026-12-11 Claude: checked in the code at c6fc283, nothing to show on screen: the frame's script takes a per-load key out of the page before the mock's own script runs, removes itself, and posts a click only on a trusted event with user activation; the page (canvas.ts `fromClick`) drops any open or action message without the key. A form opens a mock only after a real press on its own button. Covered by frame.test.ts. On the live site real clicks still opened mocks.
- 2026-12-11 Claude: filed. First-time test round, four Opus 5.5 testers on a local copy of the public app.
