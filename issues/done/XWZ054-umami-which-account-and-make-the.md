---
type: decision
status: done
priority: mid
picked: B
created: 2026-12-22
closed: 2026-12-22
---
# XWZ054 Umami: run our own on Railway

First of four: this one, then [the tracker](XWZ055-umami-add-the-tracker-and-count.md), then [the events](XWZ056-umami-count-what-people-do.md). Last, [TamedTable moves in](XWZ057-tamedtable-move-to-our-own-umami.md).

UX Woz needs its own website in Umami, with its own ID. Umami's [free plan](https://umami.is/pricing) now covers **one** website, and TamedTable already uses one.

## What we count today

The app already counts eight steps a day itself, on the admin's page: arrived, finished the tour, opened an example, clicked on to a new mock, typed an own sentence, hit the limit, asked for a code, registered. Umami adds what that cannot say: where people come from, on which devices and from which countries, which features they use, and where they give up.

Keep both. The app's own counts cannot be stopped by an ad blocker; Umami's can.

## Options

A second website on the same free account is out: Umami says *Website limit reached.*

### A: Umami's Pro plan
$20 a month, $240 a year. 20 websites, 2 years of data. Nothing to run.

### B: Our own Umami on Railway (recommended)
Umami is open source, and Railway has a [ready template](https://docs.umami.is/docs/guides/running-on-railway).

- **Cost: probably nothing extra.** The Hobby plan includes $5 of use a month, and we use about $1. Umami with its database should take about $4 (an estimate: 0.4 GB of memory at $10 a GB). An email from Railway warns us before it costs more.
- **Better for privacy.** The counts stay on our server; no new company gets them.
- **More complete.** At our own address, `stats.uxwoz.com`, fewer ad blockers stop it.
- **No limits** on websites, events or months. TamedTable moves in later.
- **The price is upkeep**: a second server that needs updates, security ones above all, and a backup.

### C: A second free account
Free, but I would not. Umami's [terms](https://umami.is/terms) say nothing about second accounts by name, but they do forbid getting around the limits of the service. They could close it, and the history would go with it.

## B: the database and the updates

**Database.** Umami keeps everything in PostgreSQL, so Railway runs two things: Umami and its database. The template adds both. Railway runs the database, but looking after its data is ours: Claude adds it to the weekly backup.

**Updates: by themselves.** Railway can [update an image on its own](https://docs.railway.com/deployments/image-auto-updates), at the hours we choose, and sends a notice. Set it to patches and minor versions, at night. Umami changes its database itself when the new version starts. Away for a minute or two each time; UX Woz does not notice.

- **A new major version** (3 to 4) is not taken by itself: Claude does it, about once a year, after a backup.
- **Railway backs up before such an update only on its Pro plan.** We rely on our weekly one: at worst we lose a week of counts.
- **Why it has to be automatic:** Umami had two critical security holes in the last six weeks (fixed on 2026-11-13 and 2026-12-03). The first let a stranger take over the server.
- **What a break-in could reach:** the visit counts. Not UX Woz's projects or emails, since Umami is a project of its own at Railway. One door must be closed: UX Woz must serve its own copy of Umami's script ([XWZ055](XWZ055-umami-add-the-tracker-and-count.md)), or a broken-in Umami could change what runs on our pages.

If that is more than you want to own, pick A: Umami's team does all of it.

## How B is set up

1. Claude adds Umami and its database as a project of its own at Railway, so it never restarts the app.
   - An email alert when the month's use reaches $5. **No hard limit**: it [turns off everything](https://docs.railway.com/pricing/cost-control) on the account, UX Woz too.
   - A memory cap on Umami and on its database, so neither can grow without end.
2. [x] Zel signs in first and changes the starting password, which is the same for every new Umami.
3. [x] Zel adds one record at the domain's DNS for `stats.uxwoz.com`; Claude gives the exact text.
4. Claude adds the website *UXWoz*, takes its ID into [XWZ055](XWZ055-umami-add-the-tracker-and-count.md), and adds the database to the weekly backup.
5. [x] Zel says whether the numbers are public, as TamedTable's are. I would: the privacy page can link to them.

## Thread
- 2026-12-22 Claude: resolved. Umami runs at stats.uxwoz.com, with a weekly backup and public numbers: https://stats.uxwoz.com/share/1ygVUYLTf83efXTx
- 2026-12-22 Zel: yes, the numbers are public.
- 2026-12-22 Claude: stats.uxwoz.com is up and its database is in the weekly backup; a copy was restored as a test. Left: Zel says whether the numbers are public.
- 2026-12-22 Claude: Umami 3.5.1 and its database run as the Railway project `umami`, in the EU, 0.5 GB each, updates between 02:00 and 06:00 UTC, an email at $5. Zel changed the password. Left: the DNS record, the backup.
- 2026-12-22 Claude: corrected: a hard spending limit would also stop UX Woz, so an email alert instead.
- 2026-12-22 Zel: picked B, as a separate Railway project; TamedTable moves to it too.
- 2026-12-22 Zel: do we also host the database, and how is it updated? Answered above.
- 2026-12-22 Claude: read the prices and the terms; B is now the recommendation, not A.
- 2026-12-22 Zel: tried to add the website: *Website limit reached.*
- 2026-12-22 Claude: filed. TamedTable's plan is not visible from here, so whether a second website is free is for Zel to see.
- 2026-12-22 Zel: UX Woz has no analytics; use Umami, as in TamedTable.
