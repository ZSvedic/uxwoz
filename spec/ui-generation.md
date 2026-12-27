# UI generation: format and models

This doc owns how one screen is generated: what the model writes, how the browser renders it, and
which models to call with which settings. It does not own the product flow, caching or navigation
(see [behavior.md](behavior.md)).

## Example

The app sends the system prompt in [prompt-screen.md](prompt-screen.md) (what the app does with a
reply, with the HTML and Pico rules that came from the October benchmark), then the screens, Rules,
Home and the mock clicked from, with the screen to draw. The model streams back one HTML fragment, ending in one
`<script>`:

```html
<h1>BMI calculator</h1>
<label>Height (cm) <input id="h" type="number" value="175"></label>
<label>Weight (kg) <input id="w" type="number" value="70"></label>
<h2 id="out"></h2>
<script>
  const f = () => out.textContent = (w.value / (h.value / 100) ** 2).toFixed(1)
  h.oninput = w.oninput = f; f()
</script>
```

The app wraps it as `<main>` in a page with the theme CSS inlined and loads it into a sandboxed
iframe. Pico styles the bare elements, so the model writes no CSS.

The app shows a stored screen as the model drew it: it pastes nothing into it and marks nothing. A
`data-component` attribute is an attribute like any other, and the model marks the item for the
screen it is on with `aria-current="page"` itself, which the frame CSS shows bold and underlined in
every theme.

## Format: semantic HTML + vanilla JS + classless Pico.css

- **What the model writes:** semantic elements Pico styles (h1-h3, p, label + input, select, button,
  article, table, fieldset, mark, progress), no CSS and no classes, a few inline styles for layout,
  charts as inline SVG, logic in one `<script>` at the end using plain DOM APIs, no fetch or
  external assets, no markdown fences. "Keep the reply under about 2,500 characters" keeps it fast.
- **Rendering:** `<iframe sandbox="allow-scripts allow-forms" srcdoc=...>`. The sandbox keeps
  generated code away from the app, so a link to a web address is opened by the app, in a new tab; `allow-forms` matters because models often build todo-style
  screens as `<form>`, and both OpenUI and CopilotKit failed the todo task by blocking submit. The sandbox
  also refuses `localStorage` and `sessionStorage`: reading one throws and would stop a mock's script, so the
  frame's own script gives each an in-memory store that lasts as long as the frame (GPT-6.2 Sol reaches for them).
- **The keyboard's ring** in the frame is ours (`RING_CSS`), as Pico's is a pale grey: dark with white inside, not on text
  fields, which keep the theme's, nor on a select pressed with a mouse or a finger. The export keeps Pico's.
- **Content policy:** the frame's page and each exported page carry one (`contentPolicy`): inline scripts and
  styles, `data:` and `blob:` images and, in the frame, the theme's font. A mock's script cannot fetch or load
  anything else, and a form cannot be sent (one with `method="dialog"` still closes its dialog). The app's and the player's pages say `frame-src 'self'`, so a mock's
  frame cannot leave for another site either.
- **Size:** every screen of a mockup is a frame of one fixed size, the mockup's (360 × 500,
  412 × 620, 1280 × 560 or 1920 × 780; see behavior.md, A mock). Its content scrolls inside the
  frame, so vh units are the frame's own and a bar the model pins to the bottom stays there. The app
  scales the whole frame to fit the window and never lays it out again, so its text wraps the same
  at every zoom. Until the rework a frame grew as tall as its content and the canvas scrolled: on a
  phone one finger could not tell the screen from the canvas, and a tab bar sat at the end of a
  long page. Text is a fixed 16 px: Pico grows it with the window (up to 21 px), which made screens
  look larger than the app around them.
- **Inline the theme CSS** into the srcdoc. A null-origin frame cannot be relied on to fetch a
  stylesheet (one browser skipped it), and web fonts in it need CORS headers or `data:` URLs.
- **Streaming:** the srcdoc loads once, at the first finished parts (`finishedParts`); at most every
  300 ms the newly finished parts reach the loaded page by a message and are grown into it in place
  (`growInto`), then the final build loads once at the end. The script runs on the final build, so
  controls work only then. Until 2026-12 every update rebuilt the srcdoc (17 to 48 loads a mock), and
  what showed jumped: a table's columns moved as each cell arrived, a pinned bar hopped.
- **Another page is another frame:** a new `srcdoc` on a frame that has a page adds a step to the tab's history,
  and Back does nothing once. So a fresh frame loads under the old one, which goes once the new page is painted
  (`mock-frame.ts`, the player too). A mock's own script cannot add steps with `pushState` or walk them with `back`.
- **Strip only a markdown fence** if a model adds one, and words in front of the HTML: a screen
  starts with a tag, so a sentence in front of it is the model talking (*Here is the variant…*, a
  refusal). After such words the HTML starts at `<title>`, or else at the first tag that begins a
  line, so a tag inside the sentence (*a layout using <article> cards*) is not taken for it. Of
  several fences the first that holds a tag is the screen, shown as it is inside. The first screen's
  rules are `<meta name="rule">` tags in the screen and the product's name is its `<meta name="app">`
  (see prompt-screen.md): like the idea's, they never show, and the server reads them into Rules and
  the project's name (`readReply` in reader.ts). While streaming nothing shows until
  that start is found, and it never moves back. A reply with no start is an empty screen, an error. Never patch the code.
- **Our layout rules** (`SCREEN_CSS`, in the frame and the export), beyond the 16 px:
  - A mock fills its frame's width. Pico stops a page at 1200 or 1450 px; a limit the model gives a part
    of its own stays.
  - A part with its own `data-theme` gets its background painted (Pico paints only the page's), in
    Clean. Mockup keeps such a part paper and ink: the sketch has one look.
  - A wrapper that is a screen's own look (a `main`, `div` or `section` with `data-theme`, or a
    `main` with an inline background) reaches the screen's sides, and its top or bottom when nothing
    shows above or below it, whatever components sit beside it. In the frame only, it also grows to
    fill the frame.
  - A card in a bulleted list gets no bullet; a numbered list keeps its numbers.
  - A `<small>` after a checkbox or a radio stays in its line. Pico takes it for help text under a field
    and pulls it up, over the box. Under a text field it is still help text.
  - A checkbox's or a radio's label is as wide as its place. Pico makes it as wide as its words, so an
    amount or a box put at its right edge touched them (*Lemons2*, XWZ059).
  - A list's own `list-style` reaches its items. Pico gives each item a square, which a list with no
    padding shows half cut off.
  - In a frame 900 px or wider a field or a submit button is at most 36 rem wide, so a Laptop screen
    that stacks its fields is not a row of 1,200 px bars. A field inside its label stands under the
    label's words, as on a phone, also when its style gives it a width: in one form some words stood above their
    field and some beside it. A field after a checkbox (*Remind me 10 minutes before*) stays in its line.
  - In a top bar the name stands level with the list of links.
  - Pico leaves no room under a row of bare links (a `nav` with no list, in the page or its `header`), nor between a link, a button
    or a `div` and the heading after it, nor between a button, or a link of the page itself (*← Back*),
    and the next block. Each gets the .75 rem that stands between other parts; a button with a `type`
    has it from Pico already. In a list or a card the line under a link stays close to it, as under a
    plain title. So does a small line over a heading (*Paid* over *$8,450*), and what the model lays out
    (`display` in its style) or places (`absolute`, `fixed`) itself stays where it is.
  - A field's label, a form or a card right under a button, or under a row with a button in it, gets the same .75 rem, unless a
    button there has a type.
  - Each rule that uses `:has()` stands alone, so a browser without it loses that rule only.

## Themes

The model never sees the theme, so a theme changes looks and nothing else. A theme is a drop-in
stylesheet loaded instead of, or after, Pico: override the `--pico-*` variables (font, colours,
radius, borders). Mockup's font is Playpen Sans (OFL), cut and changed by `src/scripts/make-font.sh`: letters at
90 % size, bold a step lighter. Regular and bold are 24 KB each; two more files of 13 KB hold the letters beyond Western
Europe (č š ž đ ł ğ ő) and load only for a mock that has one. The app serves them at `/themes/playpen-sans-{400,700}{,-ext}.woff2` with `Access-Control-Allow-Origin: *` (the
frame has no origin) and a year's cache, `font-display: swap`. Before it loads, and where it
cannot (an exported page opened from disk), the handwriting fonts the system has stand in, then
sans-serif: not `cursive`, which on Android is a script font. A hand-drawn wireframe look needs a
handwriting font, thick dark borders and irregular corners (`border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px`),
except on a control whose inline style sets its own radius (a round shutter stays round). Clean keeps the
model's colours; Mockup turns them grey with a filter on each topmost part of the screen that holds
no control opening another screen. Those controls are blue in both themes (our frame CSS), and
Pico's own blue becomes a neutral ink, so blue always means "opens a screen". Blue links have no
underline until hovered: Pico drops it inside `<nav>` and Mockup makes it wavy elsewhere, so the
same tab bar would look different depending on the markup. After a theme change run
`bun run starters:check`, which opens every recorded mock in headless Chrome, and look at a few mocks in both themes.

## Models

The six screen models, in the chooser's order, are the user's choice after the design benchmark
of 2026-12-08 ([journal](../process/journal/2026-12-08-design-benchmark.md)), its round 4 on
2026-12-09 ([journal](../process/journal/2026-12-09-sol-default.md)) and the round of open-weight
models the same day ([journal](../process/journal/2026-12-09-open-models.md)). All six go through OpenRouter,
the provider pinned for all but Hydrogen (`provider: {order: [...], allow_fallbacks: false, require_parameters: true}`;
Hydrogen sends no `order`),
with max tokens 16,000 (Haiku 8,000); OpenRouter reports the billed cost.

| Model | Call (as measured) | Seconds | Cents a mock |
|---|---|---:|---:|
| **GPT-6.1 Terra** (default) | `openai/gpt-6.1-terra`, upstream `openai`, `reasoning: {effort: "low"}` | 6.2 | 0.3 |
| GPT-6.2 Sol | `openai/gpt-6.2-sol`, upstream `openai`, `reasoning: {effort: "low"}` | 8.8 | 0.7 |
| Gemini 4 Hydrogen | `google/gemini-4-hydrogen`, `reasoning: {effort: "minimal"}` | 9.1 | 1.4 |
| Claude Sonnet 5.5 | `anthropic/claude-sonnet-5.5`, upstream `anthropic`, `reasoning: {effort: "minimal"}` | 4.3 | 0.9 |
| Claude Haiku 5.5 | `anthropic/claude-haiku-5.5`, upstream `anthropic`, `reasoning: {enabled: false}` | 3.2 | 0.05 |
| DeepSeek V4.1 Flash | `deepseek/deepseek-v4.1-flash-1017`, upstream `deepinfra/fp8`, `reasoning: {effort: "low"}` | 3.8 | 0.04 |

- Seconds and cents are round 4's medians; Hydrogen's are the first round's (it was not in round 4),
  DeepSeek's are from the timing run below.
- DeepSeek V4.1 Flash is the one open-weight model. The two judges outside Terra's family rated its
  designs level with Terra's. They judged it on Nebius, which stopped
  serving it; since 2026-12-27 its one host is DeepInfra, not the cheaper *flex* tier (XWZ090). Timed
  there alone with `time-model.ts`: 22 mocks, a median of 3.8 s, the slowest tenth from 6.4 s, one past
  the 20 s deadline, none broken. Half an hour later the same day it was overloaded: 14 of 15 timed mocks failed
  (*rate-limited upstream*, a 504, or past 20 s), so whether this host will do is open. It thinks before it writes: its first stroke came after 2.0 s, where
  Terra's came after 0.8 s the same day. With one host, a busy host is an error and a second try.
- The judges put Sol's designs first and Terra's second, both well ahead of Sonnet's and Haiku's.
  Terra is the default: Sol drew twice as slowly on the morning of 2026-12-09, and Terra costs half.
- As a screen model Terra has the id `gpt-6.1-terra-screens`: the call the benchmark measured,
  through OpenRouter.
- The public chooses from three: Terra (the default), Sol and Haiku ([public.md](public.md),
  The meter). Each line of its Model select says how many mocks $1 pays for with that model, at
  `SCREEN_USD` plus the model's median a mock less Terra's. The seconds and cents above were measured
  with the requests of before XWZ036; a request now also carries Home's HTML and the HTML of the mock
  clicked from, so both will be measured again, and the mocks per $1 with them.
- Hydrogen starts drawing after about 5 s, and about 1 mock in 40 misses the 20 s deadline: the
  person sees the usual error and draws again.
- The system prompt goes as one text part marked `cache_control: {type: "ephemeral"}`: Claude caches
  nothing without the mark (5 minutes, renewed by each read).
- A mock drawn by a model no longer offered (GPT-6 Luna fast, GPT-6.1 Sol Ultrafast) keeps its
  model's id: Info shows the old name (`RETIRED_LABELS` in `models.ts`); its next Edit or Another
  uses the model chosen in New project.
- There is no background model: every call draws a mock.

## Calling the models

- Stop a request at 20 s: a slower screen is useless, and keep-alive comments can stall a stream
  forever, so use an overall deadline, not a read timeout.
- Read the served model from the response: it is stored with the design. Info shows the label of the model that was asked.

## Ruled out

Model-written CSS, other formats (OpenUI, CopilotKit, Alpine.js, VanJS, ClojureScript, the invented
CalcMD, Salt, WireMD, Grafiq, ASCII) and other models (Mercury 3, Gemini 3.8 Flash, GPT-5.6 Terra; Opus on price). Reasons and data: `EXPERIMENTS.md` in the sibling folder `ux-woz-full-benchmark` (not in this repo).

A warm-up call before a session: on 2026-12-09 the first stroke came as fast cold as warm with Sol,
Hydrogen and Sonnet, and each warm-up cost 0.4 to 0.8 cents.
