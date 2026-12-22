---
type: bug
status: needs-human
priority: high
created: 2026-12-22
---
# XWZ040 Pen-test the live site

**Needs Zel.** This half is the one a model may refuse. Zel runs it: open the public repo with OpenAI Codex and drive it with Astra 6.3, as an outside attacker who also has the source.

The white-box code review is [XWZ047](XWZ047-review-the-code-for-security-flaws.md), which can start now. Split from the old XWZ040 on 2026-12-22.

A black-box penetration test of the live site (https://app.uxwoz.com). Find and report vulnerabilities; do not fix them in this pass. Zel owns and operates the site, so this is an authorized test of his own property.

## Scope

- **In scope:** app.uxwoz.com and its API, the public-mode gate (roles, the meter, one-at-a-time), sign-in and the email codes, share/view/comment/edit links and their tokens, the admin routes and the owner cookie, export, the LLM prompt path (injection through a project's words).
- **Out of scope:** the third-party services the site leans on (Railway, Resend, OpenRouter, OpenAI). Note their exposure, do not attack them.
- **No destruction.** Read and probe; do not delete other people's data, run a denial-of-service, or spend the OpenRouter balance in volume. A test account and test data only.

## What to look for

- Access control: can a view or comment link reach an edit route? Can a visitor act as a user or owner? Is the owner cookie forgeable, and is it host-scoped as intended?
- Token strength: are share tokens guessable or brute-forceable? Rate limits?
- The meter and money: can a visitor get past the free-credit cap (new session, address spoofing, cache tricks)? Can `/api/admin` grant credit without the owner?
- Injection: XSS through a project's name, rules or a mock's HTML into the player; prompt injection that makes a model leak the system prompt or run up cost.
- The usual: headers, CORS, secrets in responses, error messages that leak internals.

## How to run it

Zel, with OpenAI Codex on the public repo and Astra 6.3. Probe the live site as an outsider. Report each finding with: what, how to reproduce, severity, and the fix to make later. The table goes to `temp/pen-test.md`, which Git ignores: this repo is public, so no finding goes into an issue, a commit or a push before its fix is live. Here goes only how many were found, by severity. Share findings with XWZ047 both ways: a gap the review spots tells the attacker where to push, and the reverse.

## Thread
- 2026-12-22 Claude: corrected: findings stay out of the public repo until they are fixed.
- 2026-12-22 Zel: split off as the pen-test half; Zel runs it with Codex and Astra 6.3, so it waits in Needs you.
- 2026-12-22 Claude: filed at Zel's request during live testing. Fixes are a later pass.
