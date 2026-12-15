# Explanation plan: the ten defects in XWZ031

## Context

This is an explanation, not a plan to build something. Nothing changes in the code when you approve it.

XWZ031 (*The project's rules are picked before Home is drawn*) was built by one builder. Before it went live, a reviewer read the new code and found ten defects. All ten were fixed before the push. None reached app.uxwoz.com.

Put a comment on any row that is unclear. I answer by rewriting that row here.

## The setting

1. In UXWoz you type an idea, for example *a dog walking app*, and press Enter.
2. UXWoz sends the idea to the AI model and asks for the first mock. That mock is named **Home**.
3. The model answers with text. Since XWZ031 the text has two parts: first five lines of rules, then the mock, written as HTML (the language of web pages).
4. UXWoz puts the five rules into the **Rules** box (the *Rules* button in the top bar).
5. Many mocks have a row of links to the app's main screens, for example *Today · Walks · Dogs*. Below I call it **the row of links**.
6. **How a part gets a name.** Since XWZ031 we ask the model, in Home's request, to put a label on any part that every screen will share. The label is a name the model makes up, written into the HTML: `<nav data-component="main-nav">Today · Walks · Dogs</nav>`. Here the name is *main-nav*.
7. **How a named part becomes a component.** When Home's answer is in, UXWoz looks for labelled parts. For each one it saves the part in the **Components** box (the *Components* button in the top bar) under its name.
8. **How a later mock shows a component.** The model does not draw the row of links again. It writes an empty place with the name: `<div data-component="main-nav"></div>`. When UXWoz shows the mock, it fills each such place with the saved component of that name. If no component has that name, the place stays empty and you see nothing there.

## The ten defects

### 1. Deleting the row of links did not remove it from Home

- **Steps:** start a new project. Wait for Home. Click *Components* in the top bar. Delete the row of links there.
- **Before the fix:** the row vanished from every other mock but stayed on Home.
- **Why:** the builder saved the row of links in the Components box (point 7) but left Home's own HTML as the model wrote it. So Home still held the full row, links and all, not an empty place. Other mocks hold an empty place (point 8). After the delete there was nothing to fill their empty places with, so their row vanished. Home needed no filling, so its row stayed.
- **How it was fixed:** when UXWoz saves a labelled part as a component, it now also rewrites Home's saved HTML: the full row is cut out and an empty place with the same name is put in. Home is then like every other mock. This is what filing has always done when it makes a component from a mock's part, and both now use the same function (`cutParts` in `core/src/frame.ts`, called from `adoptDrawn` in `core/src/cache-boxes.ts`).
- **Two more things the same fix cured:** an Edit of Home that changed the row of links used to change a copy nobody saw; and filing used to read the hidden copy as if it were on screen.

### 2. Home lost the highlight on the current screen

- **What the highlight is:** in a row of links, the screen you are on is usually shown differently, for example bold or underlined, so you know where you are. On Home, *Today* is highlighted; on the Walks mock, *Walks* is. In HTML the model writes this as a mark on the item: `aria-current="page"`. The mock's look then draws that item bold.
- **Steps:** start a new project. Look at the row of links on Home.
- **Before the fix:** the model drew *Today* highlighted. UXWoz showed it with no highlight.
- **Why:** the builder reasoned that the row is now shared by every mock, so a mark that says "you are on Today" would be wrong on Walks. So the builder's code removed the mark when it saved the row as a component. It counted on an older piece of UXWoz to put the mark back: whenever a mock is shown, every link that points to that same mock gets the mark. That older piece only looks at links. In 3 of the builder's 12 live tries the model had written the current item as plain bold text, not as a link (you are already there, so there is nothing to click). For those, the mark was removed and never put back.
- **How it was fixed:** the code that removed the mark was deleted. The row is saved exactly as the model drew it, mark included. This is also how filing saves a component, so there is one way, not two.
- **Downside that remains:** the case the builder feared is real. If the model wrote *Today* as plain bold text with the mark, *Today* is highlighted on every mock, also on Walks. If the model wrote it as a link, the older piece marks the right item on each mock, but *Today* keeps its mark too. So this fix is not good enough.

**How Figma and Balsamiq solve it.** Both keep two things apart: the shared part, and what differs where it is used.

- **Figma:** the row of links is one component. It has a setting, for example *Active: Today / Walks / Dogs*. Each screen places a copy of the component and picks the setting's value. The drawing is shared; the choice belongs to the screen.
- **Balsamiq:** the row is a *symbol*. Each screen that uses the symbol may override small things in its own copy, such as which tab is selected. The symbol itself has no tab selected.
- **Websites** do it a third way: nobody chooses. The row of links is the same everywhere, and the page highlights the link whose address is the page you are on.

In all three the shared part never stores "you are on Today". UXWoz stored it, and that is the mistake.

**Five simple ways to solve it**

1. **The mark becomes a link (the website way).** When a part is saved as a component from a mock, an item marked "you are here" is turned into what it means: a link to that mock. The mark itself is dropped. UXWoz already highlights, on every mock, the link that points to that mock. Result: *Today* is highlighted on Home, *Walks* on Walks, and *Today* is clickable from Walks. No prompt change, about three lines of code, the same for any component from any mock.
2. **The screen says it (the Figma way).** A mock's empty place names the active item: `<div data-component="main-nav" data-current="walks">`. UXWoz highlights that item. The model must remember one more thing on every mock, and cheap models forget.
3. **No highlight in shared parts.** UXWoz removes every "you are here" mark from a component. The mock's title says where you are. Simplest of all, but rows of links look flatter.
4. **Highlight by words.** UXWoz highlights the item whose text equals the mock's name. Breaks when the link says *Walks* and the mock is named *My walks*.
5. **Do not share the row.** Every mock draws its own row of links, with its own highlight. No component. Then one Edit no longer changes the row everywhere, and rows drift apart between mocks.

**How it should be fixed:** way 1. It needs nothing from the model and adds no case for rows of links: it is one rule about what a "you are here" mark means once a part is shared. It replaces the current fix and removes the downside.

### 3. Any mock could add things to the Components box

- **Steps:** on Home, click a link, so UXWoz draws a second mock.
- **Before the fix:** the second mock could add a new component. You could end with two rows of links in the Components box, *main-nav* and *main-navigation*.
- **Why:** the step in point 7 (look for labelled parts, save each as a component) ran after every mock UXWoz saved: later mocks, an Edit, *Another*, and the fixer's redraws. A later mock is supposed to write only an empty place (point 8). But a model sometimes draws the row again in full and labels it with a slightly different name, for example *main-navigation* where Home said *main-nav*. That is "a new name": a label that no component has yet. The step saw a labelled part with content and an unknown name, and saved it as a second component.
- **How it was fixed:** one condition. The step now runs only once per project: for the first Home, the same answer the five rules are taken from (`web/src/drawing.ts`, line 315). For every later mock it does not run at all. Making components out of later mocks is left to filing, which already did that before XWZ031 and compares the mocks before it decides.

### 4. A pop-up pushed the whole mock down

- **Background:** a model can draw a part that is glued to the window: it stays in place while the page under it scrolls. A bar glued to the bottom is the usual case. Such a bar lies on top of the page, so the page's last rows are hidden under it. XWZ031 added a rule for this: UXWoz measures each glued part and adds that much empty space at the page's end, so the last rows can be scrolled out from under the bar. The same at the top for a bar glued to the top.
- **Case:** the model draws a pop-up window glued to the middle of a phone mock (a "Delete this walk?" box, for example).
- **Before the fix:** the mock got 340 px of empty space at its top.
- **Why:** the builder's rule asked only one question: is the glued part less than half the window high? If yes, it was treated as a bar. A pop-up 240 px high, starting 100 px from the top, passed that test, and the page got space for "a bar that ends at 340 px". A message that was glued to the bottom but invisible (not shown until something happens) got 80 px of space in the same way.
- **Where this rule lives:** in UXWoz's own code, not in the Rules box and not in the seed list. No AI model is involved and no call is made. Each mock is shown inside a small page that UXWoz wraps around it; that page carries a short program of ours. When the mock appears in your browser, the program measures the mock's glued parts and adds the space. "The rule asks a question" means: that program checks a number. It is the function `glued` in `core/src/frame.ts`, about 60 lines with its helpers.
- **How it was fixed:** the program now checks two more things before it adds space. Can the part be seen? Does it touch the top edge or the bottom edge of the window? Only then is space added, at the edge it touches. A pop-up in the middle touches neither edge, so nothing is added.
- **Is this a band-aid on a band-aid?** Yes. The first band-aid is the program itself: it repairs, after the fact, something the model drew in a way that does not fit a mock. The second is this fix: the program was too eager, so it got exceptions (not a pop-up, not a hidden message, not a tall sheet). Each exception is a guess about what a glued part "is", and the next odd part will need another.

See **How 4 and 5 should be fixed** under defect 5.

### 5. A round floating button was squeezed out of shape

- **Background:** every mock has empty space at its left and right, so text does not touch the mock's edges. A glued bar ignores that space, because it is glued to the window and not part of the page. That was the bug in XWZ029: the bar's words touched the edges. XWZ031's rule gives a glued part the same side space, as padding inside the part.
- **Case:** the model draws a round **+** button glued near a corner of a mock.
- **Before the fix:** the button got extra padding on its right side only. A round button became egg-shaped, or its **+** sat off centre.
- **Why:** the builder's rule looked at each side on its own: if a glued part's content is closer to a window edge than the side space, pad that side. A button 14 px from the right edge, in a mock with 16 px of side space, got 2 px of padding on the right.
- **How it was fixed:** the program now pads only a part that reaches both the left and the right edge of the window, which is what a bar does. A part that does not, such as a button in a corner, is not touched at all.
- **Is this a band-aid on a band-aid?** Yes, the same as defect 4: one more exception in the same program.

**How 4 and 5 should be fixed: delete the program.**

- **The fact that decides it:** no mock has a glued part today. Not one of the 228 recorded designs, and not one of the mocks drawn in the live checks since XWZ028. The glued bar you saw in the clinic project came from one sentence of ours (*a bar pinned to its bottom stays in view*), and XWZ028 deleted that sentence. So the program repairs something that no longer happens, and it already needed two rounds of exceptions.
- **What to do:** remove `glued` and its tests. Defects 4 and 5 then cannot happen, because nothing measures or pads anything.
- **If a model glues a part anyway:** the mock looks as in XWZ029 (words at the edges, last rows covered). You see it and press *Draw again* or *Edit*. That is the cheap recovery we use everywhere else.
- **If it then turns out to happen often:** one sentence in the general instructions that states a fact about the medium, the same for every screen size: *A mock is a page that scrolls; nothing in it can be glued to the window. A bar that should stay in view sticks to the page's edge instead.* A bar that sticks keeps the side space and takes its own room without any help from us; the clinic's first design had one and it worked. That sentence changes the general instructions, so it costs one re-recording (about $0.80). Not before it is needed.
- **This reverses point 7 of XWZ031**, which you decided. It is your call.

### 6 to 9. The five rules got lost, or showed as text inside the mock

**Background for all four.** The model's answer is one piece of text. UXWoz must split it: lines that look like `rule main-nav: The main screens are in one bar.` go to the Rules box, and the HTML goes to the mock. We ask the model to write the rules first, one per line, then the HTML. Models do not always follow the form exactly. The builder's code handled only the exact form. You cannot cause these four by hand; they depend on how the model types its answer. None of them happened in the 26 live tries. The reviewer found them by feeding the code made-up answers.

The fix for all four is in one function that reads an answer (`readReply` in `core/src/frame.ts`). The same function is used while Home is still arriving piece by piece, so a half-arrived rule line shows nothing in the mock.

**6. Windows line ends.**
- **What the model did:** ended each line with two invisible characters (the Windows way) where we expect one.
- **Before the fix:** no rule was stored. The mock itself was fine.
- **Why:** the code recognised a rule line by a pattern that ends at the line's end. The extra invisible character sat between the rule's text and the line's end, so the pattern matched no line.
- **How it was fixed:** the extra character is removed from the answer before anything is read.
- **Is this the most robust fix?** For this one defect, yes: the character is gone before any reading starts, so no later code can trip on it. For the class of defect, no. The class is: we read free text with patterns that expect an exact form. Any small deviation breaks a pattern. See **How 6 to 9 should be fixed** below.

**7. Rules after the title.**
- **What the model did:** started with the mock's title, then wrote the rules, then the rest of the mock. Our general instructions say "begin a screen with its title" and Home's request says "write the rules before the screen", so a model can read it either way.
- **Before the fix:** the five rule lines showed as text at the top of the mock, and the Rules box stayed empty.
- **Why:** the code stopped looking for rules at the first piece of HTML. The title is HTML. Everything after it was taken as the mock.
- **How it was fixed:** the code now keeps looking for rule lines until the first HTML that is not the title (or the small notes that go with the title). Rule lines found there go to the Rules box and are cut out of the mock.
- **Your objection holds:** this is code for one way a model can deviate. See **How 6 to 9 should be fixed** below.

**8. Rules in a code block of their own.**
- **What the model did:** wrapped the rules in one code block and the HTML in a second one. A code block is a stretch of text between two lines of three backticks; models often wrap code this way.
- **Before the fix:** Home failed with *the model returned an empty screen*. The call had been paid for.
- **Why:** when an answer has code blocks, the code took the first block as the mock. Here the first block held only rules. With the rules cut out it was empty.
- **How it was fixed:** the mock is taken from the first code block that holds HTML. Rules are read from every block and from the text before the blocks.
- **Your objection holds:** the third patch for the same cause. See **How 6 to 9 should be fixed** below.

**9. A rule and the mock on one line.**
- **What the model did:** forgot the line break after the last rule: `rule words: Short everyday words. <title>Home</title>…`
- **Before the fix:** the rule stored in the Rules box read *Short everyday words. `<title>Home</title>`…*, with a piece of HTML in it.
- **Why:** the code took a rule's text as everything up to the end of the line.
- **How it was fixed:** a rule's text ends at the end of the line or at the first `<`, whichever comes first. HTML always starts with `<`, so the mock starts there.

**How 6 to 9 should be fixed: one structure, not four patches.**

You are right that these are one problem seen four times. We invented a second form (*rule name: text*, one per line) and put it in front of the HTML. Then we wrote code to tell the two apart, and patched it for each way a model can blur them. The four patches work, but a fifth blur will need a fifth.

Three ways to give the answer one structure:

- **A. Rules are written in the form the model already uses.** Every mock's answer already starts with two lines of HTML that never show in the mock: the name, `<title>Today</title>`, and the idea, `<meta name="idea" content="Nights as a list">`. All 228 recorded designs follow this. The rules become more lines of the same kind: `<meta name="rule" content="main-nav: The main screens are in one bar.">`. Then the whole answer is HTML. UXWoz reads the rules the way it already reads the idea. Line ends (6), the order of title and rules (7), code blocks (8) and missing line breaks (9) stop mattering, because nothing is read by line any more. The special reading code (`readReply`'s rule part, about 40 lines) is deleted. Cost: Home's request changes by one sentence; one re-recording of Home's recordings (about $0.80). Still one call, and Home still appears as it is drawn.
- **B. Two calls.** A first, small call picks the rules and returns nothing else, in a form the provider enforces (a fixed data format, so the model cannot answer in any other shape). A second call draws Home with those rules in front of it, exactly as every later mock gets them. Truly forced, and Home's answer is then like any other mock's. Cost: Home starts drawing 2 to 4 seconds later, on the first thing a new person sees; a second call to pay (a fraction of a cent); and the two enforcing mechanisms differ between OpenAI and the other model hosts.
- **C. One call, the whole answer in an enforced data format.** The model returns rules and mock as fields of one record. Forced, but the mock's HTML must then be written inside a text field with every quote and line break escaped. That costs more words, cheap models make more mistakes in it, and showing the mock while it is drawn gets harder. No call in UXWoz works this way today.

**Recommended: A.** It is not "hope the model follows": it reuses the one form every model already follows in every answer, and it removes code. B is the choice if you want the form enforced by the provider and accept the slower first mock.

### 10. The seven examples would not have been flagged as out of date

- **Background:** the start screen has seven examples (clinic, plant care and so on). Clicking one costs nothing, because its mocks were recorded earlier and are played back. A recording is only right as long as we still ask the model the same thing. So each recording stores a fingerprint of the instructions it was made with. When UXWoz starts, it compares that fingerprint with today's instructions; if they differ, the recordings are stale and must be made again.
- **Before the fix:** the fingerprint was made from the general instructions only. XWZ031 did not change those. It added the list of seed rules to Home's request, which the fingerprint did not cover.
- **What that would have caused:** if someone later changes the seed list and forgets to record again, the examples keep playing Homes made with the old list, and nothing says so.
- **How it was fixed:** the fingerprint is now made from the general instructions plus the seed list (`promptHash` in `core/src/recordings.ts`). All 28 recordings were made again with the new fingerprint.

## What was left as it is, on purpose

- A rule longer than 120 characters, or with a name the Rules box refuses (for example one with an underscore), is left out. It is not shortened or renamed.

## Summary: what should change

Three follow-ups come out of your comments. Each replaces patches with one rule and removes code. None is built.

| Defects | Today | Should be | Cost |
|---|---|---|---|
| 2 | The "you are here" mark is stored in the shared row | The mark becomes a link to its mock when a part is shared (way 1) | A few lines, no prompt change, no re-recording |
| 4, 5 | A program measures glued parts, with exceptions | Delete the program; nothing is glued today | Code removed, no prompt change, no re-recording |
| 6 to 9 | Rules as text lines before the HTML, four patches | Rules as `<meta name="rule">` lines, the form the idea already has (way A) | One sentence in Home's request, about 40 lines removed, one re-recording (about $0.80) |

Defects 1, 3 and 10 stay as fixed.

## What happened next

The three follow-ups were built the same day as issue XWZ032 and are live. Code: `currentAsLink` and `screenRules` in `core/src/frame.ts`; `glued` and `readReply` are gone. Checked after: 553 tests pass, 228 recorded designs with none broken, every recorded Home has four to six rules in the new form.

## Two limits of the three follow-ups

The session that built XWZ032 reported these. Both follow from the fixes as this document asked for them, so they are limits of the design, not mistakes in the build.

### A rule stays in Home's code after you change it

- **Steps:** start a new project. Wait for Home. Open *Rules* and change or delete one of the five picked rules.
- **What happens:** the Rules box shows your change. But the five rule lines are also part of Home's own HTML, as `<meta name="rule">` lines, and those are not touched. Later mocks and *Export project* get Home's HTML, so they still carry the old rule text.
- **Why:** the rule is now stored in two places: the Rules box, and Home's HTML. Only one of them is edited.
- **Same pattern as defect 1:** there the row of links was kept in two places (Components and Home).

### Any item marked "you are here" becomes a link when its part is shared

- **Case:** a shared part holds something that marks "now" but is not a way to another screen, for example a calendar whose *today* cell is marked.
- **What happens:** when the part is saved as a component, the marked cell becomes a link to the mock it was drawn on. Clicking *today* opens that mock.
- **Why:** the fix reads one mark (`aria-current`) as one meaning ("this item is the screen you are on"). A model also uses the mark for "this is today" or "this is the current step".

## Prompt: think about a more robust architecture

Every file it names is on GitHub.

```
Read AGENTS.md, spec/ui-generation.md, spec/prompt-screen.md and process/plans/2026-12-15-xwz031-ten-defects.md, all of it. That plan lists ten defects found in one feature (XWZ031), how each was first patched, the three patches that were then replaced by a simpler rule (issue XWZ032, in issues/done/), and two limits those replacements still have. Treat it as evidence of a pattern, not as work to redo.

The evidence, in three kinds:
1. Reading a model's free text by pattern (defects 6 to 9): four patches, then one structure.
2. Repairing a mock after the model drew it (defects 4, 5): a program with exceptions, then deleted.
3. One thing kept in two places, or one mark given one meaning. Defect 1: the row of links in Components and in Home. Limit 1: a picked rule in the Rules box and in Home's HTML, so an edited rule lives on in Home's code. Defect 2 and limit 2: a "you are here" mark stored in a shared part, then turned into a link, which is wrong for a calendar's today cell.

Zel's standing rules: no special cases for one app, one screen size or one failure; prompts state the goal and facts, not instructions per case; a mistake should be cheap to recover from; a junior designer with paper should be able to follow the design.

Think, do not build. Find every place where UX Woz's architecture makes such patches likely: code that reads a model's text by pattern, code that repairs a mock after it is drawn, a thing stored twice, a mark whose meaning the code guesses. For each, say what one rule or one structure would make the whole class of defect impossible, what code it removes, and what it costs (calls, seconds before the first mock, re-recording, risk with the cheap models). Your answer must cover both limits above by its general rules, not by a fix for each. Check claims against the code and the 28 recordings; spend at most $0.50 on live calls if a claim needs it.

Deliver one document in process/plans/, written per process/writing-style.md and KISS as AGENTS.md says: the three to five changes that would remove the most patch code, ranked, each with a before and after that a non-expert can follow and repeat by hand. End with what you would not change and why. No code changes and no issues filed. Commit the document and push it.
```

## Checking this document

Nothing to run. To see defect 1's fix yourself: on app.uxwoz.com start a new project, wait for Home, open *Components*, delete the row of links, and look at Home.
