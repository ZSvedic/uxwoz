---
type: bug
status: done
priority: high
created: 2026-12-22
picked: B
closed: 2026-12-22
---
# XWZ041 Each item in a list gets its own design

In a plant app, Monstera, Pothos and Snake plant should be one design with different words. Each comes out different: *Light* is in a card or not, *Add a care note* is a link or a button. This is a regression from the one-box refactor (XWZ036, 21 December).

![Three plants, three designs](pics/XWZ041-a.png)

**It spreads down the tree.** Each plant page then links to its own *Log watering* (`@water-monstera`, `@water-pothos`, `@water-snake-plant`), so one form is drawn three times, again in three designs.

![Three Log watering forms, one per plant](pics/XWZ041-b.png)

## Cause

1. **The old rule was dropped.** Until 21 December the prompt said *One purpose, one screen*: rows that do the same thing never got a mock each. Commit `94f77e1` replaced the whole prompt and left that rule out.
2. **The new prompt asks for the opposite.** It says to link to a new screen for things *such as an item's own page*. So Home now links to `@monstera`, `@pothos` and `@snake-plant`.
3. **The model never sees the other plants.** Drawing Pothos, it gets the rules, the list of screens, Home, and the mock clicked from, which is Home again. Monstera's drawing is not sent, so the model invents a new layout.

The trial before the refactor did not catch it: it counted whether mocks kept Home's row of links, and never compared the designs of two items.

## How it was solved before

| When | What rows did | Problem |
|---|---|---|
| 7 Nov, `e85fb93` | All rows opened one mock, drawn for one example item | Click Jordan, get Maya (XWZ007) |
| 11 Dec, `62dfcc8` | Only the first row was a link; the others did nothing | None filed, but most rows were dead |
| 21 Dec, `94f77e1` | Every row opens its own mock | This issue |

## Options

### A: Send a drawn sibling

Every plant keeps its own page. When Pothos is drawn, the request also carries Monstera's drawing, with one line: *if this is the same kind of screen, keep its layout and change only the content*. It is what a designer on paper would do: look at the last plant page.

- Good: every row works, shows the right plant, and looks the same.
- Cost: a slightly longer request, and code to choose the sibling. Simplest choice: the newest mock opened from the same screen.
- Risk: the sibling may be another kind of screen (*Schedule*), and the model may copy it anyway. Not tried yet.

### B: Bring the old rule back (picked by Zel)

Put back *only the first row is a link*, and take out *such as an item's own page*.

- Good: only words change, and it worked from 11 to 21 December.
- Also fixes the branches below: one plant page means one *Log watering*.
- Cost: Pothos and Snake plant do nothing when clicked.
- Watch for: two different mocks can still each invent a link for the same form (*Log watering* on Home and on the plant page). So the words also say: before adding a screen, use one from the list that has the same purpose, and name a screen by its purpose (`@log-watering`), never by the item (`@water-pothos`).
- Projects already drawn keep their extra mocks.

## Cost

Try the words on a few live calls first, then `bun run test:record` (a few cents).

**Do not re-record the examples here.** That is [XWZ042](XWZ042-re-record-the-examples-and-have-a.md), done once for many prompt changes. Nothing breaks meanwhile: the old recordings keep playing. But the Plant care example keeps its three plant pages until then, so check this fix on a new project, not on an example.

## Test, so it does not come back

- **On recorded replies, in `bun run check`:** draw Home of the plant app and open its rows. For A, the plant mocks must have the same skeleton: the same headings, cards, buttons and links in the same order, words and list lengths aside. For B, only one row may be a link, and *Log watering* must be one screen, also when Home links to it too. A prompt change forces a new recording, so this test then checks the new prompt.
- **For A, one more:** the request for the second plant contains the first plant's drawing.
- **Before a prompt rewrite:** the live trial compares items' designs too, on 3 apps and 3 models, not only the row of links.

## Thread
- 2026-12-22 Claude: resolved. live since 2026-12-22, 17:02, and checked on app.uxwoz.com.
- 2026-12-22 Claude: built, checked and merged; goes live with the next push. Haiku 5.5 still links a second item now and then (4 of 40 Homes).
- 2026-12-22 Zel: no re-recording of the examples in this issue; it gets its own, XWZ042.
- 2026-12-22 Zel: picked B, and it should also stop the same screen branching, as *Log watering* does.
- 2026-12-22 Claude: filed at Zel's request, not fixed. Cause read from Git and from the saved plant project (Haiku 5.5). No live calls made, so neither option is tried.
