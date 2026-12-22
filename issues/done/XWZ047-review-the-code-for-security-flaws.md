---
type: bug
status: done
priority: high
created: 2026-12-22
closed: 2026-12-22
---
# XWZ047 Review the code for security flaws

A white-box security review: a strong model reads the source for vulnerabilities and reports them. Do not fix them in this pass. No model refuses to review code, so this can start now, unlike the live pen test ([XWZ040](XWZ040-pen-test-the-live-site.md)). Split from the old XWZ040 on 2026-12-22.

## Where to look

- **The gate** (`web/src/public.ts`, `people.ts`): roles, the meter, one-at-a-time, caps, codes. Can a role do more than it should? Can the meter be fooled in code (address header, session reset)?
- **Share links** (`share.ts`): `guard` on every route, token making and checking, an edit link's budget and scope. Does a view or comment token reach a changing route?
- **Sign-in and the owner** (`account.ts`, `admin.ts`): the email-code flow, the owner cookie and how it is scoped, `/api/admin`.
- **Injection**: where a project's words, rules or a mock's HTML reach the player or the owner's screen without escaping; the LLM prompt path.
- **Secrets and config**: keys in responses or logs, `.env` handling, error messages that leak internals, CORS and headers in `server.ts`.

## How to run it

A strong model, the whole `src/` tree, with `spec/public.md` and `spec/code-contract.md` for what each route is meant to allow. Report each finding with: file and line, what is wrong, how it is reached, severity, and the fix to make later. Share findings with XWZ040 both ways.

**This repo is public, so no finding goes into an issue, a commit or a push before its fix is live.** The table goes to `temp/security-review.md`, which Git ignores. Here goes only how many were found, by severity.

## Thread
- 2026-12-22 Claude: resolved. The review found 0 critical, 2 high, 3 medium and 7 low. Both high ones and four others are fixed and live; Zel chose to leave the other six.
- 2026-12-22 Claude: reviewed. Zel picked which findings to fix; the fixes are being built.
- 2026-12-22 Claude: corrected: findings stay out of the public repo until they are fixed.
- 2026-12-22 Zel: split off as the code-review half; it can run now, so it goes to Todo.
