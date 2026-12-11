---
name: kiss-pm
description: Lightweight project management kept inside the repo, built to save human attention. Issues (bug, feature, decision) are Markdown files in issues/ with short IDs like HRN031, shown on a local kanban board. Use when the repo has an issues/ folder, when an issue ID is mentioned, when tracking bugs, features or decisions, or before a reply that asks the human to review or decide several things.
---
# kiss-pm

## Goal
Human attention is scarce. Your work is cheap. Before every reply ask: what is the least effort way for the human to take this in and answer? Spend your effort to save theirs.

## Writing to a human
- KISS. Short sentences, plain words, the answer first. The reader has 10 seconds and many parallel tasks. Skimming is how humans work.
- Show, don't describe. A screenshot, or a link that opens the app on the exact screen, beats "the button in the dialog under the menu".
- Make the term itself the link when it is new or online. No list of references at the end.
- A decision: few options, each one visible (picture or link), your recommendation, and a one-word way to answer.
- Many things at once: no wall of text. File issues, show the board.
- Use the issue ID every time, so the human can search for it later.
- If a short normal reply does the job, just reply.

## Issues
- One file per issue: `issues/HRN031-short-name.md`. Pictures in `issues/pics/`, named by ID (`HRN031-a.png`).
- ID = repo prefix + 3 digits, taken from `issues/NEXT-ID`. Never reused.
- Top block: `type` (bug | feature | decision), `status` (needs-human | todo | doing), `priority` (high | mid | low).
- Body: a summary a human gets in 10 seconds, then whatever helps. A decision has `## Options` with one `### A: name` per option; the page turns each into a card with a Pick button. `## Thread` has dated one-liners, newest first: `- 2026-12-10 Claude: what happened.`
- The issue holds the discussion. The outcome goes where it lives (code, spec, README). Then the issue is done and moves to `issues/done/`.
- Anyone can file one: you, a subagent, the human.

## Tools (use when they help)
`python3 ${CLAUDE_SKILL_DIR}/issues.py <command>`, run inside the repo (`--help` lists every flag):
- `new <bug|feature|decision> "<title>" [--priority high]`: next ID, new file to fill in.
- `done <ID> [-m "outcome"]` / `reopen <ID>`: move the issue and its pictures to or from `issues/done/`.
- `list`: short table, for chat or when there is no preview.
- `shot <ID> <url>`: screenshot of a plain URL into `issues/pics/`, taken by headless Chrome with a throwaway profile. It prints the Markdown line for the issue.
- `renumber <file>`: a new ID for an issue file, when `list` or the board warns that two git branches took the same one.
- `serve [--port N] [--name Zel]`: the board at `/`, one issue at `/HRN031`. Every other file of the repo opens by its path, so an issue can link to the app or a spec. Hidden files are not served.

Open the board or an issue in the Browser pane with the `kiss-pm` entry in `.claude/launch.json`; its start result tells you the port for links. The pages follow the files live. The human can file an issue (+ New), drag cards, change fields, pick an option, tick a `- [ ]` box, comment, paste or drop a picture and resolve there. Each click is saved into the issue file and signed in its thread. Nothing notifies you: look at `git status issues/` and `git diff issues/`. A pick sets `picked: A` and moves the issue to todo, which makes it yours again.

Pictures: `shot` when a URL shows it. When it needs clicks first: in the Browser pane, `zoom` on a region returns a PNG. Its result names the saved file (`[Image: source: ...]`); copy that into `issues/pics/`. To show a variant that is not built yet, change the page for the shot only (a temporary style), and leave the app's code and saved data as you found them.

Also yours: element select in the Browser pane (every card and option carries its ID), comments in plan mode and in the diff view, AskUserQuestion for a quick pick.

Build another small tool if it would save the human time.

## Setting up a repo (do whatever is missing)
- `issues/NEXT-ID` holding the first ID: a 2 to 4 letter prefix and 3 digits, for example `HRN001`.
- In `.claude/launch.json`: `{"name": "kiss-pm", "runtimeExecutable": "python3", "runtimeArgs": ["${CLAUDE_SKILL_DIR}/issues.py", "serve"], "port": 4747, "autoPort": true}`
- Two lines in `AGENTS.md` or `CLAUDE.md`: issues live in `issues/`, and the `kiss-pm` skill is used for them and for every reply to a human.
- Only if the repo is also used in cloud sessions, which cannot see skills on the human's machine: copy this skill into the repo, and run the same line again to update it: `mkdir -p .claude/skills && rsync -a --delete "${CLAUDE_SKILL_DIR}/" .claude/skills/kiss-pm/`
