---
type: feature
status: done
priority: low
created: 2026-12-28
closed: 2026-12-28
---
# XWZ103 Admin page: clearer words, a tidier People table

Some words on `/admin` are hard to understand, and the *People* table is too wide.

## 1. The Live designs switch

The switch *Live designs: Open / Starters only* does not say what it does. Rename its buttons:

| Now | New |
|---|---|
| Open | **Everybody** |
| Starters only | **Examples only** |

**What it does:** *Everybody* lets the public draw new mocks, which costs money. *Examples only* stops that: the public can then open only the seven recorded examples and the tour, for free. The owner can always draw.

## 2. "Address" means IP address

Three rows in *Caps and allowances* say *address*, which could be an email or a street. Write *IP address*:

| Now | New |
|---|---|
| Visitors' spend per address a day ($) | Visitors' spend per **IP address** a day ($) |
| New visitors per address a day | New visitors per **IP address** a day |
| New accounts per address a day | New accounts per **IP address** a day |

The line at the bottom too: *Your **IP address** as the server sees it*.

## 3. Column names in *Steps by day*

Zel goes through them one by one; only the names below are agreed.

| Now | New |
|---|---|
| Day | **Date** |
| Finished the tour | **Tour finished** |
| Picked a starter | **Example opened** |
| Clicked on from a mock | **Mock clicked** |
| Asked for a code, Verified | One column: **Registered** |

*Registered* shows what *Verified* counts: the right code was entered for a new account. Asking for a code leaves the table only; it is still counted, and Umami has it as `ask-code`.

## 4. Requests

Rename the heading to **Requests for more credit**. *No requests.* stays.

## 5. The People table

| What | Now | New |
|---|---|---|
| First column's name | Who | **Visitor** |
| A long email | Makes the column very wide | **Wraps**, also in the middle of a word |
| Dates | Dec 27, 2026, 5:59 PM | **2026-12-27 17:59** |
| Spent | $0.006 (7 mocks) of $0.10 (about 12 mocks) | **$0.006 (7 mocks) of $0.10**. The 7 is counted, the 12 was a guess |
| Give more | A wide box, *Give* under it | **A narrow box, *Give* right beside it** |
| Block, Delete | Two buttons in each row | **Behind a ⋯ menu** in the row |

## For the builder

- In parts 1 to 4 only words change. The stored values stay `open` and `starters`.
- The buttons are in `admin.html`; what the page says after a press is in `admin.ts` (*Live designs are open.* could be *Everybody can draw now.*).
- The same page also says *The starters were recorded with today's prompt.* (`admin-page.ts`): *examples* there too.
- The address rows are in `admin-page.ts`. `AGENTS.md` names one of them (*New accounts per address*): correct it there too.
- The *Requests* table has the same *Who* and *Spent* columns, made by the same code: change them there too, so both tables read alike.
- Dates stay in the browser's own time zone, with a 24-hour clock whatever its language (`when` in `admin-page.ts`).
- An email has no spaces, so it needs `overflow-wrap: anywhere`.
- The ⋯ menu: the table sits in a box that scrolls (`.scroll`), which must not cut the menu off, in the last row either. It opens and closes by keyboard, Escape too. *Delete* still asks first. A blocked person's row says *Unblock*.
- No real person's email in the tests, the spec or a picture here: this repo is public.
- The stored steps keep their names (`picked`, `asked`, `verified`).
- Correct the sentences in `spec/behavior.md` and `spec/public.md` that name the switch and the columns.

## Thread
- 2026-12-28 Claude: resolved. The admin page has the new words, and a narrower People table with a ⋯ menu for Block and Delete.
- 2026-12-28 Zel: Requests becomes Requests for more credit, No requests is good. In People: no guess in Spent, Visitor for Who and let it wrap, shorter dates, a narrower Give more with Give beside it, Block and Delete behind three dots.
- 2026-12-28 Zel: Clicked on from a mock is too long, maybe Mock click. Asked for a code and Verified should be Registered.
- 2026-12-28 Zel: the top row of Steps by day needs better names. Day is Date; more to come.
- 2026-12-28 Zel: the three rows that say address should say IP address.
- 2026-12-28 Claude: filed. Zel said both names on a voice call, going through the admin page.
- 2026-12-28 Zel: the names are not clear. Everybody, or Examples only.
