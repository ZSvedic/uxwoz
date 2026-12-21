# Writing style

Conventions for every markdown file in this repo: specs, READMEs, journal entries, prompts.

## Write like you speak
- Active voice. *"The server streams the screen,"* not *"the screen is streamed by the server."*
- Short concrete words. *"While a request is running"* beats *"in flight."* *"Half-succeeds"* beats *"resolves with partial application."* *"Cancel a running request"* beats *"the only legal concurrent operation is the surface-specific cancel signal."*
- Direct subject-verb-object. Skip noun stacks like *"the canvas card frame height report handler."*
- Cut metaphors that don't earn their keep. No *"in flight,"* *"resolves cleanly,"* *"side channel,"* *"facade,"* *"surface,"* *"primitive,"* *"emits,"* unless the precise meaning matters and a plain word can't carry it.
- Read each paragraph out loud. If it sounds like a press release or a CEO email, rewrite it.

## Four things that make writing read as machine-written

Readers now spot generated prose by its habits, and these four are the ones
they spot first. They apply to everything we ship (UI copy, docs) at
least as hard as to specs, and to code comments too. They bind what you write
from now on; `process/journal/` keeps its originals, because those are records
of what was said at the time.

1. **No em dashes.** Every one of them is a colon, a comma, a full stop or a
   pair of brackets wearing a costume. Pick the one you meant. If you cannot
   tell which, the sentence is doing too much: split it.
2. **No negative parallelism.** *"It's not a spreadsheet, it's a conversation"*,
   *"not just fast, but accurate"*, *"no setup, no server, just a key"*. The
   shape sells rather than says. Write the positive half and stop: *"It's a
   conversation."* A plain contrast (*"the current card is live, the others
   are previews"*) is not this, and is fine.
3. **No inflated vocabulary.** No *delve*, *tapestry*, *realm*, *landscape*,
   *testament to*, *leverage*, *seamless*, *robust*, *pivotal*, *cutting-edge*,
   *game-changer*, *harness* (the verb), *unlock*, *empower*, *elevate*,
   *crucial*, *vital*, *myriad*. Every one has a shorter word that says more:
   *use* for *leverage*, *important* for *crucial*, *area* for *landscape*.
4. **No filler transitions or throat-clearing.** No *"it's worth noting"*,
   *"it's important to note"*, *"at its core"*, *"in today's fast-paced
   world"*, *"let's dive in"*, *"in conclusion"*. If the note is worth making,
   make it; the words in front of it say nothing.

Two habits we do not police: the rule of three (*"loads, transforms, saves"*
is often just the truth), and starting a sentence with *and* or *but*.

Some em dashes stay, and a sweep must skip them: model-facing text, whose bytes
are hashed into every cassette key (`spec/prompt-screen.md` and its copy in
`src/packages/core/src/prompt.ts`, the benchmark prompts); recorded data
(`cassettes/`, `benchmarks/data/`); a lone `—` in a table cell or UI slot, which
means *no value*; and the records above.

## Picture before details
- Open every section with the simple sentence a reader needs to follow the rest. Component lists, method-by-method writeups, and feature tables come *after* the picture, not before.
- A section that dives straight into bullet item #1 or method #1 is missing its first sentence.

## Lists are lists, prose is prose
- If items are parallel and don't flow into each other, write a list. *"At three points: X, Y, Z"* and *"The harness has five parts. **A** does P. **B** does Q. ..."* are masked lists: turn them into bullets.
- A numbered list is the right call when order matters (sequence of steps, exit-code precedence). Bullets when order doesn't.
- Prose carries genuine narrative (cause and effect, state changes, the why behind a choice) not parallel-item enumeration.

## Code over prose when it's shorter
- Pseudocode is welcome when a sequence is shorter and clearer in code than in English. *"The server checks the cache, streams the screen, stores it, and links it to the screen clicked in"* reads cleaner as four labeled lines (or a numbered list).
- Drop types, drop boilerplate, drop syntax that doesn't carry meaning. Keep just what conveys the idea. Self-explanatory beats syntactically valid.
- ASCII diagrams welcome when they earn their keep: lifecycle, data flow, state.

## Structure
- Each doc opens with two sentences: what this thing owns, what it explicitly does not own.
- The second section is always a worked example, so readers see concrete usage before details. For surfaces with multiple modes (REPL + batch, factory + process entry), show one example per mode.
- Section headers follow the natural shape of the thing (Lifecycle, Methods, Format), not a fixed template. No "Scope" / "Out of scope" headers if the opener already does that work.

## Voice
- Declarative present tense: *"The CLI uses ASCII output."* Not *"shall use,"* not *"this document specifies."*
- Errors and edge cases live inline at the section they apply to, not in a per-doc "Errors" heading.

## Plans and reviews
A plan or a review is read by a person who must decide, then by an agent that builds. Write it in this order:

1. Question what exists. Start from the least design that could work and add a piece only when a failing case forces it. Compare the really different options in one table, the radical ones too (fewer parts, one, none): what each removes and where it breaks.
2. Test the main claim on a few live calls before you write.
3. Write two parts. The first is an essay for the person: every term explained where it first appears, a few words on what each issue ID is, no code names, few lists, a number only where it decides something. The second is for the builder and holds the file and function names.
4. Have a student, an editor and a builder who checks the claims against the code review it, and fix what they find, before the person sees it.

[The architecture review of 2026-12-21](plans/2026-12-21-architecture-review.md) is the example.

## Size
- 40–80 lines per doc. The cap is information density.

## Test before publishing
- Would a reader who hasn't seen the other docs understand what *this* doc is for from the first paragraph?
- Does each section's first sentence tell me what I'm about to read about?
- Would you say it out loud to a colleague without sounding like a vendor pitch?
- Is each list a real list, and each block of prose a real story?
- Could a pseudocode block say the same thing in fewer characters than the paragraph?
