---
type: feature
status: done
priority: high
created: 2026-12-27
closed: 2026-12-27
---
# XWZ100 Make the marketing pictures

Claude makes six pictures for the posts in the [marketing plan](process/marketing-plan.md) and puts them in a new folder, `marketing/`. Zel makes none, only looks at them once. The first post that needs them is on 29 December.

## The six

| File | What it shows | Where it goes |
|---|---|---|
| `demo.gif` | The whole idea in about 15 seconds: a sentence is typed, Home is drawn, a click draws the next mock, *Edit* changes something | Reddit, LinkedIn, the README. It replaces the recording Zel was to make |
| `canvas.png` | Screenshot: Home with four or five mocks under it, the ropes and the Rules paper | First picture on Product Hunt, Peerlist, AlternativeTo and SaaSHub |
| `bill.png` | Drawing, three panels with Bill from the tour: he asks an AI for an app, waits, and the menu is wrong. Then he does it with mocks first | Facebook, LinkedIn, the chats |
| `comments.png` | Screenshot: a mock on a phone, one part lit, a comment being written | Product Hunt, r/UXDesign |
| `agent.png` | Half drawing, half screenshot: mocks on the left, the prompt in the middle, a coding agent building the app on the right | r/vibecoding, r/ClaudeAI, Product Hunt |
| `logo.png` | The logo, 240 × 240 | Every listing |

All but the logo are 1270 × 760, the size the plan names for Product Hunt.

## How

- Screenshots come from the real app in headless Chrome, with an example such as *Plant care*: no real person's project, name or email.
- Drawings are in the app's own look: Bill's stick figure, the sketch font, the night sky. They are made as SVG, and the SVG is kept beside the PNG so the words can be changed.
- Few words in a picture, large enough to read on a phone. Nothing shown that UXWoz cannot do.
- The GIF needs a few live mocks, a few cents.

## Done means

- [x] The six files are in `marketing/`, each light enough to upload (the GIF under 5 MB)
- [x] Each was looked at in full size and at phone width
- [x] The plan's *Pictures* part and its *Day by day* rows link to the files, and Monday's row no longer asks Zel to make them
- [x] `marketing/` has its line in the README's folder tree

## Thread
- 2026-12-27 Claude: resolved. Six pictures in marketing/, linked from the plan's rows.
- 2026-12-27 Claude: made all six. Two differ from the plan above: the GIF is 25 seconds, since the drawing keeps its real speed, and 800 × 760, so it can be read on a phone. The canvas shows *Recipe box*, whose four mocks fit in one row.
- 2026-12-27 Claude: filed. Chose six; the rules, history and size pickers get no picture, since no post talks about them.
- 2026-12-27 Zel: make the pictures and drawings for promotion, fewer than 7, in a new marketing folder. I don't want to make images myself.
