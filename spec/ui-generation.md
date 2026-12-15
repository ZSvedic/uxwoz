# UI generation: format and models

This doc owns how one screen is generated: what the model writes, how the browser renders it, and
which models to call with which settings. It does not own the product flow, caching or navigation
(see [behavior.md](behavior.md)).

## Example

The app sends the system prompt in [prompt-screen.md](prompt-screen.md) (the canvas manual, then
how to reply, with the HTML and Pico rules that came from the October benchmark)
and the paper with the screen to draw. The model streams back one HTML fragment, ending in one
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

Before it shows a stored screen, the app makes two changes to its HTML, and stores neither:

- **Paste by ID**: each element with `data-component="tab-bar"`, its contents included, becomes the
  newest HTML of that component; one whose component is gone becomes nothing.
- **The current link**: each control whose `data-action` is `@` and the screen's own ID (with or
  without a line) gets `aria-current="page"`, which the frame CSS shows bold and underlined in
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
- **Strip only a markdown fence** if a model adds one, and words in front of the HTML: a screen
  starts with a tag, so a sentence in front of it is the model talking (*Here is the variant…*, a
  refusal). After such words the HTML starts at `<title>`, or else at the first tag that begins a
  line, so a tag inside the sentence (*a layout using <article> cards*) is not taken for it. Of
  several fences the first that holds a tag is the screen, shown as it is inside. The first screen's
  rule lines (*rule short-id: the rule*; see prompt-screen.md) are cut out wherever they stand before
  the screen's first element other than its `<title>` and `<meta>`, also in a fence of their own,
  with `\r\n` line ends, or on one line with the HTML (a rule ends at the first `<`). They never
  show, not while the mock streams either, and the server reads them into Rules (`readReply`). While
  streaming nothing shows until that start is found, and it never moves back. A reply with no start
  is an empty screen, an error. Never patch the code.
- **Our layout rules** (`SCREEN_CSS`, in the frame and the export), beyond the 16 px:
  - A part with its own `data-theme` gets its background painted (Pico paints only the page's), in
    Clean. Mockup keeps such a part paper and ink: the sketch has one look.
  - A wrapper that is a screen's own look (a `main`, `div` or `section` with `data-theme`, or a
    `main` with an inline background) reaches the screen's sides, and its top or bottom when nothing
    shows above or below it, whatever components sit beside it. In the frame only, it also grows to
    fill the frame.
  - A card in a bulleted list gets no bullet; a numbered list keeps its numbers.
  - In a frame 900 px or wider a field or a submit button is at most 36 rem wide, so a Laptop screen
    that stacks its fields is not a row of 1,200 px bars.
  - Each rule that uses `:has()` stands alone, so a browser without it loses that rule only.
- **A part glued to the window** (`position: fixed`), in the frame only, as one rule for every mock
  (`glued` in `frame.ts`, run by the frame's script at load, on a resize and as parts stream in): a
  visible one that touches the window's top or bottom edge makes the page's padding at that edge
  grow by the room it takes, so the first and last rows scroll out from under it; one that reaches
  both the left and the right edge gets at least the side space (16 or 24 px) as its own padding.
  Any other (a floating button, a centred dialog, a hidden toast) and one taller than half the frame
  (a sheet) is left as drawn. No part is looked for by its tag or its words. A
  component's card in its box is left alone. Until XWZ031 a glued bar lay on top of the page's last
  rows and its words touched the frame's edges (XWZ029).

## Themes

The model never sees the theme, so a theme changes looks and nothing else. A theme is a drop-in
stylesheet loaded instead of, or after, Pico: override the `--pico-*` variables (font, colours,
radius, borders). Mockup's font is Comic Neue (OFL; latin, regular and bold, 13 KB each), served
by the app at `/themes/comic-neue-{400,700}.woff2` with `Access-Control-Allow-Origin: *` (the
frame has no origin) and a year's cache, `font-display: swap`. Before it loads, and where it
cannot (an exported page opened from disk), the handwriting fonts the system has stand in, then
sans-serif: not `cursive`, which on Android is a script font. A hand-drawn wireframe look needs a
handwriting font, thick dark borders and irregular corners (`border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px`),
except on a control whose inline style sets its own radius (a round shutter stays round). Clean keeps the
model's colours; Mockup turns them grey with a filter on each topmost part of the screen that holds
no control opening another screen. Those controls are blue in both themes (our frame CSS), and
Pico's own blue becomes a neutral ink, so blue always means "opens a screen". Blue links have no
underline until hovered: Pico drops it inside `<nav>` and Mockup makes it wavy elsewhere, so the
same tab bar would look different depending on the markup. Re-check BMI screenshots after a theme change: the deterministic tests
read text and positions, so a theme that moves elements can change the scale check.

## Models

The six screen models, in the chooser's order, are the user's choice after the design benchmark
of 2026-12-08 ([journal](../process/journal/2026-12-08-design-benchmark.md)), its round 4 on
2026-12-09 ([journal](../process/journal/2026-12-09-sol-default.md)) and the round of open-weight
models the same day ([journal](../process/journal/2026-12-09-open-models.md)). All six go through OpenRouter,
the provider pinned (`provider: {order: [...], allow_fallbacks: false, require_parameters: true}`),
with max tokens 16,000 (Haiku 8,000); OpenRouter reports the billed cost.

| Model | Call (as measured) | Seconds | Cents a mock |
|---|---|---:|---:|
| **GPT-6.1 Terra** (default) | `openai/gpt-6.1-terra`, upstream `openai`, `reasoning: {effort: "low"}` | 6.2 | 0.3 |
| GPT-6.2 Sol | `openai/gpt-6.2-sol`, upstream `openai`, `reasoning: {effort: "low"}` | 8.8 | 0.7 |
| Gemini 4 Hydrogen | `google/gemini-4-hydrogen`, `reasoning: {effort: "minimal"}` | 9.1 | 1.4 |
| Claude Sonnet 5.5 | `anthropic/claude-sonnet-5.5`, upstream `anthropic`, `reasoning: {effort: "minimal"}` | 4.3 | 0.9 |
| Claude Haiku 5.5 | `anthropic/claude-haiku-5.5`, upstream `anthropic`, `reasoning: {enabled: false}` | 3.2 | 0.05 |
| DeepSeek V4.1 Flash | `deepseek/deepseek-v4.1-flash-1017`, upstream `nebius/fp4`, `reasoning: {effort: "low"}` | 7.2 | 0.24 |

- Seconds and cents are round 4's medians; Hydrogen's are the first round's (it was not in round 4),
  DeepSeek's are round 5's.
- DeepSeek V4.1 Flash is the one open-weight model. The two judges outside Terra's family rated its
  designs level with Terra's. It thinks before it writes: its first stroke came after 5.6 s with
  six draws at once and 2.7 s alone, where Terra's comes after 1.6 s. It has one host, so a busy
  host is an error and a second try.
- The judges put Sol's designs first and Terra's second, both well ahead of Sonnet's and Haiku's.
  Terra is the default: Sol drew twice as slowly on the morning of 2026-12-09, and Terra costs half.
- As a screen model Terra has an id of its own, `gpt-6.1-terra-screens`: the call the benchmark
  measured, through OpenRouter. The background model below keeps `gpt-6.1-terra` and its own call.
- The public chooses from three: Terra (the default), Sol and Haiku ([public.md](public.md),
  The meter). Each line of its Model select says how many mocks the balance still pays for with that
  model, at `SCREEN_USD` plus the model's median a mock less Terra's.
- Hydrogen starts drawing after about 5 s, and about 1 mock in 40 misses the 20 s deadline: the
  person sees the usual error and draws again.
- The system prompt goes as one text part marked `cache_control: {type: "ephemeral"}`: Claude caches
  nothing without the mark (5 minutes, renewed by each read).
- A mock drawn by a model no longer offered (GPT-6 Luna fast, GPT-6.1 Sol Ultrafast) keeps its
  model's id: Info shows the old name (`RETIRED_LABELS` in `models.ts`); its next Edit or Another
  uses the model chosen in New project, and the fixer's redraw uses the default. For the public the
  fixer's redraw always uses the default, whichever model drew the mock.
- **GPT-6.1 Terra** files each decision and is the fixer, in the background: OpenAI Responses API
  `gpt-6.1-terra`, standard tier, `reasoning: {effort: "low"}`, $1 in, $0.05 cached, $5 out per
  million tokens (an estimate from tokens), a 60 s deadline. It was the only model to pass the
  paper test's filing and fixing parts ([report](../process/journal/2026-11-07-paper-test.md)); a
  filing took 1 to 5 s and $0.001 to $0.004 on NiceSnore, a visit 5 to 9 s and $0.003 to $0.009.
  Under this id and call it is never offered as a screen model.

## Calling the models

- Stop a request at 20 s: a slower screen is useless, and keep-alive comments can stall a stream
  forever, so use an overall deadline, not a read timeout.
- Read the served model from the response: it is stored with the design. Info shows the label of the model that was asked.

## Ruled out

Model-written CSS, other formats (OpenUI, CopilotKit, Alpine.js, VanJS, ClojureScript, the invented
CalcMD, Salt, WireMD, Grafiq, ASCII) and other models (Mercury 3, Gemini 3.8 Flash, GPT-5.6 Terra; Opus on price). Reasons and data: `EXPERIMENTS.md` in the sibling folder `ux-woz-full-benchmark` (not in this repo).

A warm-up call before a session: on 2026-12-09 the first stroke came as fast cold as warm with Sol,
Hydrogen and Sonnet, and each warm-up cost 0.4 to 0.8 cents.
