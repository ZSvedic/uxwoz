---
type: feature
status: done
priority: mid
created: 2026-12-22
closed: 2026-12-22
---
# XWZ055 Umami: add the tracker and count visits

Website ID, from [XWZ054](XWZ054-umami-which-account-and-make-the.md): `701b6c2e-fb66-4461-9cb7-9bb883e849ed`. Counts go to `https://stats.uxwoz.com`. Neither is a secret: every visitor's browser sees both.

The live site runs Umami's script and counts visits. TamedTable has the pattern in one small file, `src/packages/web/src/analytics.ts`: copy it, with one big difference below.

## The big difference: our addresses are private

TamedTable has one page. In UX Woz the address and the tab's title say who and what:

| Address | What it holds |
|---|---|
| `/s/<token>` | a share link's key: whoever has it can open the project |
| `/m/<project>/<mock>` | the project's ID |
| the title on a share link | the names of the mock and the project |

Umami sends the address, the title and the page before with **every** visit and every event. So all of it is cleaned before it leaves the browser (Umami's `beforeSend`):

- The address becomes one of `/`, `/tour/<mock>`, `/project`, `/project/rules`, `/review`, `/privacy`. The tour's names are ours, so they stay.
- The title is always *UXWoz*.
- The page before keeps only another site's name (*news.ycombinator.com*); our own pages are left out.
- Umami's automatic page views are off. The app sends one when the cleaned address changes, so walking from mock to mock is not twenty visits.

## Rules

- **Only on app.uxwoz.com.** Not on a local copy, nor on somebody else's copy of the repo.
- **Not for the owner.** The page knows from `/api/me`, so the script loads only after that.
- **Umami's script comes from our own server**, a copy in the repo, and only the counts go to Umami. So nobody who gets into Umami can change what runs on our pages. Update the copy when Umami's major version changes.
- **Never break the app.** Blocked, offline or slow, nothing changes for the person.
- **Never send what a person typed or made.** No user ID, no recording of the screen, no error texts (they can hold a person's words).

## The privacy page

Added to the text approved in [XWZ052](XWZ052-on-a-local-copy-the-privacy-link.md), to approve when this is built:

- *What is stored*, the last line becomes: *One cookie that keeps you signed in. No ads, and nothing that follows you to other sites.*
- *What is stored*, new: *Counts of visits and of the features used: the kind of device and browser, the country, and the site you came from. Never what you type or make.*
- *Who else handles it*, new: *[Umami](https://umami.is/privacy), which keeps those counts. It uses no cookies.* With the link to our numbers, if they are public.
- *How long*, new: *Visit counts are kept for 6 months* (2 years on the Pro plan).

If we run Umami ourselves (B in [XWZ054](XWZ054-umami-which-account-and-make-the.md)), the line under *Who else handles it* goes: nobody else does. *How long* then says what we decide, for example 2 years, and something has to delete what is older.

*No tracking* has to go: to a visitor, this is tracking, even a gentle one.

## Done means

- Tests: for each kind of address, nothing sent holds a token, a project's ID or a title; nothing loads on another host or for the owner; a missing or failing script changes nothing.
- On the live site, looked at what the browser really sends, on a share link too, and seen in Umami.
- The privacy page goes live in the same push. Specs and the code map updated.

## Thread
- 2026-12-22 Claude: resolved. Live 2026-12-22, the privacy page in the same push. Looked at on the live site and in Umami: the tour, a project, a share link and the privacy page send only a short address and the title UXWoz.
- 2026-12-22 Claude: our Umami runs at Railway; the website *UXWoz* is added, its ID is above.
- 2026-12-22 Claude: filed, from TamedTable's code and Umami's docs.
