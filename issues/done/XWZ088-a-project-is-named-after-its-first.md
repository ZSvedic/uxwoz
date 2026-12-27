---
type: decision
status: done
priority: high
created: 2026-12-27
picked: A
closed: 2026-12-27
---
# XWZ088 A project is named after its first mock

In Recent, the podcast editor is *Episode Library* and the word puzzle is *Home*. A project takes the name of its first mock, and a first mock is named after what it shows, not after the product. The name cannot be changed either.

![Recent with all seven samples opened](pics/XWZ088-a.jpg)

| Sample | Name in Recent |
|---|---|
| Daily word puzzle | Home |
| Podcast editor | Episode Library |
| Freelancer invoices | Dashboard |
| Clinic front desk | Today's Appointments |
| Recipe box | Recipe Box |
| Split a bill | Shared Tabs |
| Plant care | My Plants |

*Home* in the picture is the word puzzle; the tour has a row of its own, *Tour*. But *Home* is so empty that Zel read it as the tour. XWZ075 fixed only the case where two projects in the list have the same name.

## Options
In both, a sample takes the name it has in New project (*Podcast editor*), with no new recording, and the person can rename any project (the field is in XWZ089).

### A: The model names the project (recommended)
Along with Home, the model writes a short name for the product, 1 to 3 words. It needs a small prompt change, tried on a few live calls first. Old projects keep today's name until renamed.

### B: The first words of the sentence
*A web app for a small clinic's…* No prompt change, and old projects get it too. But many sentences start alike (*A web app for…*), so the list is harder to scan.

## Keep in mind
- XWZ087 (picked A) allows two projects with one sentence at two sizes: the list must tell them apart, for example *Podcast editor · Small phone*.
- XWZ086 puts app names in the samples' prompts. Decide once whether Recent says the label (*Podcast editor*) or the app's name.
- The same name shows in the top bar's dropdown.

## Where
*Recent* and *The project's name* in `spec/behavior.md`; `recentLabels` and `renderRecent` in `src/packages/web/src/menu.ts`; `/api/apps`.

## Thread
- 2026-12-27 Claude: resolved. The model names the project with its first screen; samples have their label. Live 2026-12-27: an own idea became Tool Patch.
- 2026-12-27 Zeljko: picked A (The model names the project), in chat. No code yet.
- 2026-12-27 Claude: filed from Zel's feedback on the live site: "I think it is confusing to name the project after the first screen."
