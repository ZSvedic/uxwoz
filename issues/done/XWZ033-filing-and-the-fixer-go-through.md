---
type: feature
status: done
priority: mid
created: 2026-12-15
closed: 2026-12-15
---
# XWZ033 Filing and the fixer go through OpenRouter; the OpenAI client stays for ultrafast

Filing and the fixer (GPT-6.1 Terra) called OpenAI directly, so the app needed two keys and worked
out filing's cost from a price table. Zel on 15 December: move them to OpenRouter. One key, one
bill, the real billed cost. The OpenAI client stays in `providers.ts` as an archive, with a note
that it is only for an ultrafast model to be added later.

## Thread
- 2026-12-15 Claude: resolved. Filing and the fixer go through OpenRouter; the OpenAI client is kept for a future ultrafast model. The privacy page's sentence is left for Zel.
- 2026-12-15 Claude: filed after Zel said "move"; a builder is on it.
- 2026-12-15 Claude (builder): Terra's background entry goes through OpenRouter; the OpenAI client kept, unused, with a test (cut-off.test.ts). cassettes/server.json needs `bun run test:record`.
