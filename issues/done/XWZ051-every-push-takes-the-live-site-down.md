---
type: bug
status: done
priority: high
created: 2026-12-22
closed: 2026-12-22
---
# XWZ051 Every push takes the live site down for a moment

Each push to `main` restarts the live site, also when it changes only an issue file. While it restarts, visitors wait on a blank page.

## Seen on 2026-12-22

- Two pushes of issue files, at 15:43:27 and 15:43:38, each started a deploy.
- Requests to the live site made just after them hung: 13 of 15 got no answer in 12 to 15 seconds, the front page too. Two in between were answered, which fits two restarts.
- The new server started at 15:44:15. From 15:44:41 on, 28 of 28 requests were answered in about 0.1 to 0.2 seconds.
- Railway lists at least 15 deploys between 14:45 and 15:43 that day. 14 of those 15 pushes changed only issue files, the other one only documents.

## Likely cause

The data is on a Railway volume, and only one server can hold it, so the old one stops before the new one starts. That part is from how Railway works, not tested here.

## Fix

Deploy only when something the site uses has changed. In a `railway.json` at the root:

```json
{ "build": { "watchPatterns": ["src/**", "recordings/**", "tour/**", "Dockerfile", ".dockerignore", "railway.json"] } }
```

Check the setting's name in Railway's docs first. Restarts for real changes stay; they are rare and short.

## Done means

- A push of only an issue file starts no deploy; a push that changes `src/` does.
- `README.md` says which folders deploy.

## Thread
- 2026-12-22 Claude: resolved. railway.json lists what deploys. Tested: a push of only an issue file was SKIPPED, 21 of 21 requests answered; the push with railway.json deployed.
- 2026-12-22 Claude: found while checking the privacy page. Until it was fixed, issue files were held back and pushed together.
