---
type: decision
status: done
priority: mid
created: 2026-12-22
picked: E
closed: 2026-12-22
---
# XWZ043 New project looks different the first time

The New project dialog has two layouts. With no projects yet, the examples are on top. As soon as you have one project, the prompt box is on top and the examples are at the bottom. The heading changes too.

It does not matter whether you open it from the tour or the menu; only whether you have a project. **Opening an example counts as having a project**: it is saved and listed under Recent like one of your own. So a visitor who has only looked at a sample, and made nothing, already gets the other dialog. It is on purpose (`placeStarters` in `menu.ts`, and `spec/behavior.md`), but it looks like a bug, and people have to find things again the second time.

## Options

### E: Two panels, examples as a list with their full text (recommended)
Like D, but each example shows the whole sentence it was made from. The list scrolls inside the panel.

It teaches what to write: today the sentence shows only for the seconds the mock is being drawn. Each row is one tap, as before.

| Laptop | Phone |
|---|---|
| ![Laptop, examples as a list](pics/XWZ043-g.jpg) | ![Phone, examples as a list](pics/XWZ043-h.jpg) |

The last row is cut on purpose, so it is clear there is more. The list's height follows the window, so the dialog itself does not scroll. *Describe your own* looks and behaves as in D.

The cost: on a phone two examples show at once, where D shows all seven.

### D: Two panels, examples as short names (Zel's idea)
One dialog and one heading for everyone. *Try an example* is always first, *Describe your own* second. Opening one closes the other.

**First time: the examples are open**

| Laptop | Phone |
|---|---|
| ![Laptop, examples open](pics/XWZ043-c.jpg) | ![Phone, examples open](pics/XWZ043-e.jpg) |

**After opening *Describe your own***

| Laptop | Phone |
|---|---|
| ![Laptop, your own open](pics/XWZ043-d.jpg) | ![Phone, your own open](pics/XWZ043-f.jpg) |

How it behaves:

- **It remembers the panel you opened last**, in this browser. A newcomer starts on the examples; once you have opened *Describe your own*, the dialog opens there. How many projects you have, or which samples you opened, no longer matters.
- **One panel is always open.** Pressing the open one does nothing.
- **A closed panel says what is in it** in one grey line.
- **Design for is in both panels**, because an example is also drawn at that size. Model and *Draw it* are only in *Describe your own*.
- **What you typed stays** when you look at the examples and come back.
- After a failed first draw, *Describe your own* opens with your sentence in it, as today.

The pictures are the real app's page, changed for the pictures only. No app code has changed.

## Not chosen

- **Two entries in the menu**, *Examples* and *New project*. The tour's last button can open only one of them, so a newcomer would miss the other; and the menu gets longer for everyone. With panels both are in view, and the dialog already opens on the one you used last.
- **A, B, C** (box on top, examples on top, keep both layouts): dropped by Zel.

## Done means
The dialog is the same with and without projects, from the tour and from the menu. For D and E: a test that it opens on the examples the first time and on the last opened panel after that; both panels work from the keyboard and a screen reader hears which one is open; the paragraph on newcomers in `spec/behavior.md` rewritten; looked at on a laptop and a phone.

## Thread
- 2026-12-22 Claude: resolved. live since 2026-12-22, 17:02, and checked on app.uxwoz.com.
- 2026-12-22 Claude: built, checked and merged; goes live with the next push.
- 2026-12-22 Zeljko: picked E (Two panels, examples as a list with their full text (recommended)).
- 2026-12-22 Claude: added E, the list with full sentences, after Zel's question; it waits for a pick between D and E.
- 2026-12-22 Zel: panels or two menu entries? And short names do not teach the prompt: a scrolling list with more text?
- 2026-12-22 Claude: mocked Zel's idea as option D, on a laptop and a phone. It waits for Zel's OK on the pictures.
- 2026-12-22 Zel: none of A, B, C. One design, examples first, in two collapsible panels: examples open the first time, your own open once it has been clicked. Wants to see mocks before it is built.
- 2026-12-22 Zel: only opened the plant sample, made no project, and still got a different dialog.
- 2026-12-22 Claude: filed after Zel noticed it. Checked in the running app: tour and menu, each with no project and with one.
