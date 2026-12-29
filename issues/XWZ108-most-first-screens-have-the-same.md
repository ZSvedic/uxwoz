---
type: feature
status: todo
priority: mid
created: 2026-12-29
---
# XWZ108 Most first screens have the same layout: try other prompts on Terra

A friend said UXWoz draws almost the same layout whatever you ask. The recorded examples agree. Before paying for a stronger model, try a few prompts on the one we have, GPT-6.1 Terra.

![First screens of the seven examples on a small phone, two designs each, in the plain look](pics/XWZ108-a.png)

## Why it may be the prompt

- **The list of rules Home picks from.** In 25 of our 28 recorded first screens it picked *Each screen starts with its title*, and in 23 a bar with the main screens. The list has nothing on how a screen is arranged, apart from lists.
- **Very short.** *Keep this screen short: at most about 1,200 characters.*
- **Told to be plain.** *When unsure draw the simple thing.*

This is a guess until it is tried.

## Prompts to try

| | Change to [the prompt](../spec/prompt-screen.md) |
|---|---|
| 0 | None: today's words, drawn again the same day |
| 1 | The rules list without *starts with its title* and *one main button* |
| 2 | 1, and a new group *Arrangement*: a map or a picture fills the screen; a calendar or a board; a conversation; one big thing with its controls; a list beside its detail; tiles of numbers |
| 3 | Before drawing, Home says in its `idea` line which arrangement fits this product best and why, then draws that. No list |
| 4 | The best of 1 to 3, with 2,000 characters and without *when unsure draw the simple thing* |

No words for one app: the list may name kinds of screen, as the brief allows.

## How

- [ ] Eight new ideas that should look different: bike stands on a map, a band's rehearsal calendar, a chat with a vet, a drawing pad, a kitchen timer, a photo feed, a chess game, a shop's sales numbers. Small phone and laptop.
- [ ] First two ideas a prompt, to drop what plainly fails. Then the rest: at most 80 first screens and one click deeper on a few, about $0.50. Stop at $1.
- [ ] All pictures on one page, a row an idea, a column a prompt, with the prompts' names hidden. Zel picks by eye.
- [ ] Also counted: how many are a title, one button and a list; the median time (today about 6 s) and any past 20 s; whether the next mock keeps Home's navigation.
- [ ] Only for comparison, two ideas with GPT-6.2 Sol and today's words: does a stronger model fix it alone?

**A prompt wins** if the screens clearly differ, still look simple, and are no slower than 8 s in the middle. Then the spec, the code's copy and the tests' recordings change. The examples are not recorded again without Zel's word.

## Thread
- 2026-12-29 Claude: filed. Nothing tried yet, no money spent.
- 2026-12-29 Zel: try a few different prompts on the current Terra model.
