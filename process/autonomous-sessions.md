# Autonomous sessions

How Claude works on UXWoz for an hour or more while Zel, its owner, is away. The prompt gives the goal; this
page says what Claude may decide, what waits for Zel, and how the session ends. What the product should be
is in [the product brief](uxwoz-product-brief.md): read it first.

Zel starts one like this. The goal is the only part that changes:

```
ultracode: <the goal, and what "done" means if it is special>
Follow process/uxwoz-product-brief.md and process/autonomous-sessions.md. I am away: do not wait for me.
```

This page applies only when the prompt names it. Then it wins over [AGENTS.md](../AGENTS.md) where they
differ, and the prompt wins over both. [How a request is built](../AGENTS.md#how-a-request-is-built)
still holds: builders in worktrees, a critic on every diff that is not small.

## The session, step by step

1. Make the branch and its folder (*Setting up*).
2. **Round one.** Find the faults, by testers when the goal is about people using the app. File them, fix those that are
   Claude's, then make the prompt changes, all together.
3. **Round two.** Fresh testers check the fixes. Fix only what blocks *done*. There is no round three.
4. Record the examples again, once, if they need it.
5. Last checks, then the report.

**Done**, when the prompt does not say: a new visitor gets from an idea to a shared mock without getting
stuck, and nothing known is broken. New ideas and matters of taste go into one low-priority issue named
*Later*. There are always more of them, so finding one is no reason to go on.

## Who decides

| Claude decides alone | Zel decides |
|---|---|
| Something is broken, or does nothing when pressed | Adding, removing or rearranging what a person can do |
| A message is missing or unclear, or an error is in developer words | The tour's story, the first page's promise, the app's own names for things |
| Parts overlap, touch, or are cut off | Colours, fonts, spacing, motion, sounds, the logo |
| The layout breaks at some window size | How the canvas moves and zooms, and the size a mock is shown at |
| Typos, and wrong facts in texts and docs | The privacy page, and any other promise to people |
| A real security hole with a small fix | Money: free credit, limits, how prices are shown, the default model, a paid service |
| Small, obvious prompt changes (below) | Large prompt changes (below) |
| Recording the examples again, once, at the end | People's data: deleting it, or changing how it is stored |
| How the code is built, and removing dead code | Settings outside the repo (Railway, the domain, mail, Umami), and anything sent to people |

- **On both sides?** A fault is Claude's as long as the cure keeps the look and the way the app works. If
  the cure is a new look or a new way, it is Zel's. **Still unsure?** It is Zel's.
- **Already decided?** Search `issues/done/` and `process/journal/` before filing. What Zel settled is not
  raised again without a new fact. Testers will raise these: model names and prices in view (XWZ018), numbers that
  differ between two mocks (XWZ060), a list where only the first row opens a mock (XWZ041).
- **A decision does not stop the session.** File it as a `decision` with status `needs-human`: two or three
  options, a picture of each where it can be seen, one recommendation. Go on with the rest.

## Changing a prompt

This is about what the models are told: [spec/prompt-screen.md](../spec/prompt-screen.md) and its copy in the code.

- **Small, so Claude may:** a sentence or two added, cut or reworded, to cure a fault seen more than
  once. It states a goal or a fact, and serves no single app or screen size.
- **Large, so Zel decides:** a rewrite or a new section; a change in what a request gives the model or what the
  app reads from its reply; a change to what a mock is, what in it can be clicked, or when two buttons
  share a mock.
- **Try it first** on a few live calls, before and after. Look also at what the sentence was not
  about: on 2026-12-11 one line against unasked features made Homes lose their links.
- **Two tries at most.** If they do not cure it, take the change back and file what was seen.

When all the wording is settled, run `bun run test:record` once. The tests fail without it.

## Recording the examples again

Once, as the last change, and only if they need it: a prompt change would show in the examples, or an
example has a fault that drawing it again cures. All 28 files cost about $2.

1. Run `bun run starters:record <id>` for each example that needs it, all at once, one process each.
2. Run `bun run starters:check`. Then take a full-length picture of every new mock in headless Chrome (a small script
   on top of `mock-check.ts`), and have one subagent per file review them with the brief in
   [XWZ042](../issues/done/XWZ042-re-record-the-examples-and-have-a.md), leaving out its stops for Zel.
3. Look yourself at each mock they fail, since about half were fine last time, and at one sheet of all
   the pictures, since they missed two broken mocks.
4. Record a failed file again with `--device <size>`; without it all four sizes are replaced. If a fault comes back, look for
   its cause in our own style sheet. After three tries bring the old file back from Git and say so.

## Setting up

- **A branch, never `main`.** A push to `main` that touches the app changes the live site. Unless the
  session already has a worktree, run this from the repo's root:

  ```bash
  git worktree add .claude/worktrees/<goal> -b auto/<date>-<goal> main
  cd .claude/worktrees/<goal> && ln -s ../../../.env .env && cd src && bun install --frozen-lockfile
  ```

  Without the link to `.env` there is no model key: drawing fails, and `test:record` can overwrite the
  recorded replies with nothing.
- **Start every server by hand in that folder**: the app, the demo and the board. A launch entry started by name
  from the main folder shows `main`. Take the command from `.claude/launch.json`. For the board it is
  `python3 .claude/skills/kiss-pm/issues.py serve --port 4748`. Restart the app after each merge.
- **One commit per issue**, its ID in the first line, so Zel can drop one and keep the rest: squash a builder's
  branch when merging it. The prompt changes share one commit with the tests' new replies, and the examples have their own.
- **Push the branch** so nothing is lost, and open no pull request. **A security fix is not pushed**: the repo is public,
  and the fix would show the hole while the live site still has it. Keep it on a local branch, file no
  issue, and name it first in the report. In a cloud session, only report it.
- **Money:** at most $5 of live model calls, unless the prompt says otherwise.
- **The live site:** open it only to check what cannot be seen on this machine. Send no testers there and
  draw nothing: its visits are counted and its credit is real.
- **Keep the Mac awake** with `mcp__ccd_host__request_keep_awake`. A closed lid still sleeps, and sleep
  stops every agent.

## Testers

Testers are subagents who use the app as a certain person would. They report; they change nothing.

- **Give each a person and an errand**, and nothing about how the app works. For a release: a developer
  friend, a friend who does not code, a Hacker News reader, a designer, someone on a phone, a customer who was sent a
  share link.
- **Ask each** what they tried, where they got stuck, what they liked, a score out of 10 and whether they would
  use it. The score is for Zel to read. Do not work towards it.
- **Use the public app** (`uxwoz-public` in the launch file, port 3200), each tester at a host of their own such as
  `anna.localhost:3200`, so each is a new visitor. A share link needs its host changed the same way.
- **Before they start**, open `localhost:3200/?owner=letmein`, then `/admin`, and raise the new accounts per address to
  20: all testers count as one network. Sign-in codes are in the server's log; tell them where.
- **A report is a lead.** See the fault yourself before filing it. Some come from the browser pane: white frames in a
  tab at the back, no downloads, no pinch.
- **They cannot judge** real fingers, voice, a real phone, or whether a thing is worth making. In November they found 2
  of the 7 things Zel found. Put those in the report for Zel to try.

## The report

Before it: `bun run check` is green, `touch:check` too if touch or zoom changed, and Claude has looked at each
fix at the exact spot where the fault was. The report is short and in plain words, for someone who was away:

1. Is it ready, yes or no, and why.
2. What Zel must decide: each with its issue ID and the recommendation, and the board's link.
3. What Claude decided alone that Zel might see differently, a line each with its commit, and every prompt
   sentence that changed.
4. What to try by hand, as clicks, with links to the app running from the branch.
5. What was not checked, and what it cost.

It ends by asking whether to merge. After Zel's answers there may be one more round, for those answers only.
