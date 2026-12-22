---
type: bug
status: todo
priority: low
created: 2026-12-22
---
# XWZ052 On a local copy the Privacy link opens Not found

Run the app on your own machine, open the menu, press **Privacy**: the page says *Not found*. On the live site it works.

## Cause

The server adds `/privacy` together with sign-up and the admin's page, only in public mode (`publicRoutes` in `server.ts`). The menu shows the link always (`index.html`).

## Fix

Hide the link when the app is not in public mode. The page tells visitors what the public site keeps about them: emails, credit, scrambled addresses. A local copy keeps none of that, so the page would be wrong there.

## Done means

A test: no Privacy link on a local copy; on a public one it is there and opens the page. The menu's line in `spec/behavior.md` says so.

## Thread
- 2026-12-22 Zel: why does a local copy have no privacy page?
- 2026-12-22 Claude: checked on the demo: the link shows, the page is a 404.
