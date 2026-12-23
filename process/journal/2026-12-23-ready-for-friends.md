# Ready for friends: two test rounds, on a branch

On 23 December an autonomous session sent testers through a local copy of the public app, fixed what they found and finished the todo column except XWZ057. All of it is on the branch `release-for-friends`. The live site is as it was: Zel says when to merge.

- **Round 1**: eight testers, 82 finds, many of them the same. They became XWZ064 to XWZ082.
- **Round 2**: five of them again on the fixed build. All five would send it to a friend today. Then a critic and a walk as four people: nothing that blocks.
- **Fixed**: XWZ061, XWZ064 to XWZ075, XWZ077, XWZ078, XWZ079.
- **For Zel**: XWZ063, XWZ076, XWZ080, XWZ081, XWZ083, and XWZ040 as before.
- **Left**: XWZ082, small things, the most useful first.

**What was worth it.** The worst fault was old: every draw added a step to the browser's history, so the first Back did nothing (XWZ064). A frame with a page never gets a new `srcdoc` now; a fresh frame takes its place.

**Fixes that met.** Six builders worked apart, each with a critic, and all was green. Reading the merged code still found what no builder could see: one fix said *a press in another mock chooses it*, another *a second click is no news*, and together a double click left the new mock behind. After a merge, somebody reads the whole diff.

**The dev server is not the live build.** It put the shared page's styles in another order than production, so the page did not scroll there. The page has one stylesheet now. The last look belongs in production mode (`NODE_ENV=production`).

**Money.** Under $1 of live calls. No prompt change, so nothing was recorded again.

**Not checked**: a real phone, Safari, Firefox, a screen reader, voice, real mail.

**Released** the same day, at 17:03, after a backup that the new code opened with nothing lost. It took one more fix along: a mock's own script could start draws by itself after one real click, and now it cannot. Checked on the live site: the tour, one press of Back, an example, and one new mock.

**The same evening**, picked by Zel on the board: mocks are drawn in a tuned Playpen Sans, which has č š ž đ (XWZ076), a link to the app has a preview in a chat (XWZ063), the menu says *Register or sign in* (XWZ081), and the privacy page stays as it is (XWZ080).

**Last of the day**, live at 18:00: a mock's own *Back* goes to the mock the person came from (XWZ083), and the leftovers of the test round (XWZ082) are built, in the app, on share links, on `/admin` and in two of the tour's mocks. Five builders and four reviewers worked side by side; the only clash between their parts was a mock opened by a link that kept its old scroll place, fixed at the merge.

**Next:** Zel picks in XWZ084 (filters in a mock often do nothing; one prompt line cures most, Haiku gets slower) and tests the live site for security (XWZ040). XWZ057 waits, on Zel's word.
