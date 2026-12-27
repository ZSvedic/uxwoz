---
type: feature
status: done
priority: high
created: 2026-12-27
picked: A
closed: 2026-12-27
---
# XWZ096 Comments: hold a part to comment, no bar

Commenting on a phone is broken and confusing. The proposal: **a tap always uses the app, and holding a part comments on it.** No bar, no modes, one field, one button.

![The proposed layout](pics/XWZ096-a.png)

Larger: [XWZ096-layout.html](pics/XWZ096-layout.html).

**Before we post comment links in public:** on an iPhone the first thing a reviewer types goes into a field they cannot see. If this rework is not in the release, at least fix that (item 1 below).

## What happened to Zel

Repeated on an iPhone 17 simulator, on a local copy.

![The same steps on the simulator](pics/XWZ096-b.jpg)

1. **F: the odd title is your name.** The first press of *Comment* asks for your name, but the keyboard covers the card. You typed your comment into it. So *This should be made tighter…* was saved as your name, and every later comment is signed with it. It is not from another screen.
2. **G: the box out of view.** The page scrolls to a card before the keyboard opens and does not count the keyboard. iPhones also zoom in on a field whose letters are smaller than 16 px, and ours are.
3. **The bar covers *Send*** once a part is tapped, and the part itself has scrolled away.

![Zel's pictures](pics/XWZ096-c.jpg)

4. **C:** the hint sits under the screen, where the bar covers it.
5. **D:** *Click the part you mean* is a hint that goes after 2.5 seconds, and *The whole screen* is a button. They look the same.
6. **E1:** *this* means the whole project. *Done* opens that question; nothing says so.
7. **E2: which of the four to press?**

| Button | What it does today |
|---|---|
| Send | Sends the words |
| Enter on the keyboard | The same as Send |
| ✓ over the keyboard | Only closes the keyboard. It is the iPhone's, and a web page cannot remove it |
| ˄ ˅ over the keyboard | The iPhone's too: the field before and the next one. Grey when there is only one field |
| Done | Not the end of the comment: it opens *Would you use this?* |

8. Fields with no words are called *textarea* or *input*, which are code words.

## The new way

- [x] **The name is asked when a comment link is first opened**, before the mock: *Try Soundroom. This is a mock of an app. Click through it, and comment on anything you like or miss.* Then *Your name, so the owner knows who said it*, and **Start**. The card is at the top of the screen, clear of the keyboard. The browser remembers the name, so it is asked once. A View link asks nothing.
- [x] **Tap** uses the app. **Hold** (about half a second) picks the part: a gold frame, and the rest dims. A finger that moves is scrolling, not holding. With a mouse, hold too.
- [x] **One line at the bottom, always there:** *Hold any part to comment.* Beside it *💬 Whole screen*, which is also the way in for the keyboard and screen readers.
- [x] **The comment sheet** sits just above the keyboard, whatever its height, and the part stays in view over it. It holds *About Finding Your Voice*, one field, **Send** and ✕. Nothing else shows meanwhile. Enter sends, as Send does.
- [x] **After Send:** a numbered pin stays on the part. A tap on it shows the words there. The list under the screen goes.
- [x] **A control that leads nowhere:** *Not designed yet. Hold it to say what you expected.* It opens no card by itself.
- [x] **👍 👎, Done and *Would you use this?* go** (see the options). What people already sent stays readable for the owner.
- [x] **The owner's side** (Info and Feedback): the comment first, then a small *Ana, about Finding Your Voice*. No date and time.
- [x] A field with no words is called by its label, else *Text field*.
- [x] Letters of 16 px in every field, so the iPhone does not zoom.
- [x] Words typed are never lost: closing the sheet or leaving the screen with words asks first. Today only leaving asks; *Cancel* drops them.

**To try first, on the simulator:** holding a link must not open the iPhone's own menu or select text, and holding must not fight with scrolling. The keyboard may need one more tap on the field: an iPhone opens it only on a tap in our own page, and the mock is a page inside it.

## Designers who have never seen the app test it

After the build, and before it goes live. Subagents, each a designer, with no knowledge of UXWoz: they get no spec, no code and not this issue.

**Setup.** `PORT=<own port> bun run demo`, open a sample (*Podcast editor*, *Recipe box*, *Clinic front desk*), make a *View and comment* link in Share. Three testers at once, each on an iPhone simulator of its own (one of them a small one), then one on a laptop window. A simulator has no real fingers, so Zel or a friend tries it once on a real phone.

**The brief for each:**

```
You are a product designer. A client sent you this link to a clickable mock of their app: <link>.
Open it on the iPhone simulator <name> and give the client feedback, as you would at work:
look through at least three screens, comment on two specific parts and on one screen as a whole,
then find and read again what you wrote. Use only what you see on the screen. Do not read any files.
Report: what you tried first and what happened; every moment you hesitated or guessed wrong, with
a screenshot; anything covered, cut off or out of view; which button you were not sure about;
what you would change. For each finding: stops me, slows me down, or a matter of taste.
```

- [x] Whatever stopped a tester, or slowed down two of them, is fixed in this issue. The rest is listed here for Zel.
- [x] Then a second round, with new testers. Done when nobody is stopped and each sends three comments without help.
- [x] One more check, not by a designer: the owner sees every comment on the right part, with the right name.

Also: the *Sharing* part of [spec/behavior.md](spec/behavior.md), the privacy page if what we store changes, and `bun run touch:check`, since touch changes.

## What testers said, and what is left

Two rounds of designers and one tester after the release: nobody was stopped. All that stopped one or slowed two is fixed.

Single wishes, not done: widen what you picked (a whole card); a *you are finished* line; the browser's own words on *Discard* and *Delete*; the owner's numbers and the reviewer's differ, since the owner counts by mock; Info covers the mock while the owner reads a comment.

If the answer to a sent comment is lost on the way, sending again makes it twice. Not tried: a real iPhone, Android, a phone on its side, a screen reader.

## Options

### A: Hold to comment, no bar
As in the picture. 👍 👎 and *Would you use this?* go: a comment on the whole screen says the same and more. **My pick.**

### B: The same, but keep 👍 👎
Two small buttons beside *Whole screen*. A quick answer for people who will not type, at the cost of a fuller bottom line.

### C: A Comment button that switches modes
Press *Comment*, then every tap comments until you press it again. Easier to discover than holding, but it brings back your question: is my tap a comment or a link?

## Thread
- 2026-12-27 Claude: resolved. live: hold a part to comment, name first, no bar. Two rounds of designers and a last tester; leftovers are listed above.
- 2026-12-27 Claude: the name moved to the first opening, here and in the sketch.
- 2026-12-27 Zel: ask for the name when the shared link is first opened.
- 2026-12-27 Zeljko: picked A (Hold to comment, no bar).
- 2026-12-27 Claude: filed. The hidden name card, the covered *Send* and the zoom are repeated on the simulator; the rest is from Zel's pictures and the code.
- 2026-12-27 Zel: rework commenting completely: easy on a phone, hold to comment, perhaps no bar, no title and text, no exact time; designers who do not know the app should test it.
