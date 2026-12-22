---
type: decision
status: needs-human
priority: mid
created: 2026-12-22
---
# XWZ054 Umami: which account, and make the website

First of three: this one, then [the tracker](XWZ055-umami-add-the-tracker-and-count-visits.md), then [the events](XWZ056-umami-count-what-people-do.md).

UX Woz needs its own website in Umami, with its own ID. Umami's [free plan](https://umami.is/pricing) now covers **one** website, and TamedTable already uses one.

## What we count today

The app already counts eight steps a day itself, on the admin's page: arrived, finished the tour, opened an example, clicked on to a new mock, typed an own sentence, hit the limit, asked for a code, registered. Umami adds what that cannot say: where people come from, on which devices and from which countries, which features they use, and where they give up.

Keep both. The app's own counts cannot be stopped by an ad blocker; Umami's can.

## Options

### A: The same Umami account as TamedTable (recommended)
Free if your account lets you add a second website: try that first. If not, the Pro plan is $20 a month, with 20 websites and 2 years of data in place of 6 months. Nothing to run or update.

### B: Our own Umami on Railway
Umami is open source. Any number of websites, and the data stays with us for as long as we want. But it is one more server and a database to pay for, update and back up.

### C: A second free account
Free: 1 website, 100,000 events a month, 6 months of data. One more login. Read Umami's terms first: I have not checked that they allow it.

## What Zel does (A)

- [ ] In Umami, add a website: name `UXWoz`, domain `app.uxwoz.com`. Say no to Pro if you do not want it, and pick C or B.
- [ ] Put the website ID in a comment here. It is not a secret: every visitor's page holds it.
- [ ] Say whether the numbers should be public, as TamedTable's are. I would: the privacy page can then link to them. Turn on the share link and paste it too.

## Thread
- 2026-12-22 Claude: filed. TamedTable's plan is not visible from here, so whether a second website is free is for Zel to see.
- 2026-12-22 Zel: UX Woz has no analytics; use Umami, as in TamedTable.
