---
type: feature
status: done
priority: high
created: 2026-12-28
closed: 2026-12-28
---
# XWZ102 Marketing pictures: a faster demo GIF, two pictures out

Zel's review of the pictures from XWZ100. The first post is on **Tuesday 29 December**, so this comes before it.

| Picture | Verdict |
|---|---|
| `agent.png`, `agent.svg` | Good, keep |
| `canvas.png` | Good, keep |
| `logo.png` | Not mentioned, so it stays |
| `bill.png`, `bill.svg`, `comments.png`, `comments.svg` | They miss the value proposition. Delete all four |
| `demo.gif` | Good, but too slow, and its main point is too weak. Improve |

## The GIF

**1. Less waiting.** A demo should be fast. The three waits while a mock is drawn take about 15 of the 25 seconds. Make each at least 2 times shorter, maybe 3 times:

| Wait | Now | 3 times shorter |
|---|---|---|
| Home is drawn | 6.1 s | 2.0 s |
| The next mock is drawn | 4.8 s | 1.6 s |
| The edit is drawn | 3.7 s | 1.2 s |

**2. A stronger main point: you can edit any mock with text.** Stay longer on the last, edited mock, and maybe zoom in on the new *Borrow* button. The words typed into *Edit* should be easy to read too.

Claude's estimate: about 15 seconds of film plus a longer ending.

## The rest

- The plan's *Day by day* and *Pictures* parts name the four deleted files. Claude's suggestion for their places: `demo.gif` for the chats, Facebook and LinkedIn; no picture for r/UXDesign, whose post is a question; `canvas.png` and `agent.png` for Product Hunt.
- The plan says of the GIF that *the drawing runs at its real speed*. That will no longer be true, so change the sentence. Keep a post from calling the GIF real time.

## For the builder

- The film is in `temp/demo-gif/` on Zel's Mac (not in Git): frames with their times in `takeB/` and `takeC/`, `gif2.py` cuts them (`seg` holds each part and its speed), `mk.sh` makes the GIF. Run both in that folder: `python3 gif2.py && bash mk.sh 255 none demo.gif`. New speeds need no new filming.
- The frames are 800 × 760, so a zoom from them is soft. For a sharp one, film the ending again at double size (`repl.ts`, `cdp.ts`, `take2.js`; a few live mocks, a few cents) or zoom into a double-size screenshot.
- `svg.py` and `svg2.py` drew `agent.svg`.

## Done means

- [x] The four files are deleted, and nothing links to them
- [x] Each wait in `demo.gif` is at least 2 times shorter
- [x] The ending holds on the edited mock and draws the eye to what changed
- [x] The GIF is under 5 MB and was looked at in full size and at phone width
- [x] The marketing plan and the README are true again

## Thread
- 2026-12-28 Claude: resolved. The demo GIF is faster and ends on the circled Borrow button; bill and comments are deleted, the plan and README corrected.
- 2026-12-28 Claude: new cut, 20.5 seconds, 2.4 MB. The three waits are 3 times shorter (2.0, 1.6 and 1.2 s). It zooms in while the change is typed; the ending stays 5.5 seconds, zooms in, and a red pen circles *Borrow*. Sharp shots came from the saved project, so no model calls. To cut again: `cut.py` in `temp/demo-gif/`.
- 2026-12-28 Zel: if zooming is a problem, a red pen circle or a highlight is fine too.
- 2026-12-28 Claude: filed, with the film kept for a new cut.
- 2026-12-28 Zel: agent and canvas are good. Bill and comments miss the value proposition, delete all 4. The demo should be faster, the waits 2 or 3 times shorter, and show more strongly that any mock can be edited with text: stay longer on the last screen, maybe zoom into the button.
