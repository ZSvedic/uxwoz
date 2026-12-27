---
type: bug
status: done
priority: mid
created: 2026-12-27
picked: A
closed: 2026-12-27
---
# XWZ091 Deeper mocks forget what the person just did

Finish the word puzzle, and the result screen says *Your stars and word count aren't available on this screen*. The friends' list after it says you have not played. The samples are now two clicks deep, so a visitor can reach these mocks.

![The result with no stars](pics/XWZ091-a.jpg)

Seven reviewers looked at all 193 sample mocks on 2026-12-27. Of the 28 sample projects, 15 pass and 13 have something a visitor would notice. No mock is broken, and no real brand is used as an app's name.

| Sample | What a visitor sees |
|---|---|
| Daily word puzzle, all 4 sizes | The result has no stars or streak (3 sizes); the friends' list after it says *Not played* or shows other stars; the Laptop hint shop shows no price |
| Podcast editor, Laptop | Cut silences, Export and Add track on a new, empty episode show another, finished episode |
| Clinic front desk, Large phone | *Confirm cancellation* returns to the appointment, still *Checked in* |
| Freelancer invoices, Small phone | *Edit client* opens an empty form; $4,800.00 breaks over two lines on Home ([picture](pics/XWZ091-c.jpg)) |
| Freelancer invoices, Laptop and Monitor | A total on Home does not match the list |
| Recipe box, Small phone, Laptop and Monitor | The shopping list does not fit the planned meals; the Laptop planner offers recipes that are not in the box; *Plan a meal* opens a day already planned |
| Plant care, Small phone | The year in a date field is cut off (after Another only) |

The likely cause, not tested: a mock is drawn from Home and the mock clicked from, and Home was drawn before the puzzle was played. The model keeps to Home, or says it does not know. A person's own projects are drawn the same way, so they probably have it too.

## Options

### A: Tell the model, then redraw only these mocks
One general sentence in the prompt: a mock shows what is true after the click, with made-up but complete facts. Tried on a few live calls first. Then only the mocks in the table are drawn again, not all 28 files. **My pick.**

### B: Only the prompt
Own projects get better. The samples stay as they are until the next full recording.

### C: Leave it
It is a mock; people forgive it.

## Thread
- 2026-12-27 Claude: resolved. live: one sentence in the prompt, and only the wrong mocks drawn again, in 13 of the 28 files. A tester walked the live examples: new mocks remember. Mocks you go back to do not: XWZ098.
- 2026-12-27 Zeljko: picked A (Tell the model, then redraw only these mocks).
<!-- Newest first, one line each: - 2026-12-27 Claude: what happened. -->
- 2026-12-27 Claude: filed from the review of the new recordings. Not fixed now: Zel asked for one recording only.
