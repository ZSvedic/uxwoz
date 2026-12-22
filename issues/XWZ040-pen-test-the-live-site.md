---
type: bug
status: todo
priority: high
created: 2026-12-22
---
# XWZ040 Pen-test the live site

A security penetration test of the live site (https://app.uxwoz.com), run as a longer task with a strong model. Find and report vulnerabilities; do not fix them in this pass. Zel owns and operates the site, so this is an authorized test of his own property.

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

A strong model (Opus), a longer run, in its own session. Start from `spec/public.md` (the gate) and `spec/code-contract.md` (the HTTP API), then probe the live site. Report each finding with: what, how to reproduce, severity, and the fix to make later. One table in this thread. File separate issues only for the high-severity ones.

## Thread
- 2026-12-22 Claude: filed at Zel's request during live testing. Findings go here; fixes are a later pass.
