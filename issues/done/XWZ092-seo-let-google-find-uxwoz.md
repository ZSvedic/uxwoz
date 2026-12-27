---
type: feature
status: done
priority: high
created: 2026-12-27
picked: A
closed: 2026-12-27
---
# XWZ092 SEO: let Google find UXWoz

A search engine can open the site, but finds almost nothing to read there. A few small fixes can go out with today's release. One choice is yours: where a page of real text should live.

Being listed takes Google days to weeks, so none of this brings visitors today.

## Zel's questions

**How does a crawler see the page?** Checked on the live site on 2026-12-27, as plain HTML and in headless Chrome:

| What | Today |
|---|---|
| Title | Just *UXWoz* |
| Main heading | None |
| Text before scripts run | Button names only: *Zoom in, Zoom out, New project…* Many AI crawlers stop here |
| Text after scripts run | The same, plus the sample prompts. The tour's text sits inside frames, so Google may not count it as ours |
| Links to follow | One: `/privacy`. The tour and the samples open from buttons |
| `robots.txt`, `sitemap.xml` | Missing (404) |
| `/`, `/tour` and `/m/…` | The same page at many addresses, and nothing says which is the main one |
| `uxwoz.com` | Sends people to `app.uxwoz.com`, marked as temporary (302) |

**Do we need to update the keyword tags?** No. Google [ignores the keywords tag](https://developers.google.com/search/blog/2009/09/google-does-not-use-keywords-meta-tag). The title, the headings and the text count. The description does not change the rank, but it is often the text shown under the link.

**Should it be easier to go around?** Yes: it needs a page with text and real links. See the options.

**Will it be found for these words?**

| Search | Chance |
|---|---|
| *UXWoz* | Good, once listed. Nobody else seems to use the name; a web search today found nothing of ours |
| *UX Wizard of Oz* | Hard. Articles about the method hold it, such as [Nielsen Norman Group](https://www.nngroup.com/articles/wizard-of-oz/) and [Smashing Magazine](https://smashingmagazine.com/2025/07/unmasking-magic-wizard-oz-method-ux-research/). On our site the words *Wizard of Oz* appear only on one tour card, inside a frame |
| *AI Wizard of Oz prototyping tool*, *clickable mock from one sentence* | The best place to start: closer to what we are, and probably less crowded |

## Plan

**With today's release** (small, nothing changes on the screen)
1. [x] Title: *UXWoz: UX Wizard of Oz, clickable app mocks from one sentence*. The description says *Wizard of Oz* too.
2. [x] `/`, `/tour` and `/m/…` name `https://app.uxwoz.com/` as the main address (a canonical link).
3. [x] Add `robots.txt` and `sitemap.xml`.
4. [x] **Share links stay out of search** (`noindex` on `/s/…`). Today nothing stops Google from listing somebody's shared project if its link is posted in public. Do not block `/s/` in `robots.txt`: Google would then never see the `noindex`, and chats could lose the link's preview.
5. [x] GitHub: put the site's address on the repo page (empty today) and add topics, such as `wizard-of-oz`, `prototyping`, `ux`.

**Zel, once it is live**
6. [ ] Add `uxwoz.com` to [Google Search Console](https://search.google.com/search-console), as for TamedTable; Claude gives the exact DNS text. Send the sitemap and ask for indexing.
7. [ ] The same in [Bing Webmaster Tools](https://www.bing.com/webmasters), which can import from Google.
8. [ ] Where the domain is managed, make the `uxwoz.com` redirect permanent (301).

**Next**
9. [x] The text page from the options below.
10. [ ] Links from other sites, which matter most for a new site: the marketing plan, XWZ093.
11. [ ] Two weeks later, look in Search Console at which words show us, and adjust the text.

## Options

Where should the text live? It would say what UXWoz is, what a Wizard of Oz test is and how a model plays the wizard, with pictures, a few questions and answers, and links to the tour and GitHub.

### A: A page at app.uxwoz.com/about
Served like the privacy page and linked from the menu. No new hosting, and the first screen stays as it is. **My pick.**

### B: A landing page at uxwoz.com
The app stays at `app.uxwoz.com`, and `uxwoz.com` stops redirecting. The best address for search and for ads, but it needs hosting, DNS and one more thing to keep up to date.

### C: No text page
Only the small fixes. Probably enough to be found as *UXWoz*, not for anything else.

## Thread
- 2026-12-27 Claude: resolved. live: title, description, main address, robots.txt, sitemap, noindex on share links, /about, GitHub topics. Zel's Google and Bing steps: XWZ099.
- 2026-12-27 Zeljko: picked A (A page at app.uxwoz.com/about).
- 2026-12-27 Claude: filed, after looking at the live site as a crawler does. Nothing changed yet.
