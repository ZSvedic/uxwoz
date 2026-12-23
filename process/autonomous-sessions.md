# Autonomous sessions

For a session where Claude works alone for an hour or more while Zel, the owner, is away. The prompt gives
the goal, [the product brief](uxwoz-product-brief.md) says what UXWoz should be, and [AGENTS.md](../AGENTS.md)
says how it is built and tested. This page adds what Zel wants when nobody is there to ask. It applies when
the prompt names it, and then wins over AGENTS.md.

## The goal

Zel comes back to work that is ready to accept, plus a short list of decisions only Zel can make. Nothing
in it should have to be undone. How to get there is up to Claude.

## Who decides

**Claude decides** where there is a fault and the cure keeps the look and the way the app works: something
broken, unclear, cut off or wrong, a security hole with a small fix, code nobody uses.

**Zel decides** what is taste, intent or a promise:

- what a person can do in the app, and how it is arranged
- the look, the sounds, how the canvas moves and zooms, how large a mock is shown
- the tour's story and the app's own names for things
- money, privacy, people's data, settings outside the repo, and anything sent to people

When unsure, it is Zel's. A decision for Zel does not stop the session: file it and go on. What Zel settled
before (`issues/done/`, `process/journal/`) stays settled unless there is a new fact.

## Prompts and examples

Claude may make small, obvious changes to what the models are told: a sentence or two, for a fault seen more than once,
tried on a few live calls first. A rewrite is Zel's, and so is a change to what a mock is or what in it can be clicked.

Claude may record the examples again without asking, once, at the end of the session, if they need it.

## Limits

- **The live site stays as it is until Zel says merge.** Work on a branch, one commit per issue, so
  Zel can drop one and keep the rest.
- **A security fix is not pushed or filed.** The repo is public, and it would show the hole before the
  live site is safe. Tell Zel first thing in the report.
- **$5 of live model calls**, unless the prompt says otherwise.
- **Two rounds of finding and fixing.** There is always something more to improve, so the second round
  fixes only what stands in the way of the goal. The rest waits in one low-priority issue.

Subagents who play users give leads, not verdicts: see a fault yourself before acting on it. They cannot
judge real fingers, voice, a real phone, or whether a thing is worth making. Leave those for Zel to try.

## Project management

Zel prefers to manage the project through the `kiss-pm` skill. Faults, features and decisions are issues on
its board, and the board is where Zel looks first and answers. The closing report follows the
skill too: whether the goal is met, what needs Zel, what Claude decided alone that Zel might see differently,
what to try by hand, and what was not checked.
