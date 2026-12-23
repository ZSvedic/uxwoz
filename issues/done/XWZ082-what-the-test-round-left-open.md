---
type: feature
status: done
priority: low
created: 2026-12-23
closed: 2026-12-23
---
# XWZ082 What the test round left open

Small things and matters of taste from the round. None stops the release.

- The tour's first mock says *Click anything* beside a small picture whose underlined words do nothing.
- The tour's *Meet Woz.* speaks of tests and tokens, which a friend who does not code skipped.
- Two sideways swipes on a phone leave only sky, and nothing points back to the mock.
- Zoom in and out again with the keys, and the mock ends up lower right of where it was.
- A dashboard's date filter often changes nothing: the model draws it with no script.
- An Arabic mock is laid out from the left.
- An Edit's words are gone if the page is reloaded while it is made.
- On a share link, a row that leads nowhere still says nothing.
- `/admin`: *about N screens* is half of what was drawn, and all visitors are called *visitor*.
- `/admin` is too wide on a phone when run in development. The live site is fine.

From the second round, the most useful first:

- After an Edit, Undo or Redo, a long mock jumps to its top, so a change lower down is out of sight. A theme switch does it too, and empties typed fields.
- A button that leads nowhere says nothing; a link now does. It shows in the *Daily word puzzle* example, under *Hint shop*.
- A mock that changed itself stays so: after *Remove* in a basket, *Add to basket* leads to an empty basket until a reload.
- The browser's Back while a project's first mock is drawn skips the project that was open.
- A reviewer's comment is lost when its sending fails after they moved on. *Cancel* while it is being sent does not stop it.
- A bar pinned to the bottom of a phone mock is half dark, under the fade into the sky.
- In one form on Laptop, some labels stand above their field and some beside it.
- A button touches a field's label or a card right under it.
- One server error while an address opens says *That project is not here.*
- Feedback does not show which comments are resolved.
- Signing in again says nothing; the projects are in the menu.
- Small: *Redraw old mocks* is thin for a finger; *all 0 mocks* when Start over is pressed twice; an example's sentence stays over the next project; on a small phone the bar covers half of *The whole screen*; the sky behind `/admin` repeats.
- Keyboard: after *Resolve* in Info, a second Enter can resolve the next comment too.
- A comment opened from Feedback shows Info scrolled past its cross.
- A dialog that a mock closes with a `method="dialog"` form stays open; no example has one.
- A visitor's reload logs a harmless 403 for the share links in the browser's console.

## Thread
- 2026-12-23 Claude: resolved. Everything on the list is built but one: filters that do nothing became XWZ084, because the cure slows Haiku down.
- 2026-12-23 Claude: the second round's leftovers added.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
