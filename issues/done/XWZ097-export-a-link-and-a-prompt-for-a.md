---
type: feature
status: done
priority: high
created: 2026-12-27
closed: 2026-12-27
---
# XWZ097 Export: a link and a prompt for a coding agent

**Export project…** gets a second way out. Today it downloads a zip, which a person must unpack and put where their agent can read it. The new way: copy a short prompt, paste it into Codex, Claude Code, Antigravity or any other coding agent, and the agent reads the project from a temporary link.

## What the user sees

The menu's **Export project…** opens a page in the menu panel, like Share:

1. **Copy a prompt for your coding agent.** *Paste it into Codex, Claude Code, Antigravity or another agent. It reads your project from a link that works for 7 days.* The prompt shows in a box, with **Copy prompt**.
2. **Download a zip.** *The same project as files, to keep or to send.* As today.

## The prompt

Short, and it describes rather than prescribes:

```text
Build the app designed in this handout: <link>

It is a clickable mock of "<name>": every screen as HTML, where each control leads, and the rules all screens follow. The look is only a sketch, so choose a real one. Before you start, ask me about anything the handout leaves open.

The link works until 3 January 2027.
```

## The handout page

- One plain page at `/h/<token>` that a person and an agent can both read: the sentence, the size, the rules, the tree of screens with what leads to each, what is not drawn yet, and what is the spec and what is not. Links to each screen's HTML and to the zip.
- Each screen's HTML is light: its styles are a link, not 90 KB inside every page, so an agent does not pay to read them.
- It needs no sign-in, no cookie and no script. Search engines are told to stay out.
- **It goes after 7 days.** The page then says so, and how to get a new link. It also goes with the project, Start over and the account. Copying again gives the same link, with 7 new days.
- It shows the project as it is when read, so a mock corrected meanwhile is right for the agent too.
- **Safety:** the mocks are written by a model, and may hold scripts. On our own address they must run cut off from the site (a sandbox), so none can act as the person who opens it.

Who may use it: the same people as the zip (register first; the tour has none).

## Done means

- [x] Both ways work on a phone and a laptop.
- [x] A coding agent with no knowledge of UXWoz, given only the prompt, builds the app's first screens from the link.
- [x] An expired link and one of a deleted project show nothing of the project.
- [x] The privacy page says that the link exists and when it goes.

## Thread
- 2026-12-27 Claude: resolved. live: Export offers a prompt with a 7-day link, or the zip. An agent with only the prompt built three working screens. A link ends early only when the project is deleted; opening Export renews the 7 days.
- 2026-12-27 Claude: filed and started. My choices: 7 days, the project as it is now rather than a frozen copy.
- 2026-12-27 Zel: Export should have two options: the zip as now, and a handout page on a temporary link with a prompt to paste into any coding agent. The prompt concise and descriptive, not long and prescriptive.
