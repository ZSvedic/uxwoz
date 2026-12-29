---
type: feature
status: needs-human
priority: high
created: 2026-12-29
---
# XWZ108 Most first screens have the same layout: try other prompts on Terra

A friend said UXWoz draws almost the same layout whatever you ask, and the recorded examples agree. They also have no AI in them. Before paying for a stronger model, try a few prompts on the one we have, GPT-6.1 Terra.

![First screens of the seven examples on a small phone, two designs each, in the plain look](pics/XWZ108-a.png)

## Result: give points

**[Look at the pictures](https://claude.ai/artifact/A6oph14yq2k36arZoZD1mF)** (a private page). Ten ideas, six prompts under letters. In each row pick a 1st and a 2nd, for Phone, Laptop and One click deeper. The page saves the picks and counts the points: 2 for a first place, 1 for a second, an average for each picture shown, since not every letter has a picture in every row.

The sameness was the prompt: some letters now draw a map, a week, a chess board or a chart where today draws a title, a button and a list. The price is time: every letter that does it takes 8 to 13 s in the middle, where today takes 6 s, so none is inside the limit of 8 s set below.

**After the picks:** Claude sees which parts of the prompts won (layout first, the AI line, shorter, the bar, the model), joins them in one prompt and tries it, since parts that work alone may not work together. Zel decides on that one. Then the spec, the code and the tests' recordings change, and the examples are recorded again.

## Why it may be the prompt

- **The list of rules Home picks from.** In 25 of our 28 recorded first screens it picked *Each screen starts with its title*, and in 23 a bar with the main screens. The list has nothing on how a screen is arranged, apart from lists.
- **Very short.** *Keep this screen short: at most about 1,200 characters.*
- **Told to be plain.** *When unsure draw the simple thing.*
- **Nothing about AI.** A search for *AI*, *assistant* and *suggest* finds none in the 98 small-phone designs of the examples.

This is a guess until it is tried.

## Prompts to try

| | Change to [the prompt](../spec/prompt-screen.md) |
|---|---|
| 0 | None: today's words, drawn again the same day |
| 1 | The rules list without *starts with its title* and *one main button* |
| 2 | 1, and a new group *Arrangement*: a map or a picture fills the screen; a calendar or a board; a conversation; one big thing with its controls; a list beside its detail; tiles of numbers |
| 3 | **The layout in a sentence (Zel).** The first of the four rules says how this app is laid out and why, in one sentence, and Home is drawn from it. No list to pick from |
| 4 | **The old AI line (Zel)**, word for word but for the year, now 2027 |
| 5 | The old AI line, and what the AI does is written as a rule too |
| 6 | The best of these together, with 2,000 characters and without *when unsure draw the simple thing* |

No words for one app: the list may name kinds of screen, as the brief allows.

**About 3.** For bike stands: *layout: The map fills the screen; a stand's details slide up over it.* It lands in Rules, so a wrong guess is seen and changed before more is drawn. That answers part of another friend's wish, that the AI should ask before it guesses: it still does not ask. A rule holds 120 characters.

**About 4 and 5.** The old line, from 12 November:

> This is a 2026 product: where it helps the user, show AI as part of the screen (a draft, a summary, a suggestion, a question box), not a chatbot on every screen. At most one AI thing on a screen, its finished result written out, never a loading state.

- 12 November: added, because every design was a classical app. 10 of 16 designs then showed AI.
- 11 December: a tester saw AI in an uptime monitor and a todo app and could not tell what the model had added ([XWZ016](done/XWZ016-mocks-get-ai-features-nobody-asked-for.md)). *Where it helps the user* became *where the idea asks for AI*.
- 21 December: the whole line went when the prompt was rewritten for one box (XWZ036), not because of the tester.

So 4 uses the November words: the December ones add no AI unless the person asks for it. 5 is for the tester's complaint: the rule says what was added, and deleting it is one press. The line stands in the request, just before *Draw this screen*: in the system prompt Haiku ignored it.

## How

- [x] Eight new ideas that should look different: bike stands on a map, a band's rehearsal calendar, a chat with a vet, a drawing pad, a kitchen timer, a photo feed, a chess game, a shop's sales numbers. Small phone and laptop.
- [x] For 0, 4, 5 and 6 also the tester's two: an uptime monitor and a todo app. Is the AI there useful, or in the way?
- [x] First two ideas a prompt, to drop what plainly fails. Then the rest: at most 100 first screens and one click deeper on a few, about $0.50. Stop at $1.
- [x] All pictures on one page, a row an idea, a column a prompt, with the prompts' names hidden. Zel picks by eye.
- [x] Also counted: how many are a title, one button and a list; how many show AI, and any with two; the median time (today about 6 s) and any past 20 s; whether the next mock keeps Home's navigation and layout.
- [x] Only for comparison, two ideas with GPT-6.2 Sol and today's words: does a stronger model fix it alone?

**A prompt wins** if the screens clearly differ, still look simple, and are no slower than 8 s in the middle. Then the spec, the code's copy and the tests' recordings change. The examples are not recorded again without Zel's word, so they stay without AI until then.

## Thread
- 2026-12-29 Zel: one letter is too few, sometimes A is better and sometimes F. A first and a second choice in each row, then points, then join the parts that win.
- 2026-12-29 Claude: tried. About 130 calls, $0.79, nothing failed and nothing passed 20 s. The AI is there on about half of the screens where a prompt asks for it, never two on one.
- 2026-12-29 Claude: added 3 (changed), 4 and 5; found the old AI line in Git (f86fba7, 62ae87e, 94f77e1).
- 2026-12-29 Zel: also try a sentence on the app's layout that goes into Rules, and the old AI line: it is almost 2027 and apps use AI.
- 2026-12-29 Claude: filed. Nothing tried yet, no money spent.
- 2026-12-29 Zel: try a few different prompts on the current Terra model.
