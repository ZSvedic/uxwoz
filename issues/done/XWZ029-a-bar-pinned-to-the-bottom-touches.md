---
type: bug
status: done
priority: mid
created: 2026-12-14
closed: 2026-12-14
---
# XWZ029 A pinned bottom bar touches the mock’s edges and hides the end of the page

After the fixer redrew the clinic's mocks, the bottom bar's words touched the left and right edges, and the last rows of the page sat under the bar where no scrolling could reach them. My proposal: build nothing for this. Fix its cause in XWZ028, then look again.

![A pinned bar on the Front desk mock](pics/XWZ029-a.png)
*Local copy of your project: the bar's words at the edges, the last table row under the bar*

## What happened, step by step

1. The model draws each mock as a small web page. We show that page inside the mock's frame, with some empty space at its left and right.
2. The first design had a bottom bar that was part of the page. It kept the empty space at its sides and the page could scroll. It worked.
3. Our request says *a bar pinned to its bottom stays in view* (XWZ028). The fixer read that as a rule, doubted that the bar obeyed it, and asked for the bar to be *pinned to the viewport* on all four mocks.
4. The model then glued the bar to the window. A thing glued to the window is no longer part of the page. So it ignores the empty space at the sides (its words touch the edges), and it takes up no room (it lies on top of the last rows, and the page has nothing left to scroll).

I reproduced step 4 by gluing the bar the same way by hand. Step 3 is my reading of the fixer's notes; I could not make the fixer repeat it.

## Fix

Nothing of its own. The trouble started with our sentence, and XWZ028 deletes it. Without it the fixer has no reason to ask for a pinned bar.

- After XWZ028: run the fixer on three Laptop examples and three phone examples. Count the mocks where a part lies on top of the page's end or touches the edges.
- If none: close this issue.
- If some: the model glues things to the window by itself. Only then decide on a rule for all mocks, and bring it to you first.

## Not doing

A rule in our code that looks for bars glued to the bottom and repairs them. That mends this one case and leaves the next one (a bar at the top, a floating button, a pop-up).

## Thread
- 2026-12-14 Claude: resolved. Closed with nothing built: its cause is the sentence XWZ028 deletes; the check after that fix is in XWZ028.
- 2026-12-14 Claude: rewritten in plain words after Zel's comment. The earlier fix was a special case in the mock's page; replaced by fixing the cause in XWZ028 and checking again.
- 2026-12-14 Claude: filed from what Zel saw on the live site in the clinic example (Laptop), then checked on a local copy of that project.
