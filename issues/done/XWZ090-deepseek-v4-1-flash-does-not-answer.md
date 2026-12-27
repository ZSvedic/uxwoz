---
type: decision
status: done
priority: low
created: 2026-12-27
picked: B
closed: 2026-12-27
---
# XWZ090 DeepSeek V4.1 Flash does not answer

A mock drawn with DeepSeek V4.1 Flash fails: OpenRouter answers 404. We allow one host only, Nebius, and on 2026-12-27 OpenRouter's public list for this model has no Nebius any more.

Only the owner sees it: DeepSeek is not one of the public's three models.

## Options

### A: Retire the model
It leaves the list. Old mocks made with it keep its name. **My pick:** nobody but the owner can choose it, and in our own measure it was a second slower than Terra (7.2 s to 6.2 s).

### B: Another host
For example DeepInfra (fp8, $0.14 and $0.42 per million tokens). It needs a timing run first, about 24 live mocks, and the prompts then go to a host you have not chosen before.

Until then `bun run test:record` fails at this model and writes the 404 into `cassettes/generate-screen.json`; put the old file back after.

## Thread
- 2026-12-27 Claude: resolved. live: DeepSeek runs on Fireworks, Together or Baseten, the next when one refuses. 64 timed mocks, none failed.
- 2026-12-27 Zeljko: picked B (Another host).
- 2026-12-27 Claude: looked again: Nebius is gone from the list, so it is your choice, not a one-word fix.
- 2026-12-27 Claude: filed. Found by a builder while recording the tests for XWZ088.
