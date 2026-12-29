---
type: feature
status: done
priority: high
created: 2026-12-29
closed: 2026-12-29
---
# XWZ108 Most first screens have the same layout: try other prompts on Terra

A friend said UXWoz draws almost the same layout whatever you ask, and the recorded examples agree. They also have no AI in them. Before paying for a stronger model, try a few prompts on the one we have, GPT-6.1 Terra.

![First screens of the seven examples on a small phone, two designs each, in the plain look](pics/XWZ108-a.png)

## Round 5: the new samples

**[Every new screen](https://claude.ai/artifact/4p8WCujM3xJMQeAF9kRmCQ)** (a private page). 14 of the 28 sample files are recorded again: all seven samples on large phone and laptop. Live since 2026-12-29, 16:05. Small phone and monitor followed the same evening, so all 28 files are new.

- **One sentence of the approved prompt changed** (Zel agreed). On a home with two lists, two items opened the same page: 8 of 20 homes were right, 20 of 20 with the old prompt. With the new sentence it is 39 of 40.
  - Before: *So only the first item has a data-action, on its name or row. The others look the same but have none.*
  - After: *So only that item has a data-action, on its name or row, in every list that shows it. All others look the same but have none: a link there would open the wrong item.*
- A screen takes 7.9 s and 0.62¢ in the new samples, 5.3 s and 0.48¢ in the old ones. One of about 160 ran past 20 seconds and was drawn again.
- The word puzzle's result leads to a ranking with your result in it, as in XWZ091: the link was changed by hand, the ranking recorded.
- Small flaw left: Podcast editor on a phone, *Review silence*: the play buttons sit a little low.

## Round 4: home screens to approve

**[Approve or draw again](https://claude.ai/artifact/MDUJ3NH3Cr97pJ5JNqThft)** (a private page): the 7 samples' home screens on large phone and laptop, with the final prompt. None is broken; typical 10.6 s, slowest 13.3 s. Every app has one AI rule that saves work, on a screen behind Home. The other screens are recorded only for the homes Zel approves, from the approved home as it is.

**The white strip** (tab *Sketch look*): the theme's list of colours was weaker than Pico's, so most of it never applied. The list now has a selector as strong as Pico's (Zel's choice, no patch). Seen in every project in the sketch look: darker text and headings, cards and tables a touch off white, darker thin lines in cards and beside quotes. Progress bars and slider knobs would have vanished, and small headings looked faded: six colours added to the same list.

## Round 3: the samples, old and new

**[Mark which is better in each pair](https://claude.ai/artifact/UUbTj85ZXDsdxgHy52sU5r)** (a private page): the 28 first screens, today's recording beside the prompt Zel approved. It is G rewritten: 29% shorter, short sentences, strict only where the app needs it.

| | Typical | Slowest | A first screen | Broken | Show AI |
|---|---|---|---|---|---|
| Old | 6.2 s | 8.6 s | 0.38¢ | 0 | 0 of 28 |
| New | 10.2 s | 12.0 s | 0.60¢ | 0 | 0 of 28 |

**Zel's marks:** new is better in 26 of 28. Old won in Clinic on the laptop and Freelancer invoices on the small phone.

**The first approved words brought no AI**, on the 28 first screens or on 8 behind them: where a rule may say no, the model writes "The app needs no AI". Zel changed the AI part, and approved it:

> This is a 2027 product, so put AI where it makes sense and provides value to the user. Good AI saves the user work: voice input, a form filled in from a photo, or a long page cut to its key points. No AI gimmicks, a general tip is rarely worth the space. Unless the app is built around AI, fewer than half of its screens have it. It is labelled AI and never shown loading.

> One of the four rules is about AI: `<meta name="rule" content="ai: ...">`. It says what work AI saves the user, and on which screen.

Tried on three samples, 9 screens: each has one AI rule that saves work (care details from a plant's name; ingredients and steps from pasted text; a patient's past visits summed up). In two the screen it names was drawn, and shows it; no other screen has AI. The clinic's patient record was not drawn.

**Then:** the spec, the code and the tests' recordings change, the white strip behind the menu goes, and the samples are recorded again on large phone and laptop only (Zel: faster and cheaper); small phone and monitor keep their old recordings.

## Round 2: is the joined prompt better?

**[Pick a 1st and a 2nd in each row](https://claude.ai/artifact/GJGteWjJZnCLHLLLfGWcLZ)** (a private page). A won round 1. G and H are the joined prompt, on Terra and on Sol.

| | Typical | Slowest | A first screen | Have a menu |
|---|---|---|---|---|
| A: round 1's winner, Terra | 9.1 s | 15.4 s | 0.60¢ | 14 of 15 |
| G: joined, Terra | 10.2 s | 12.9 s | 0.64¢ | 15 of 15 |
| H: joined, Sol | 7.2 s | 9.0 s | 1.05¢ | 15 of 15 |

The joined prompt is A with three changes: 2,000 characters on a laptop or a monitor, one x for each sign in a drawing (A's chess board had broken), and a bar with the main screens that is always in sight.

**Zel's points:** G 1.11, A 1.00, H 0.83. G it is, on Terra.

## Round 1: Zel's points

[The pictures](https://claude.ai/artifact/A6oph14yq2k36arZoZD1mF) (a private page), 18 rows. A first place is 2 points, a second is 1; the average for each picture shown.

| | Prompt | Average |
|---|---|---|
| A | Layout first and AI, shorter | 1.06 |
| C | E and a small bar, on Sol (7 pictures only) | 0.86 |
| E | Layout first and AI | 0.78 |
| F | Layout first | 0.39 |
| D | Today's and one sentence on the layout | 0.38 |
| B | Today's | 0.22 |

The sameness was the prompt. AI helps: E is F with AI. A was best on the phone, E on the laptop. Many menus were below the screen's lower edge, and Zel took them for missing.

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
- 2026-12-29 Claude: small phone and monitor recorded too, all seven examples, $1.78. The fault found on the way is [XWZ109](../XWZ109-a-first-screen-s-layout-rule-is.md).
- 2026-12-29 Zel: on a wide window the examples are still the old ones. Record the other two sizes too, no approval needed.
- 2026-12-29 Claude: resolved. live: the new prompt, 14 of 28 example files drawn with it, the sketch look's own colours. Small phone and monitor keep the old examples.
- 2026-12-29 Claude: the last two recorded, $0.15. All 28 files pass the check for broken screens. A critic reads the change.
- 2026-12-29 Zel: picked C for Recipe box and B for Clinic front desk; agreed to the changed sentence.
- 2026-12-29 Claude: 12 samples recorded from the approved homes, three new homes for each of the two sent back, about $2 with the tests and tries. Waits for two picks and the changed sentence.
- 2026-12-29 Zel: approved 12 of the 14 homes; Recipe box and Clinic front desk on a phone again.
- 2026-12-29 Claude: 14 home screens recorded, $0.08; the general fix for the strip tried on 52 mocks. Nothing is live.
- 2026-12-29 Zel: record only the home screens first, the rest of a sample after its home is approved; fix the strip in the theme itself.
- 2026-12-29 Claude: the new AI words tried, 9 mocks, $0.04. Waits for the go to build, put live and record.
- 2026-12-29 Zel: marked the 28 pairs, new wins 26; approved the new AI words; from now on only large phone and laptop.
- 2026-12-29 Claude: the 28 first screens drawn, and 23 small tries for the AI words, $0.28 in all.
- 2026-12-29 Zel: approved the shorter prompt; draw only the first screens, compare, then record everything.
- 2026-12-29 Zel: voted, G wins.
- 2026-12-29 Claude: round 1 counted, the joined prompt drawn on both models, 36 mocks, $0.30, no failure.
- 2026-12-29 Zel: voted; test the joined prompt on Terra and Sol.
- 2026-12-29 Zel: one letter is too few, sometimes A is better and sometimes F. A first and a second choice in each row, then points, then join the parts that win.
- 2026-12-29 Claude: tried. About 130 calls, $0.79, nothing failed and nothing passed 20 s. The AI is there on about half of the screens where a prompt asks for it, never two on one.
- 2026-12-29 Claude: added 3 (changed), 4 and 5; found the old AI line in Git (f86fba7, 62ae87e, 94f77e1).
- 2026-12-29 Zel: also try a sentence on the app's layout that goes into Rules, and the old AI line: it is almost 2027 and apps use AI.
- 2026-12-29 Claude: filed. Nothing tried yet, no money spent.
- 2026-12-29 Zel: try a few different prompts on the current Terra model.
