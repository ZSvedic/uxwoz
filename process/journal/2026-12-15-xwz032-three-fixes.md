# XWZ032 and XWZ033: three fixes from the ten-defects review, and filing through OpenRouter: on main, not pushed

## Overview

On 15 December you approved three fixes and asked for them as written in
`process/plans/2026-12-15-xwz031-ten-defects.md`. That file was not in the repository, so they were
built from your message. Later you said "move" to filing through OpenRouter. Both are on main in
the cloud session, not pushed and not live.

- **XWZ032, fix 1**: a part saved as a component keeps no current mark. Its marked item becomes a
  link to the mock it came from (`currentAsLink` in `frame.ts`), for filing and for Home.
- **XWZ032, fix 2**: `glued`, its call in the frame's script and its tests are deleted.
- **XWZ032, fix 3**: Home writes each rule as `<meta name="rule" content="id: text">`.
  `screenRules` reads them as the idea is read. `readReply` and `headRules` are deleted.
- **XWZ033**: filing and the fixer call Terra through OpenRouter. The app needs only
  `OPENROUTER_API_KEY`. The OpenAI client stays in `providers.ts` with a note: only for an ultrafast
  model to be added later. A visit's cost is the billed one, so its line lost the `~`.
- **Re-recorded**: `cassettes/server.json` and all 28 files in `recordings/`. Every Home picked 4
  or 5 rules. It cost $0.85; the OpenRouter credit was $8.00 after.
- **Checks**: `bun run check` green (553 tests, the typecheck), `starters:check` PASS (228
  designs), `touch:check` PASS, a look at the demo.

## Open, for Zel

1. **The privacy page** still says "OpenAI, directly and through OpenRouter". Nothing calls OpenAI
   directly now. It is your approved sentence, so it was left.
2. **Home's rule tags stay in Home's code**, as the idea's tag does. A rule later changed in Rules
   still stands in Home's code that later mocks and the export get.
3. **Any item marked current becomes a link** when its part is saved: a calendar's today cell too.

## Log

- The cloud machine has no Chrome at the Mac path the scripts name. A wrapper outside the
  repository pointed them at its Chromium; the scripts are unchanged.
- `test:record` also re-recorded `generate-screen.json`, where Google refused Gemini through
  OpenRouter ("account flagged"). That file's old recording still matched, so it was kept.
- Two builders and a critic for XWZ032, one builder and a critic for XWZ033. The critics found
  nothing blocking; their notes are the three points above and the visit line's `~`.
