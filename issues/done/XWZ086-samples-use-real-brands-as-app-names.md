---
type: bug
status: done
priority: high
created: 2026-12-27
closed: 2026-12-27
---
# XWZ086 Samples use real brands as app names

The *Split a bill* sample calls its app **Splitwise**, a real app and, as Zel says, a registered trademark. The sample's prompt gives no name, so the model made one up. Two more samples carry names of real apps in the same field.

![The Split a bill sample at Monitor size, named Splitwise](pics/XWZ086-a.jpg)

## All samples checked
The app name in all 28 recordings (7 samples, 4 sizes), each searched on the web on 2026-12-27. A quick search, not a trademark check.

| Sample | Small phone | Large phone | Laptop | Monitor |
|---|---|---|---|---|
| Split a bill | **Split** (real apps) | no name | Split Together | **Splitwise** (real app) |
| Podcast editor | Podcast Studio (real app, generic words) | **Podroom** (real podcast app) | Soundroom | Soundroom |
| Freelancer invoices | no name | no name | Ledger (generic word) | **Invoice Desk** (real invoicing app) |
| Plant care | no name | no name | Leaf & Day | Plant Care |
| Daily word puzzle | Word of the Day | Word Day | Wordday | Word Day |
| Recipe box | no name | no name | Recipe Box | Recipe Box |
| Clinic front desk | no name | no name | Clinic desk | Clinic desk |

No app was found called Split Together, Soundroom, Leaf & Day, Wordday or Word Day. The generic names of the last two samples were not searched.

## Fix
- [ ] Give each sample's prompt an app name (`src/packages/core/src/starters.ts`), for example *A plant care app called Leaf & Day: …*. The name is then also the same at all four sizes.
- [ ] Search each name first: no known app in the same field.
- [ ] Record the samples again: a recording plays only for the exact words of its prompt, so new words without new recordings make every sample draw live, on the visitor's credit. All 28 cost about $2.

**The recording waits for Zel's go**, as always. Zel picked C in XWZ085 (record deeper), so do both in one run: names first, then one recording. Deeper costs more than $2.

## Thread
- 2026-12-27 Claude: resolved. Each sample's prompt names its app; no brand left. Checked live 2026-12-27. Not a trademark search.
- 2026-12-27 Claude: filed from Zel's feedback on the live site: "Splitwise is a bad name, that is a registered trademark. Fix is simple, tell in a prompt to specify app name in the sample." Checked the other samples: Podroom, Invoice Desk and Split are real apps too.
