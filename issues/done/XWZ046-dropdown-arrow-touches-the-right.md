---
type: bug
status: done
priority: low
created: 2026-12-22
closed: 2026-12-22
---
# XWZ046 Dropdown arrow touches the right border

On the Share page, the arrow of the *Comment* dropdown sits against the right border. *Theme* in the menu has the same fault. *Design for* and *Model* in New project are right.

| | Now | With the fix, tried in the page |
|---|---|---|
| Share | ![Arrow on the border](pics/XWZ046-a.png) | ![Arrow with room](pics/XWZ046-b.png) |
| Theme | ![Arrow on the border](pics/XWZ046-c.png) | ![Arrow with room](pics/XWZ046-d.png) |

## Cause

There are two kinds of dropdown. New project's have our own arrow with room around it (class `pick`). Share's and Theme's keep the browser's arrow, which stands right at the edge.

## Fix

- Give both the class `pick` (`sharing.ts`, `index.html`), so every dropdown in the app looks the same.
- In `panel.css`, take `select` out of the `.share-pane select, .share-pane input` rule: its `padding` and `background` would win over `pick` and remove the arrow. Keep the light background.

## Also in the picture: a stray *Recent*

*Recent* stays on top of the Share page, though its list is hidden there. The menu hides its rows when a page is open, but `.side-menu #menuRecentHead { display: flex; }` in `bar.css` is stronger and shows it again. Hide it on Share and Feedback.

## Done means

Looked at on a laptop and a phone: the four dropdowns have the same arrow with the same room, and Share and Feedback show no *Recent*.

## Thread
- 2026-12-22 Claude: resolved. live since 2026-12-22, 17:02, and checked on app.uxwoz.com.
- 2026-12-22 Claude: built, checked and merged; goes live with the next push.
- 2026-12-22 Claude: filed at Zel's request; Theme and *Recent* found while looking. The arrow's fix was tried in the page only.
