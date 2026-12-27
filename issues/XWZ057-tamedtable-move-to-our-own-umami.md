---
type: feature
status: needs-human
priority: low
created: 2026-12-22
---
# XWZ057 TamedTable: move to our own Umami

Last of the Umami issues. After [our own Umami](XWZ054-umami-which-account-and-make-the.md) has counted UX Woz for two weeks without trouble: TamedTable works today, so it should not be the one to test the server.

The work is in the TamedTable repo, which keeps its tasks as GitHub issues. This one holds the plan until then.

## What changes in TamedTable

| Where | What |
|---|---|
| `src/packages/web/src/analytics.ts` | the script's address, the website ID, where counts are sent |
| `marketing/web/main.js` | the same, for the marketing pages |
| `spec/legal/privacy.md` | the text on Umami, and the link to the public numbers |
| `spec/code-contract.md`, the tests | the same facts |

The events and their names stay as they are.

## Three things to get right

- **TamedTable serves its own copy of Umami's script.** This matters more here than in UX Woz: people's own AI keys are saved in the browser, and a script on the page can read them. Today it trusts Umami's company; a server of ours that somebody broke into must not get that chance.
- **Its own address, `stats.tamedtable.com`**, for the same Umami. Railway's Hobby plan allows two addresses for one service: this one and `stats.uxwoz.com`. That uses both.
- **The privacy page changes in the same release**: the counts go to our server, no longer to Umami's.

## The old numbers

Umami's cloud can [export everything](https://docs.umami.is/docs/cloud/export-data) as files, but I found no ready way to load them into our own Umami. The free plan keeps only 6 months anyway.

So: start from zero, and keep the export as a file. Loading it by hand is possible, but I would not spend the time unless Zel misses the old graphs.

## Steps

1. [ ] Zel exports the data from Umami's cloud and keeps the file.
2. Claude adds the website *TamedTable* to our Umami and makes its public link.
3. [ ] Zel adds the DNS record for `stats.tamedtable.com`; Claude gives the exact text.
4. Claude changes TamedTable in one pull request.
5. After release: visits and events arrive in our Umami, and none in the old one.
6. [ ] Zel closes the old Umami account, a month later.

## Thread
- 2026-12-22 Claude: filed.
- 2026-12-22 Zel: once we host Umami, TamedTable should use it too.
