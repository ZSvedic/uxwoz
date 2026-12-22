---
type: feature
status: done
priority: mid
created: 2026-12-22
closed: 2026-12-22
---
# XWZ042 Re-record the examples, and have a junior designer check every mock

Record all 28 example files again, once, when Zel says so. Then a subagent looks at every mock as a junior designer and asks: does this make sense? No small prompt change re-records the examples any more.

**Zel, say *go* when the prompt has settled.** [XWZ041](XWZ041-each-item-in-a-list-gets-its-own.md) must be done first.

## Why

The examples were last recorded on 21 December, and nobody looked at whether they make sense. The check we have (`starters:check`) only finds mocks that hang, throw an error or are too wide.

So Plant care was recorded with a page each for Monstera, Pothos and Snake plant. By the names of their mocks, 21 of the 28 files have such twins: two bills, two doctors, three patients, invoices, recipes. Only the word puzzle has none at any size.

## Steps

1. **One example first.** Record Plant care on a small phone, run the review below on it, and show Zel. Go on only when it makes sense.
2. **Record the rest**, one process per example, all at once (`bun run starters:record <id>`). About $2; the designs in the last recording cost $1.35, without the redrawn ones.
3. **Take a picture of every mock**, both designs, in headless Chrome as `mock-check.ts` shows them: at its device's width and **the full length of the page**, not only the part that shows before scrolling. A small script; it calls no model.
4. **Review every mock**, one subagent each, on a cheap model that can see pictures. Last time that was 156 mocks with two designs each, so run them in batches.
5. **Review every example as a whole**, one subagent for each of the 28 files. Twins and branches cannot be seen in a single mock.
6. **Report to Zel**: one table of what failed, with pictures. Then fix as below, and commit the recordings.

## Would it catch a broken mock? Yes, tried

[XWZ045](XWZ045-small-text-after-a-checkbox-sits-on.md) is a shopping list with the amounts drawn over the checkboxes. A small model (Haiku) got its picture and the brief below, with no hint. It said: *FAIL, every quantity line sits on top of its checkbox.*

Two lessons from the trial:

- **Give it the right first screen.** For a second mock it had no picture of the first screen, compared it with another recording's, and failed a good mock.
- **Mind the tokens.** One subagent with two mocks used 74,000. One subagent for each example file, looking at all its mocks, would need 28 subagents, not 156 and 28 more.

## What the junior designer gets

For one mock: its two pictures, the example's prompt, the rules, the picture of the mock it was opened from, and the button that was clicked. For a whole example: every picture and the list of which button opens which mock.

The brief:

> You are a junior designer. A first-time visitor will click through this mock. Say PASS or FAIL, with one plain sentence why.
>
> One mock:
> - Is it what the clicked button promised, for the same item?
> - Is it clear what the screen is for and what to do next?
> - Does it keep the first screen's navigation and the rules?
> - Do names, dates and sums agree with the mock before it, and add up?
> - Is anything cut off, overlapping, empty or there twice?
>
> The whole example:
> - Do two mocks serve the same purpose? Three plant pages or three *Log watering* forms is a FAIL.
> - Can a visitor do what the example's prompt promises?
> - Does every button lead somewhere sensible, and is there a way back?

## What happens to a FAIL

- **Once, in one mock:** draw that mock again and review it again, three tries at most.
- **The same fault in several examples:** the prompt is wrong. File an issue. Do not patch the example, and do not add a rule for one app.

## Done means

- Every mock and every example has a PASS, or Zel has accepted it.
- No example has two mocks with one purpose.
- `bun run starters:check` prints PASS and `bun run check` is green.

## The review, 2026-12-22

28 files, 122 mocks, 244 designs, against 156 mocks before. No twins. The reviewers failed 24 pictures; each was looked at again.

| Pictures | What failed | What became of it |
|---|---|---|
| 5 | Broken or confusing mock: *Friends*, *Shopping list* (2), *Invoices* (2) | Drawn again, better |
| 1 | Names glued to amounts: *Shopping list*, small phone. Two more like it were found by eye | Our style: [XWZ059](XWZ059-our-style-glues-checkbox-lines-and.md) |
| 7 | Numbers that disagree between two mocks | [XWZ060](XWZ060-mocks-opened-from-one-screen-make-up.md) |
| 11 | Small, or the reviewer was wrong | Zel accepted them |

*Schedule* of Plant care on a small phone was failed as a copy of *My plants*. Drawn again; passed.

![Before and after: Friends, Shopping list, Invoices](pics/XWZ042-c.png)

## Thread
- 2026-12-22 Claude: resolved. Zel accepted the table. Live and checked: Split a bill (large phone) and Recipe box (small phone), each to a second mock. Cost $1.35.
- 2026-12-22 Claude: Zel said yes. Progress:
  - [x] Plant care, small phone: the two weak mocks drawn again
  - [x] The other 27 files recorded
  - [x] Every mock pictured
  - [x] Every file reviewed by a junior designer
  - [x] Real FAILs drawn again
  - [x] Zel sees the table, and accepts it
- 2026-12-22 Claude: XWZ058 was fixed first, as Zel chose, and Plant care on a small phone recorded again: the days agree everywhere and there are no twins. Two mocks to draw again: *Add a plant*, design 2 (the label is under its field) and *Schedule*, design 1 (each day is written twice). Waits for Zel's yes. ![Plant care, second recording](pics/XWZ042-b.png)
- 2026-12-22 Claude: Plant care on a small phone is recorded ($0.03) and reviewed; it waits for Zel's yes. No twins. One real FAIL, the days on the second first screen: XWZ058. ![Plant care](pics/XWZ042-a.png)
- 2026-12-22 Claude: Zel said go. Plant care on a small phone first, then Zel looks.
- 2026-12-22 Claude: tried the review on the broken shopping list; it was caught. Pictures are now full length.
- 2026-12-22 Claude: filed at Zel's request. AGENTS.md and README now say the examples are re-recorded only here, not after each prompt change.
