---
type: decision
status: done
priority: mid
created: 2026-12-27
picked: C
closed: 2026-12-27
---
# XWZ085 A sample says it used my credit

You open a sample, click twice, and a hint says *This design was drawn fresh for you, so it used some of your free credit.* It is true, but it makes no sense to the visitor: they opened a sample and never asked for a fresh drawing.

![Log Care in the plant care sample, with the hint at the bottom](pics/XWZ085-a.jpg)

**Why it happens.** A sample is recorded only one click deep: Home and the mocks Home links to. Zel's path in the plant care sample:

1. Home: recorded, free.
2. A plant's page: recorded, free.
3. *Log care*, on the plant's page: not recorded, so a model drew it. It cost about $0.005 of the $0.50.

Nothing on the screen tells the visitor where the sample ends.

## Options

### A: Say it plainly (recommended)
Only the hint's words change, for example: *The sample ends here. Woz drew this mock live, for $0.005 of your $0.50 free credit.* In a project of the visitor's own, it leaves out the first sentence.

### B: No hint
Drop it. The menu already shows the credit left, and a mock costs about half a cent.

### C: Record the samples deeper
Record two clicks deep, so most visitors never reach the end. It needs a new recording of all the samples, costs more than today's $2, and the hint still comes one click later.

## Where
`LIVE_HINT` in `src/packages/web/src/account-ui.ts`, `liveDesign()` called in `screens.ts`, *Live designs* in `spec/behavior.md`.

## Thread
- 2026-12-27 Claude: resolved. All 28 sample files recorded again, two clicks deep. Live 2026-12-27: 97 mocks opened, credit untouched.
- 2026-12-27 Zeljko: picked C (Record the samples deeper).
- 2026-12-27 Claude: filed from Zel's feedback on the live site: "I opened a sample, why it says I draw a fresh screen with my credits?"
