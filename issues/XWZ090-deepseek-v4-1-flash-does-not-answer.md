---
type: bug
status: todo
priority: low
created: 2026-12-27
---
# XWZ090 DeepSeek V4.1 Flash does not answer

A mock drawn with DeepSeek V4.1 Flash fails: OpenRouter answers 404. We allow one host only, `nebius/fp4`, and OpenRouter now lists that host as `nebius/fp8`.

Only the owner sees it: DeepSeek is not one of the public's three models.

## Fix, one of two
- Allow `nebius/fp8` in `src/packages/core/src/models.ts`, after a few live calls: quality, time and price may differ from what was measured.
- Or retire the model.

Until then `bun run test:record` fails at this model and writes the 404 into `cassettes/generate-screen.json`; put the old file back after.

## Thread
- 2026-12-27 Claude: filed. Found by a builder while recording the tests for XWZ088.
