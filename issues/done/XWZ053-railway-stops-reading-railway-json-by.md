---
type: bug
status: done
priority: high
created: 2026-12-22
closed: 2026-12-22
---
# XWZ053 Railway stops reading railway.json by 2027-01-01

`railway.json` keeps pushes of issues from restarting the live site ([XWZ051](done/XWZ051-every-push-takes-the-live-site-down.md)). It works, but Railway is retiring that file. Its [docs](https://docs.railway.com/reference/config-as-code) say it is read until 2027-01-01; its command line tool says until 2026-12-01.

After that, every push would probably restart the site again.

## Fix (recommended)

Put the same list into the service's own settings at Railway (*Watch Paths*), then delete `railway.json`. It is one list, set once. It changes the live service's settings, so it needs Zel's yes, and may restart the site once.

The other way is Railway's new file, `.railway/railway.ts`. It describes the whole project, with the disk and the variables, and adds a package. Too much for one list.

## Done means

`railway.json` is gone; a push of only an issue file is SKIPPED; a push that changes the app deploys; `README.md` and `AGENTS.md` say where the list is.

## Thread
- 2026-12-22 Claude: resolved. live and checked: two pushes without app changes were SKIPPED, the push of XWZ058 deployed, and Railway builds and starts the app as before.
- 2026-12-22 Claude: Zel approved. The list is in Watch Paths at Railway, read back and equal; nothing else there changed. railway.json is deleted.
- 2026-12-22 Claude: found right after XWZ051, from a warning in Railway's tool.
