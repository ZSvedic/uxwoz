# Behavior: what the user sees

This doc owns the product flow: the top bar, the menu, New project, the tour, the canvas of mocks, the
four buttons under a mock and the cards they flip to, Rules, navigation, the cache, sharing and the
public. It does not own the mock format, rendering or model settings (see
[ui-generation.md](ui-generation.md)) or types and env vars (see [code-contract.md](code-contract.md)).

A **mock** is one screen of the product being designed. A **project** is the whole thing: its mocks
and its Rules. The product is **UXWoz**, *Woz* for short. The app is built for a phone first: one
mock at a time fills the view, and a larger window shows more of the same canvas.

## Example

1. Zel opens UXWoz on his phone for the first time. The tour's first mock, *UXWoz*, fills
   the view. He reads five mocks, tapping the one button on each, and the last opens **New project**.
2. He types *a cat litter box app* and taps **Draw it**. The canvas shows one card named *Home*, and
   the mock streams into it. Under it are four buttons: 🎲 **Another**, ✏️ **Edit**, ⏪ **History**,
   ℹ️ **Info**.
3. He taps 🎲. A second, clearly different design replaces the first. History holds both.
4. He taps *Camera* inside Home. The canvas glides down a rope to where the new mock goes while the
   model draws it. The name in the top bar reads *Camera*.
5. He taps ✏️. The mock flips to a card of the same size. He holds 🎙️, says *show one level
   indicator, not four*, lets go and taps **Make the change**. The card flips back and the mock
   changes in place. ⏪ has **Undo**.
6. He opens the dropdown under the name. *Rules* is at its top with a 4 on its corner: Home picked
   four rules since he last looked. Below is the tree: *Home*, and one step in, *Camera* and a grey
   *Settings · not made yet*.

```
 [W+] [←] [ Camera ▾ ] [→] [100% ▾]      the top bar
        │
      Camera                              the name
 ┌────────────┐
 │            │                           the mock: a frame of fixed size,
 │            │                           its content scrolls inside
 └────────────┘
  🎲  ✏️  ⏪  ℹ️                           its buttons, on the canvas
        │
```

## Top bar

One bar at the top of the window, 52 px tall, five buttons on a phone: the logo, **←**, the name,
**→**, the zoom. The name takes the room the others leave. Every button is inside the window and at
least 36 px high. A thin groove parts the menu, the steps (← the name →), Rules and the zoom.

- **The logo** is ☰ and *W* with a yellow sparkle above its last stroke. A tap opens the menu (below). In a
  window 720 px or wider it is the wordmark *UXWoz* with the same W.
- **The name** is the current mock's or box's name (*Camera ▾*, *📐 Rules ▾*), cut short with *…*
  when it must be. A tap opens the dropdown, as wide as the window on a phone:
  - **📐 Rules** at the top, always. A tap moves the view to the box and makes it current. A number
    on its corner counts the rules Home added since the user last looked. Three seconds after a look
    they count as seen and lose their *new* mark.
  - **The project's name** on one line, cut short (see Project info). Hovering it shows the sentence.
  - **The tree** of mocks, scrolling under the row. A step in is one click further from Home. The
    current mock is marked. A planned mock (see Navigation) is grey and says *not made yet*;
    choosing it makes it, as its link would. Choosing a drawn mock makes it current and the canvas
    glides to it.
- **← and →**: back to the mock or box looked at before, and forward again, like a browser. Every
  mock or box that becomes current is a step, and reaching one any other way drops the steps ahead.
  Mocks deleted since are skipped. ⌘[ and ⌘] do the same, and so do the mouse's back and forward
  buttons and the browser's own (see The address). A reload, Back or Forward keeps the steps of that tab; opening a project from the menu starts them
  over.
  In the tour, → on a mock with no step ahead goes on to the next mock, as the mock's button does.
- **The zoom** shows the level. Its menu: Zoom in ⌘+, Zoom out ⌘−, 50%, 100% ⌘0, 200%, Fit all ⇧1.
  The keys work anywhere outside a text field (Ctrl in place of ⌘ off a Mac), also while a mock has
  the focus. Where the device cannot hover, menus leave out their keys.
- **A window 720 px or wider** adds, while they fit: Rules as a button with its count, right of
  **→**, and **−**, **+** and **⌖** (100%, the current mock, ⌘0) around the zoom. Fit all stays in
  the zoom's menu and on ⇧1. When its word does not fit, the button shows its icon and count alone;
  when that does not fit either, Rules stays in the dropdown only. The bar never scrolls sideways. Hovering the zoom says what 100% is.

Menus close on Esc, on Android's Back (see From the keyboard), on a press outside them, on Tab out of them, or on a click into a mock.

### From the keyboard

- **What opens takes the focus**, a menu, a panel, a page of the menu or a card. When it closes, the focus goes back to
  the button that opened it, or to the buttons under the current mock when that is gone. A list drawn
  again keeps the focus at its place. The red pill's ✕ gives it back to the field below it.
  After a rule is deleted it is on the words of the next rule (the one before after the last), never on another ✕.
  With a mouse or a finger, a list drawn again and the pill's ✕ move the focus nowhere.
- **Into the mock.** A link in a mock, or a mock or project chosen in a menu or panel, puts the
  focus in the frame of the mock it leads to: the next Tab is its first control. Nothing scrolls. Never while the person is in a field.
- **Tab** goes through the current mock only, and stays inside an open panel (and the red pill over it).
- **The ring** shows for the keyboard only: gold and dark in the app, dark and white in a mock. In the app a press of a mouse
  or a finger takes it away and the next Tab brings it back, whatever the browser would do (an iPhone rings a dropdown when its list
  closes). A device with no mouse starts without it. A text field shows it for everyone.
- **Android's Back** (the button, or a swipe from the edge) closes what is open, the top one first: the menu or a page of
  it, the name's or the zoom's menu, the account card, New project, a card a mock or Rules is flipped to. It closes it as its ✕ does,
  so words typed stay, and nothing behind it moves. A phone's keyboard goes first. With nothing open Back is a step back, as ever. This needs the browser's
  `CloseWatcher` (Chrome on Android has it); without it Back is always a step back. Esc closes what it always did.
- **A screen reader** hears each mock by its name (*Weekly Schedule, mock*), and once each: what is being
  drawn, *Weekly Schedule is ready*, a hint, a failure.

## The menu

A tap on the logo opens a panel at the window's left edge, over the dimmed canvas. It holds what
the bar has no room for. Esc, Android's Back, ✕ (on the same disc as a card's) or a press outside closes it. ✕ and the logo
stay at the top while the rest scrolls, on the menu's pages too. The dim is a layer over the canvas and the bar: a tap anywhere on it closes the
menu and presses nothing under it.

- **The account** comes first, over a line, for the public only: a visitor's *👤 $0.50 free · Register or sign in*, a
  registered user's email and credit (see The public).
- **➕ New project** opens the New project panel (below).
- **🕘 Recent**: the last ten projects, each by its name (see Project info), the open one ticked; choosing one opens it.
  When another of the ten has the same name, the size stands after it where that tells them apart (*Podcast editor ·
  Small phone*), else the row shows the sentence. Hovering a row shows the sentence. The list comes
  from the server, so it is the same in every browser.
- **🎓 Tour** opens the tour at its first mock.
- **This project**, with a project open (not in the tour, nor by an edit link):
  - **ℹ️ Project info** turns the panel to its page (below).
  - **🔗 Share…** and **💬 Feedback** turn the panel to that page, with **←** back to the menu (see
    Sharing).
  - **⇩ Export project…** turns the panel to its page (see Export).
  - For a person who must sign in first (see The public), Share…, Feedback and Export project…
    end in 🔒; a click opens the account card.
  - **↺ Start over** deletes every mock and the rules, and draws Home again, at the project's size and with
    the name it had. **✕ Delete** deletes
    the project, then opens the newest other project, or the tour when there is none. Both ask
    first, but not while the first Home is drawn: there is nothing to delete yet.
- **UXWoz**: **🎨 Theme** (see Choices), **🔈 Sound** (on or off), a registered user's **Sign out** and
  **Delete my account…**, **About**, **Privacy**, **GitHub** (the code, in a new tab). Model is in New project, not here.

### Project info

What the open project is, for everyone, visitors too. **←** goes back to the menu, as on the other pages. While the first
Home is drawn there is nothing to tell yet, and the row says to wait.

- **Name**, in a field with **Save** (Enter saves). A project is named once, when its Home is first drawn: an example
  has its name in New project, any other the short name the model gives the product. One made before
  names has none of its own: it goes by the name of its Home, else by its sentence, so a new design of Home can change
  what it is called until it is named here. A name of its own is changed by this field only, never by Draw again,
  Another or Edit. A new name shows at once here, in Recent and in the dropdown. Empty, or over 60 characters, a hint
  says so and nothing is saved; when saving fails, the red pill says why. What was typed stays in the field both times.
- **Prompt**: the whole sentence as typed, with **Copy**.
- **Size**: *Small phone, 360 × 500*.
- **Model**: each one that drew something here, Home's first.
- **Mocks**: how many are drawn, and what all their versions cost, the undone ones too (*4 drawn, $0.031 in all*;
  *free* when all were recorded; *~* when a cost is an estimate). Deleted mocks do not count.
- **Created**: the date of its oldest design.

A mock keeps its last 10 designs, so on a project redrawn many times the cost and the date count from those.

The page follows what happens: a mock drawn while it is open counts at once, and a name being typed stays as it is.

### Export

Once a project is final, **Export project…** hands it to a coding agent, or to anyone who builds the real front end. It
turns the menu panel to a page, with **←** back to the menu. While the first Home is drawn there is nothing to export, and
the row says to wait. Export draws nothing. The page has two ways out:

- **Copy a prompt for your coding agent**: the prompt in a box, with **Copy prompt** (*Copied ✓*; where the clipboard is
  refused, its words are selected to copy by hand). It goes into Codex, Claude Code, Antigravity or another agent, which reads the
  project from the link in it. A hint says so for 8 s (*Prompt copied: paste it into your coding agent.*) and, when the project links to mocks nobody has opened, that the agent has to design them.
- **Download a zip**: the same project as files.

When another project opens under the page (the browser's Back), the page is that project's; at the tour the menu closes.

#### The prompt and the handout

The prompt describes and leaves the way of working to the agent:

```text
Build the app designed in this handout: https://app.uxwoz.com/h/9bff0bc170c94438a4a7781e42c8bf0e

It is a clickable mock of "NiceSnore": every screen as HTML, where each control leads, and the rules all screens follow. The look is only a sketch, so choose a real one. Before you start, ask me about anything the handout leaves open.

The link works until 3 January 2027.
```

The link opens the **handout**: one plain page that a person and an agent can both read. It has the sentence as typed, the size, what is
the spec and what is not (the drawing wins over the words beside it, names and numbers are sample data, states not drawn are to be asked about), the order to build in, the rules, the tree of mocks with the controls that lead to each, the mocks not drawn yet, and
links to each mock's HTML and to the zip. It shows the project as it is when read.

- A mock's page looks and clicks as in the zip, but its HTML is short: the theme and our script are files beside it, so an agent does
  not pay to read them.
- Whoever has the link can read the project: no sign-in, no cookie. Search engines are told to stay out.
- **It works for 7 days**, counted from when the page last asked for the prompt: opening Export again, or coming back to the tab with it open, gives the same link with 7 new days, or a new link when the old one ended. It goes at once with
  the project (Delete, Start over) or the account. After that the address says only *This handout is gone* and how to get a new link.
- A mock is written by a model and may hold a script. Here it stands on our own address, so the browser runs it in a sandbox: it reaches
  no cookie, no storage and nothing of the site.
- The same people may make one as may download the zip. A share link of any role makes none.

#### The zip

**Download** saves the project as one zip
(*nicesnore.zip*, from the project's name, else its sentence cut after a whole word) for a coding
agent or a design agent to build the real front end from. Once it is saved, a hint names the file
and says what it is, for 8 s (*Saved nicesnore.zip: the whole project, 6 mocks, for your
developer or your coding agent to build from.*). When the project links to mocks
nobody has opened, the hint says so instead, for 14 s (*Saved recipe-box.zip: 2 mocks. 4 more are linked
but not drawn, and your agent is told to design them in the same style. To decide how they look, open
them first.*). A failure shows in the red pill. It holds the product, not the process: no
older versions.

- `HANDOFF.md`: one page for the agent: what the folder is, that the rules bind, that the mocks'
  structure and navigation are the spec and the sketch look is not, with the handout's other words on that, the build order (the parts
  several mocks share, built once, then mocks from Home outward), and a prompt to paste, with the whole
  sentence in it.
- `README.md`: the sentence as typed, the size, the model, and the tree: each mock with its one
  line and the controls that lead to it. Planned mocks are listed as *Not drawn yet*.
- `rules.md`.
- `screens/<name>.html`: each drawn mock as a page of its own, the version showing, the Mockup
  theme inside it, as wide as its size (from disk its font cannot load, so it
  shows in a handwriting font the system has, else sans-serif). It opens from disk: a control that names
  a drawn mock opens that page, `back` goes to the page the person came from (a page opened by itself: to
  the mock it hangs under; Home then stays), one that names a mock not drawn says so for 3 s
  (*Planner is not drawn yet*), any other control does nothing. Home is
  `home.html`.

## New project

A panel over the canvas, from the menu, from the tour's first mock and from its last button. Esc, ✕ or Android's Back closes it and
shows what was open before; with nothing open before, what `/` opens. It is the same for everyone, with projects or without: the heading
*What should we mock up?* and two panels, **Try an example** first, **Describe your own** second.

- **One panel is always open.** Opening one closes the other; pressing the open one does nothing.
  The examples are open the first time, and after that the panel opened last in this browser (within
  the page, where the browser's storage is blocked). How many projects there are does not matter.
- **A closed panel says what is in it** in one grey line: *Plant care, Recipe box and 5 more*, *Type
  or say one sentence*.
- **From the keyboard** each panel's heading is a button (Enter or Space), and a screen reader hears
  which one is open.
- **The box holds only what the person typed.** It stays while the examples are open and while New
  project is closed. **Draw it** takes the sentence out at once, with the words of a voice shown by
  then; nothing heard later arrives. Once its project is drawn (at the size asked for) the sentence is gone for good, also
  when the project is deleted later. A sentence whose draw, or Start over, was left for another
  project comes back to the box, after what it holds, and Design for has the size it was sent at.
- **A first draw that fails or is refused** opens *Describe your own* with the sentence, also after
  a Start over, whose project is gone. Other words in the box wait, and come back when the box is
  emptied or the sentence is drawn; two texts are never joined. Only a failed example leaves the box
  alone: it opens the examples, where its sentence is. A panel opened by a failure stays the open
  one when New project is closed and opened again, until its text is drawn or the person opens the
  other panel; a reload forgets it, but for the sentence below.
- **The sentence sent is kept in this browser until its project is there**, so a page reloaded or
  closed loses no words. On the next visit it is in the box before anyone can type, Design for has the size it was
  sent at, and with no project of it at that size in Recent, New project opens on it with the hint *Your project was not drawn, so your
  sentence is back here.*; not over something begun meanwhile. Once the person closed New project on
  it, later visits put it in the box without a word. Changed, the change is kept; emptied, nothing.
  A tab that has it keeps it while it is open: another tab leaves it alone.
- **The examples** (*Try an example*): a list of seven, each a card with its name and the first two
  lines of the sentence it was made from, then *…*, which shows what to write. The list has no frame. It scrolls inside the panel and is as tall as the
  window allows, so the panel over the canvas does not scroll, but in a very low window. While there
  is more, its last card is cut, and the side with more fades, as a mock's does. **Design for** is under it. A tap opens that project at the size in
  **Design for** and replays a recording (see The public). While its Home draws, the example's
  whole sentence shows in quotes at the bottom of the canvas, wrapped over lines (5 s at least, 15 s at
  most), so the person sees what was asked for; opening another project takes it away at once.
- **The prompt box** (*Describe your own*) takes a product description (up to 2,000 characters) and
  grows with it; Enter draws, Shift+Enter adds a line. A longer text stays whole in the box, but Draw
  it sends nothing and a hint says *That is over 2,000 characters: make it shorter.*
- **One row under it**: 🎙️ **Hold to talk** at the left (see Voice), then **Design for** and
  **Model** at the right, two small choosers shown whole; where they do not fit beside Hold to talk
  they go to a second row.
  Under 720 px Hold to talk goes across the panel, and the two choosers sit side by side under it,
  each under its word.
- **Design for**, one choice shown in both panels, picks the size of the project's mocks (see A
  mock). It starts at this window's size, so a laptop can design a phone app; a size picked by hand
  stays until the page reloads, so New project after a failed first Home shows the size, the model
  and the sentence as they were. After a Start over that was not finished, an example's too, it shows the size the project had. The same sentence, or example, at another size makes another project.
- **Model** picks the model that draws (see Choices). Everyone sees it, in *Describe your own* only.
- **Draw it** makes the project and draws Home. With the box empty it draws nothing and a hint
  says *Type what your product does first, or pick an example.*
- **The project's rules come first.** Home's call, and no other, carries a short list of common
  choices. The model writes four before it draws Home, and Home follows them: the first is the layout, one says what
  AI does and on which screen, the others are picked from the list or its own (XWZ108). They land in Rules (marked new;
  History says *Home picked the rules*; one Undo takes them all back), and every later mock reads
  them. Later mocks, Another and Edits add no rules. A rule Rules refuses (a bad ID, over 120 characters, a full box)
  is left out; Home is drawn all the same. Projects made before have no picked rules.

A sentence, or an example, the person already has a project for **at the size in Design for** opens that project, at no
cost, at the mock it showed last in this browser. At another size it makes a second project beside the first, and nothing of
the first changes. A project from before sizes opens at any. Recent, an address, a reload and Start over always mean the one
project they name. Signing in to an account that has the open project's sentence at another size keeps both, and the
open one stays open at its address; where the account has it at the same size, the account's own opens instead.

## The tour

Five mocks that explain UXWoz in the app itself: *UXWoz*, *This is Bill.*, *Meet Woz.*, *How Woz works*,
*Be like Bill*. A first visit (nothing in Recent) opens it at the first mock. A later visit opens
the last project, and the tour is in the menu.

- **It is a project like any other**, read from saved files: the five mocks hang under each other
  on ropes, the button at the foot of each leads to the next, and Rules holds three rules. No model
  is called, so it costs nothing.
- **It is read-only.** All four buttons under a mock are grey, and a tap says *Off in the tour.*
  Rules cannot be changed. The dropdown, ← →, the zoom and moving the canvas work, so *Try it
  now: pick Rules in the dropdown, then press ←* can be tried. The app does not check that it was.
- **A tour mock never scrolls.** All of its text and its button fit a small phone (360 × 500), the
  button at the bottom of the mock, in the same place on all five, however long the text above it.
  Its name is on the tag above it, not repeated inside. Every window shows the same five mocks,
  scaled to fit.
- **The text has a shape, not a wall.** Lines that belong together sit tight, groups have a gap
  between them. The numbers that carry the story are bold (*Change. **10 min wait.*** against *Change.
  **4 sec.***; **40h** against **4h**), a punchline is in italics with more room above it (*He still
  doesn't like the app.*, *Bill is smart. Be like Bill.*), an aside is in italics (*(Bill was me,
  by the way.)*), and *How Woz works* opens its lists with short bold lead-ins (**Under the mock:**,
  **Right of Home:**, **Get around:**).
- **The first mock shows what UXWoz does.** Under the heading *You say it. We mock it.* a typed
  sentence (*"A plant care app with a watering schedule."*), an arrow with *5 sec*, and the little
  mock it became, sketched in the mock's own lines. Three lines below say a click draws the next
  screen, a change takes about 5 sec, and the mocks then go to your coding agent. Then a sentence, a little larger, for a person who
  wants to start at once: *Have an idea for an app? **Try it now**.* Its link opens New project. So does a press on the
  little mock, since people press it; it stays in ink, not blue, and the keyboard and a screen reader meet only the
  link. New project closed again shows the tour at this mock. The button, *Why build this way?*, opens *This is
  Bill.*, whose story then answers why. Neither names tools or services (no token counts, test
  counts or hosts), so a person who has never coded follows them.
- **Bill**, a stick figure, stands at the right of *This is Bill.* and the last mock, a quarter of the
  width, the text beside him. Each of the two draws him in its own file, as a mock draws a part
  it shares with another.
- ***How Woz works*** names Rules as the one box right of Home, and says each new mock is drawn
  from Rules, Home and the mock clicked from.
- **The last button**, *Try another example*, opens New project.
- The Wikipedia link in *Meet Woz.* opens in a new tab, as every link to a full web address does
  (see Navigation).

The saved files in `tour/` are the source: a mock a file (shown as it is, nothing pasted into it)
and `rules.md`. An edit to one shows on reload.

## Canvas

The canvas holds every mock of the project, laid out as a tree on a night sky. Nothing is hidden
when the user branches.

- **Rows**: Home is the top row. Each mock hangs under a mock one click before it on a shortest
  path from Home: the one whose click first made it, when that is one, else the first other. The
  app works this out each time from the links in each mock's showing version, plus the click that
  first made each mock; nothing about it is stored. So an Edit that adds a button on Home straight
  to a mock two rows down moves it up a row at once, and Undo moves it back.
- **Places**: the mocks of a row sit side by side, children in the order of their parents. A
  mock's first child sits straight below it when that place is free, else in the next free place
  to the right. A parent never moves to make room for its children. Every mock of a project is the
  same size, so every row is as tall as the others.
- **Ropes**: a rope from each mock to the mock it hangs under: straight down to the bottom of the
  parent's row, then one S-curve across the gap to the child, ending above the child's name;
  straight down all the way in the same column. No two cross. Other links between mocks draw no
  rope.
- **Names**: above each mock, on a parchment tag, the short name the model gave it (*Camera*).
  Names keep a readable size when zoomed out. Hovering a name shows it whole.
- **The current mock** is the one last opened, tapped, or chosen in the dropdown. It has a gold
  ring and its buttons under it. A box can be current instead (see Boxes). A tap on the sky leaves
  nothing current: no ring, no buttons, and the bar's name stays.
- **100%** is the starting view: the current mock as a card with its name above, its buttons under
  and its ropes showing, as large as the canvas allows, at most 1.5 times the mock's real size.
  Where that would show it below half its real size (a laptop mock on a phone), 100% is its real
  size instead, from its top left corner, with its buttons always in view: under the part seen, and
  at the view's bottom over the mock while its bottom is below. While a card is open they never lie
  over its words, field or buttons: there they wait under it. The person pans, or pinches out to
  see all of it. The note at the bottom of the canvas, a hint and the red pill never cover the
  buttons: a long one that has no room under them stands above them.
  Opening a project, choosing a mock and a tap on a link all show the current mock this way, at
  the zoom the user has. The zoom goes from 10% to 200%. On a phone 100% fits the part of the
  window the browser's own bars leave free, so the buttons under the mock show.
- **Fit all** shows the whole tree and Rules.
- **The glide**: when another mock or box becomes current, the canvas glides to it in a straight
  line, 0.6 s, at the current zoom. With the system's reduced-motion setting it jumps. When the
  dropdown, **←** **→** (and ⌘[ ⌘], Back and Forward) or the bar's Rules make it current and the
  zoom is below 75% of its 100%, the glide ends at 75%; it never zooms out. A tap on a mock or a
  click inside one keeps the zoom.
- **Pan and zoom** with a mouse or trackpad: scroll or drag the sky to pan. Over a mock the scroll
  moves the mock's content first while it can, then the canvas. A mouse drags a mock's content as a
  finger does: a press on a row, a link or a button too, then a move of a few px, scrolls it, and
  that press clicks nothing. Never from a field, a chooser, a slider, a scrollbar or selected text. Pinch or Ctrl/Cmd + scroll zooms
  around the pointer, also over a mock. A notch of a mouse wheel is about one step of the zoom menu. The zoom menu, **+**, **−** and the keys zoom around the
  current mock or box, and keep its name in view; in and out again by the same steps ends where it began. The stars zoom with the canvas: they and the
  mocks are printed on one sheet, so a mock keeps its place on the stars at every zoom. Only far
  out (mocks under about a quarter of their real size) do the rows move apart, to make room for the
  names, which keep their size on screen.
- **Touch**: one finger on a mock belongs to the mock: it scrolls its content, and a tap clicks.
  When the content reaches its end, the rest of that swipe moves the canvas, so the buttons below
  come into view. One finger on the sky, or two fingers anywhere, move the canvas. Two fingers
  pinch to zoom: they only pan until their spread has changed by more than 5%, then the zoom
  follows them, so a pan does not wobble the zoom.
- **The edges**: the sheet starts at Home. At 100% the sky left of and above it is only as wide as
  Home needs to come to the middle, so a pan or flick to the top left corner ends on Home in the
  middle. Zoomed out, that sky shrinks with everything else: the same flick, or **←** to Home, ends
  with Home near the corner, its name in view. A zoom out near the corner stops the sheet at the
  window's edge, so there the point under the fingers or the pointer may move. Above 100% Home still
  comes to the middle, and a zoom in near the corner keeps that point: the canvas grows there as
  much as it needs, and gives the room back as a pan leaves it, or little by little as the zoom
  comes down to 100%, with no jump. Right of and below the tree there is room for any mock to come
  to the middle, and more while a zoom over a mock needs it. The canvas always fills the window.
  Some of a mock or box, 64 px at least, always stays in view: the wheel and a drag stop there, and after a
  swipe into the empty sky the canvas glides back that far. With another mock straight ahead across a wide gap
  (*Reminders* and *History* on a phone) it glides on to that one instead.
- **The window**: when its size really changes (or it moves to another display), the canvas shows
  the current mock or box at 100% again, unless the user zoomed or panned by hand since (a tap is neither; a phone turned over fits it again after a pan too). When the
  current mock or box moves in the tree (a new mock finds its place, a box grows), the view moves
  with it. A
  keyboard that opens on a phone moves nothing. Nothing makes the page wider than the window.
- **Errors** show in a red pill at the bottom of the canvas until closed, or until something newer
  is said or done: a hint, the next mock or change, an Undo, another theme. They say what could not be done and why in plain
  words (*Could not open the project: no answer from the server, try again*), never a browser's own error; so do the account card and the player.
- **Hints, notes and errors** wrap and are never cut. Raised while New project, the account card or
  the menu is open, a hint or an error shows over the dimmed canvas, under the panel or at the
  window's bottom. An older error stays under the dim, so it covers nothing of the panel.

## A mock

A mock is a frame of fixed size, like a real device, drawn as a white card with round corners.

- **Its size** is the project's, chosen when the project is made:

  | Size | Mock | Offered first to a window |
  |---|---|---|
  | Small phone | 360 × 500 | under 400 px wide |
  | Large phone | 412 × 620 | 400 to 719 px |
  | Laptop | 1280 × 560 | 720 to 1599 px |
  | Monitor | 1920 × 780 | 1600 px and wider |

  Each is its window less what the app needs around a mock. A project keeps its size on every
  device (see 100% in Canvas for one too large to fit). Projects made before the rework keep their
  390 × 844 and 1024 × 768.
- **Its content scrolls inside** with one finger, the wheel or a mouse drag. What the mock pins (a
  tab bar) stays at the frame's bottom. A row wider than the mock wraps rather than run off its
  right edge, unless it is made to scroll sideways (a card rail).
- **Scroll corners**: an edge with more content beyond it has flat corners and fades into the sky.
  At the top of a long mock the bottom is flat and fades; at its end the top is; in the middle both.
  An edge where the mock pins a bar or a button does not, so that stays readable.
- **It works**: controls that open another mock are blue, in both themes; everything else keeps
  the theme's own ink. Filters and inputs work inside the mock. Only a real click or tap opens a
  mock (a paid draw): the mock's own script cannot do it alone. For a second after a real press on a
  form's own button, or Enter in its field, the form or the mock's script (one that checks the fields
  first) may open one mock, and only one.
- **Drawing**: a new mock streams into its place while a note at the bottom of the canvas says, from
  the click on, *Drawing Care log…*. Until it is done its controls do nothing, and 🎲 ✏️ ⏪ are grey; ℹ️ works.
  While it is drawn, it sits where it will stay in the tree. Another mock or box chosen meanwhile is
  current and stays so when the draw ends.
- **A new version** (Edit, Another, Draw again, Redraw) does not stream: the old design stays, dimmed,
  until the new one arrives, and stays as it was if the draw fails.
- **What it is drawn from**: every draw of a mock gets Rules, the list of mocks, Home as it shows
  and the mock clicked from; Another also gets the design it replaces, and Home and Rules win where they disagree with it. A mock is **old** when Home shows another version or Rules changed
  since the version showing was drawn; Home is old when Rules changed. An Undo back to what a mock
  was drawn from makes it current again. Its Info
  says so (see the buttons under a mock), and Rules counts them (see Boxes).
- **A design that fails** (see Streaming and timing) shows its reason in the red pill, in one plain
  sentence (*Could not draw this mock: the model is busy, try again in a minute.*), never the
  provider's own error. A new mock
  that failed is not kept: the canvas glides back to where the click came from, and the mock stays
  planned, so the same link draws it again. A first Home that failed opens New project (see
  there for what its box holds).

## The buttons under a mock

Four buttons on the canvas, centred under the current mock, narrow, with room between them. They
zoom with the mock. No other mock shows any.

Edit, History and Info **flip** the mock: it turns over in place to a card of the same size, with
one clean edge and ✕ in its corner, on a dark disc a finger can hit (about 40 px). A card that
scrolls has the same scroll corners as a mock at its bottom; at its top the title and ✕ stay, and
the words fade out under them. A card wider than the window keeps its words, its
buttons and ✕ in the part the window shows. A card that opens comes into view with its title and
its field, at any zoom. On an Info card each label (*Asked for*, *Model*) is bold ink
over its value. The pressed button is dark. ✕, Esc or the same
button again flips back to the mock; another button turns the card to that one. Choosing another
mock flips back first.

- **🎲 Another** draws one more design of the mock from the same words, asked to be clearly
  different but to keep its names, dates, amounts and links, so the mocks behind it still agree, and
  shows it in place of the first. Both stay in History. After two designs from the
  same words, the next press flips to **Describe it differently**: *Neither design fits? Say what
  this mock should be.*, the mock's words in a field, **Draw again** and 🎙️ **Hold to talk**, which
  draws a design from the new words. Then 🎲 gives one more, and the press after that asks again.
  An Edit does not reset the count. For Home the words are the project's sentence: the project
  has the new sentence from then on, and keeps its name and size. A sentence another project already has at this size is refused.
- **✏️ Edit**: *What should change?*, a field (its example: *e.g. Make the main button bigger*),
  **Make the change** (or Enter) and 🎙️ **Hold to talk**. Sent empty, it says *Say what should
  change first.* The card flips back, the mock's note says *Making the change…*, and the model
  returns the same mock with only that change, as a new version in place. If the draw fails, the
  card opens again with the words still in it (so does **Describe it differently**), unless the person
  has gone to another mock or opened something else: the words then wait in the card. Where the free
  credit was the reason, it opens once the account card is closed. What was typed also outlives a
  reload of the tab: until the change has arrived, Edit opens with its words. At the card's bottom, **Delete
  this mock…** asks, then deletes the mock and the mocks only it leads to. A mock that a link in
  another mock also reaches stays, under that mock. Home's card has no Delete: the project's is in
  the menu.
- **⏪ History**: **Undo** and **Redo** at the top, then every version, newest first, the one
  showing marked: *Edit: show one level indicator, not four*, *New words: a camera with one big
  button*, *Redrawn to match Home and Rules*, *Another design*, *First design*, each with when. Undo shows the
  version before the one showing, Redo the one after, and a tap on a version shows that one. The
  card flips back to it. A mock keeps its last 10 versions; a new version goes to the end of the
  list. Everything else (links, the tree, Export, the player) reads the version showing.
- **ℹ️ Info**: **Asked for** (the words the model was told to draw, from the link that opened the
  mock or from the user), **Drawn as** (the model's own line about what it drew), **Link ID**
  (*@plant-page*), **Reached by** (the link from its parent in the tree: *A plant's row in Home*), **Model**
  (*GPT-6.1 Terra in 6.2 s for $0.0031*, or *… in 3.7 s, free* for a design that cost nothing,
  as a replayed example), **Old** for an old mock (*Drawn before Home or Rules last changed. Redraw
  old mocks, under Rules, draws it again.*; Home's says *Rules* only), and for a project with share links the thumbs its reviewers once sent and **Comments** (see
  Sharing), counted on the button (*ℹ️ 2*).

## Voice

The user can say words instead of typing them. Every field for the model has 🎙️ **Hold to talk**
beside it: New project's prompt box, a mock's Edit and Describe it differently. On a
card the field's own button comes first, on one line, and 🎙️ Hold to talk to its right in the room
left; where that is too narrow it reads 🎙️ **Hold**, and where even that does not fit, 🎙️ alone (its
name stays *Hold to talk*).

1. Hold the button and speak. The words show in the field as the browser hears them, after any
   text already typed there.
2. Let go. The words stay in the field, to correct by hand.
3. Press the field's own button (**Make the change**, **Draw again**, **Draw it**). Voice never
   sends by itself.

On a phone a finger holds the button as a mouse does: a long press selects none of its words and
opens no menu. On a laptop the mouse or Space on the focused button holds it.

The browser asks for the microphone the first time. In a browser that cannot turn speech into text
the button is not there. Its tooltip says that in Chrome the audio goes to Google to be turned into
text. It hears English, the language Edits are written in. A problem shows in the red pill: *No
microphone found.*, *Speech recognition needs the internet.*, *The browser blocked the microphone.
To allow it, click the lock or tune icon in the address bar.*, or *Voice input had a problem (<the
browser's word for it>).*

## Boxes

Right of Home, in its row, stands one labelled box, its top level with Home's: **Rules**. It is as
wide as the project's mock, at most 520 px: 360 or 412 in a phone project, 520 in a laptop or
monitor project. It has room for 10 ruled lines to start and grows with what it holds up to 20
lines; past 20 lines the rest scrolls inside it, with the same scroll corners as a mock: its writing
fades into the paper on a side with more. The cap holds even where 20 lines are taller than Home.
Its buttons sit under its bottom. A child of Home that does not fit below Home goes right, under
Rules; the row of Home's children and the ropes into it start below Rules and its buttons. Its
words zoom with it. Every model call reads Rules in full, so what is in it is what the mocks share.

Rules is a page of ruled paper with dark ink, as a mock is white paper: a light yellow legal pad
with a dark amber pin. Each rule is a line or two of writing on the ruling with no frame round it.
Flipped to History or Info it shows a parchment card of its size; where it scrolls its words fade
into the parchment. A tap in it, or on its button in the dropdown or the bar, makes it current: a
gold ring, the top bar's name (*📐 Rules*), and its buttons under it. A tap on a rule while the box
is not current only makes the box current; the next tap edits the rule. From the keyboard, Tab to a
rule of the current box edits it, and Enter edits one already focused; Enter or Esc in it leaves the
focus on the rule. While a rule is being saved it does not open again. Its buttons are three:
➕ **Add rule**, ⏪ **History**, ℹ️ **Info**.

- **⏪ History** flips to **Undo** and the changes it can take back, newest first, each with
  what it was and when: *Home picked the rules*, *You changed score-direction*. Undo puts the box
  back as it was before its last change. It keeps its last 10 states; Undo again goes further back.
  It has no Redo. An ID the Undo drops is not used again.
- **ℹ️ Info** flips to the count against the limit, a rule's limit, how many rules are new since the
  user looked, and how many changes Undo can take back.

What it holds: one rule a line, the ID and one sentence. In the current box, tap the sentence to
change it; Enter or a tap elsewhere saves, Esc puts it back, an empty sentence deletes it. ✕ beside
a rule deletes it; a finger has the rule's height for it, to the
paper's edge. **Add rule** adds an empty rule at the end with the cursor in it; its sentence's
first words make its ID, and left empty it goes. Rules come from Home's first reply, which keeps no
copy of them, and from the user; after Home only the user changes them, and a change shows in a
mock once it is drawn again.

- **Redraw old mocks**: while some mocks are old (see A mock), a line under its page says *6 mocks
  were drawn before Home or Rules last changed.* with **Redraw old mocks**. A press redraws Home
  first if it is old, then up to five old mocks, nearest Home first, one at a time: each is an Edit
  that asks to change only what disagrees with Home and Rules, and keeps the person's own Edits. The
  note says *Redrawing Cart…*. The button is at least 40 px tall for a finger. A failure stops it; the line then counts what is still old, and the
  next press goes on. Its button waits while a mock is drawn. The tour shows no line.

- **Limits**, as the manual says: 20 rules of at most 120 characters. A full box takes nothing new;
  a refused edit says why in the red pill (*A rule is at most 120 characters: this one has 147.*). A
  rule refused, or not saved for lack of a connection, keeps its field open with the words and the
  cursor in it: Enter sends it again; Esc, or emptying the field, puts back what is stored (a new rule
  goes). The words also go with their rule or project, and when Undo changes that rule. An ID is 1 to 4 lowercase words joined by dashes, unique
  in its box, and never used again.
- **New** marks a rule Home added since the user last looked at Rules.

## Navigation

Each control that opens another mock carries the ID of that mock (its name) and, for a new mock,
its one line, written by the model (`data-action="@sleep-report: Sleep report of last night
with…"`), and is blue. Clicking a new one asks for that mock, drawn from the paper. Only a real
click opens a mock.

- **The name says which mock**: every link to one mock uses one name, so a mock is made once
  however many buttons lead to it, and however they word it. Home is always `home`. A mock keeps
  the name of the link that first opened it; an Edit that changes its title keeps the name. Info
  shows it.
- **Planned mocks**: a name that a drawn mock links to, but that no mock has yet, is a planned
  mock: it belongs to the project from that moment, hangs in the tree like any mock, grey in the
  dropdown, and is made, with the words of the first link that names it, when someone first opens
  it. When no design showing gives it words (Another may link by the name alone), it keeps the words the newest
  other design gave it. It goes away when no mock links to it any more (after an Edit, an Undo or a delete). Deleting
  a mock that other mocks still link to makes it planned again; the mocks only it led to go with it.
- **The paper in each request**: every request lists the project's mocks, drawn and planned, as
  titles (`sleep-report: what it is for`, Home first, planned ones marked *no drawing yet*) and
  lines (`home -> sleep-report` for each link between two of them), then Rules in full (see
  [prompt-screen.md](prompt-screen.md)). The model
  links to a mock on the paper with `@` and its ID alone, back with `back`, and to a new mock with
  an ID and its one line. A link by ID alone with no mock and no plan behind it makes a mock from
  the ID and the button's words.
- **Back** never makes a mock: a control with the action `back` goes to the mock the person came
  from, the one whose link they clicked to get here. It is the same step as the browser's Back and **←**, so Back
  again goes further back, never to and fro; a mock deleted since is skipped, and a reload keeps the way. Nobody
  came from anywhere when the mock was opened by its address, the tree, a tap or a box: then Back goes to the
  mock this one hangs under (Home, if it has none). What a control says never decides where it goes.
- **A mock keeps what was done in it** (a filter, an emptied basket) while the project is open: Back,
  **←**, **→** and a tap show it as it was left. A link followed into it shows it fresh, as it was drawn.
- **A mock shows as it was stored**: the app adds nothing to it and marks nothing in it. A control
  that opens the mock it sits on (a tab bar's own tab) leads nowhere new: a click on it stays.
- **A link to a full web address** (`<a href="https://…">`) opens in a new tab.
- **A control that leads nowhere** (a link with no address, an action with no `@`, a button or a row that
  looks clickable and does nothing): a click says *This control leads nowhere yet*, in a view link's
  player too (a comment link's says *Not designed yet. Hold it to say what you expected.*). One that does something gets no such word: a control the mock's own script listens to, or
  after whose click anything in the mock changes (a field's words and the keyboard's place too), one marked
  as off (`aria-disabled`), a link to a part of the same mock, a bar's link to the mock it is in, a toggle
  that is on, a field, or the words of a control that works (a checkbox, a part that folds open). Nor does
  one in the tour, or plain text.
- **Another version of a mock** (an Edit, an Undo, a Redo, Another) opens where the one before was scrolled to; a new
  mock opens at its top.
- **A mock in Arabic, Hebrew** or another script written from the right, by most of its letters, is laid out from the
  right, in the export too.
- A click that leads to a mock already drawn makes it current and glides to it, at no cost.
- One mock is drawn at a time: while one is being drawn or changed, a click that would draw
  another does nothing, and a note says so for a moment at the bottom of the canvas. A second click
  on the link being drawn (a double click) says nothing and changes nothing: the new mock stays current.

### The address

The address bar shows the open project and mock by short IDs, never the sentence's words:
`/m/<project>/<mock>` (`/m/k3f9x2/a7`). A project's ID is 6 letters and digits, a mock's 2 to 4,
unique within its project; both are kept in the cache file. Rules' address ends in its name:
`/m/k3f9x2/box-rules`. Any other `box-` address opens `/`. The tour's is `/tour/<mock>` (`/tour/meet-woz`), and `/` opens the last
project, or the tour when there is none.

- **Opening, reloading or pasting** an address opens that project at that mock or box;
  `/m/<project>` alone opens it at Home. A mock deleted since opens the project at Home, whose
  address replaces it, with the brief hint *That mock is not here.*
- **What the address names**: the mock or box that became current last. A new mock's address comes
  once its first design is stored, but it is a step from the start of its draw: Back meanwhile goes
  to the mock clicked in, and the draw goes on. A draw that fails, or that a reload or another project
  stops, leaves no step, but the steps ahead went when it began. A mock that merely redraws keeps its
  address. A new project's Home is a step from the start of its draw too: the address stays what it was until the
  project's own ID arrives, and Back meanwhile opens the project that was open before, which stops the draw.
- **Back and Forward** of the browser walk the mocks and boxes that became current, each one a
  step, the same steps as ← and →. A reload and Back and Forward themselves change the address in
  place, so Back always returns to what showed before. An address typed or pasted starts the
  steps anew: ← and a mock's own Back never lead to another site.
- **Not here**: an address of a project this person does not have (deleted, or another person's)
  opens `/` with the brief hint *That project is not here.* When the server cannot say (an error, no
  answer), the address stays and the red pill says *Could not open the project: …* with **Try again**. Sign out and Delete my account start
  again at `/`.
- **Not a share link**: an address works only for the person whose project it is, through the same
  gate as `/`. An edit link keeps its own address (`/s/<token>`): its page writes none and follows
  none.
- **In a chat**, a link to the app shows *UXWoz*, *You say it. We mock it. Turn one sentence into a clickable
  mock of an app.* and the logo on the night sky, whichever project, mock or tour page it names. A view or comment link shows its own words.

## Streaming and timing

While the model writes, a drawing mock stays still: only finished parts show, and new ones are added
at most every 300 ms below or beside them, never moving what shows. Containers (main, div, section,
article, header, footer, aside, form, fieldset) show their finished children as they come; any other
element (a table, a list, a nav, a paragraph, a heading, a button, an svg) shows once complete. Parts
that share a line (a name, a label, a button, the text between them) show together, once a block or
the container's end follows: a taller one joining the line would drop the earlier ones. An end tag
the model may leave out (a `p`, a list item, a row) ends where the browser ends it. A part whose later
children would move the earlier ones shows once complete too: a row of columns (Pico's grid, a group,
a flex row, a grid whose columns fit their count), content centred or spread, a bar pinned to an
edge. While nothing new is finished, nothing new shows and the note still says
*Drawing …*. The page loads once, at the first parts, so the theme and its font stay loaded, its
scroll stays where it is, and a part opened or typed into stays so; the finished mock loads once
more. No script runs while it streams (no script element, no `on…` handler), so controls do nothing until then. Info shows the showing version's
time and cost. Cost is the billed cost, reported by OpenRouter; a cost
estimated from tokens is marked *~* (no model is estimated now).

A design that is not complete after 20 s, stops early, or hits the token limit fails, and so does one the page
hears nothing of for 30 s (*the connection dropped, try again*); nothing of
it is cached. A failed Edit, Another or Draw again leaves the mock as it was.

## Cache

Every mock is stored under its name (`product » @sleep-report`), Home under the normalized
sentence: lowercase, single spaces, no trailing punctuation. A second project of a sentence, at another size, has the size
after it (`a plant care app. [small-phone]`); nobody is shown that. A mock holds its versions and which
one shows. Opening a stored mock makes no model call and costs nothing. The cache lives on the
server and survives restarts, so every browser shares it. Each mock also stores its name and the
mock and click that first made it; rows are worked out, never stored. A design is stored as soon
as it finishes, so one that was paid for is kept even if the browser leaves. The current mock is
remembered per project in this browser. A reload opens the project that was open; it never starts
a new design by itself.

The cache file is format 8: Rules is the project's one box, and each version stores its links, read
once from the model's reply. An older file is moved aside as `<file>.corrupt-<time>` with one line in
the log, and the app starts with no projects. A file from a newer app is left as it is: the app says so in
the red pill and saves nothing.

## Choices

Every dropdown in the app has the same small arrow, with room around it.

- **Design for** (New project): the four sizes in A mock. It applies to the project being made;
  every later mock, Edit and redraw keeps the project's size, and so does Start over.
- **Theme** (the menu): Mockup (default) or Clean. Mockup is black and white with a handwriting
  font and wobbly borders, so a mock reads as a sketch; even the model's chart colours turn grey,
  except the blue of controls that open a mock. Clean is plain Pico with neutral buttons and
  links. Switching restyles the mocks at once, where they are: what was typed
  and scrolled stays; the model never sees the theme.
- **Model** (New project, everyone): for the owner and the private app GPT-6.1 Terra (default),
  GPT-6.2 Sol, Gemini 4 Hydrogen, Claude Sonnet 5.5, Claude Haiku 5.5, DeepSeek V4.1 Flash, by
  name. It applies to the next design made, and later mocks, Edit and Another keep using it; stored
  mocks stay as they are, with their maker in Info, also a model no longer offered (its next Edit
  or Another uses the model chosen here). The public chooses
  from three, under the heading *Stronger models cost more a mock*: *GPT-6.1 Terra · 125 mocks
  per $1* (the default), *GPT-6.2 Sol · best · 86 mocks per $1*, *Claude Haiku 5.5 · fastest · 185
  mocks per $1*. The number is how many mocks one dollar of credit pays for with that model, rounded
  down; it does not change as the balance goes down (see The public).

The choices are remembered in this browser.

## Sharing

The owner sends a link to a reviewer or a potential customer, who clicks through the project in
the browser and says what they think. Nothing is real-time and nobody signs in: a link is the key.

- **Share…** (the menu) turns the left panel to *Share*. It says *Send a link to this project. Nobody needs an
  account to open it.*; then *People with the link can*, a dropdown with the role and a line under it that says what they can do;
  **Make a link** (it is copied); and *Links you made* (*No links yet.*), each with its role's name, the day it was made (*Nov 12*), how often it was opened,
  **Copy** and **Revoke** (it stops working for everyone). **Copy** says *Copied ✓* for a moment;
  on a phone whose browser has a share sheet it is **Share** and opens the sheet; where the
  clipboard is refused, the link is selected in its field to copy by hand. **Make a link** never
  opens the sheet: it copies, or selects the new link's field and says *Link made: it is selected
  below, copy it.* While the page is open it reads its
  links and feedback again when the tab gets focus and every 10 seconds, so a comment that came in
  shows. Roles:
  - **View** (*They click through the mocks.*): the player (below). A control with no drawn mock behind it says *Not designed yet*.
    Nothing is generated, so a viewer costs nothing.
  - **View and comment** (*They click through the mocks and leave comments.*): the player plus comments (below).
  - **Edit** (*They change this project, up to the number of new mocks and changes you set.*; only the owner can make one): the whole app on that project only. Its menu has Theme, Sound, About, Privacy and GitHub, and it
    cannot delete Home. It has a budget (20 by default) of model calls (a new mock, Another, Draw
    again, an Edit), since they cost the owner's credits; the link shows how much is used. Past it, the red pill says *This link's budget is
    used up*.
- **The theme a link shows**: the one the owner works in now, not the one they had when the link
  was made. Every link of a project follows it: when the owner switches the theme, or opens the
  project in another theme, the links show the new one at their next open. An edit link opens in
  it too, then the visitor may switch. A link made before this was kept shows Mockup until the
  owner opens the project again.
- **The player** shows one mock at a time in its frame, in the theme the owner works in, its stored HTML as it is, on
  the night sky; on a parchment strip at the top, the logo, **← Back**, its name and the trail of
  names (each one clickable); Home has no **← Back** and no trail. The tab says the mock's name and
  the project's (*Stats · Habits*; *UXWoz* where the two are the same), never the sentence the project began with. A
  link revoked or never made opens a page in the same look that says *This link does not work any
  more.*, with **Go to UXWoz**, and nothing else. The mock scrolls inside its
  frame as in the app. It plays no sounds and no animation. A click on a control opens the mock it
  names; `back` does what **← Back** does, to the mock the visitor came from; a control whose action names no mock leads
  nowhere, as in the app. A mock wider than the window shrinks to fit, and a taller one gets the window's height and
  scrolls inside, so the page itself stays still and the line at the bottom covers none of the mock.
- **A name first, once** (comment links): the first time a comment link is opened, before the mock, a card says
  *Try Habits. This is a mock of an app. Click through it. Press and hold any part to comment on it.* and asks
  *Your name, so the owner knows who said it*, with **Start**. The browser keeps the name for every comment link, so it is
  never asked again (once more since XWZ096: the page before it sometimes kept a comment as the name). Nothing is stored about a visitor without a name: no comment, no trip. A view link asks nothing.
- **A tap uses the app, a hold comments on it** (comment links): a finger or a mouse button held still for half a
  second on a part of the mock picks that part, and the click that would follow opens nothing. A finger that moves is
  scrolling. Holding the page itself, beside every part, picks the whole screen. The part gets a gold frame and the rest
  of the mock dims. A control that is off can be held too. A mouse does not hold a chooser (its label can be held), a
  slider or a scrollbar, and a hold in the field being typed in is the browser's own. In the app's own canvas and in a
  view link a hold does nothing.
- **One line** at the bottom says how: *Hold any part to comment.*, with **💬 Comment on screen**, about the whole
  screen, which is also the way in for the keyboard and a screen reader. Once the reviewer has commented the words give
  way to a button, **Your 3 comments**; the hint is then said after each comment (*Sent. Hold another part to comment.*)
  and at the end of the list.
- **The comment sheet** takes that line's place, just above the phone's keyboard, the same in a wide window: *About
  Finding Your Voice* (or *About the whole screen*), one field, **Send** and ✕. The mock moves up so the part stays in
  view over it. While it is open a press on the mock uses nothing: a tap closes the sheet while no words are typed in it,
  a finger scrolls, and holding another part moves the comment there and keeps the words. Enter sends, Shift+Enter adds a
  line. The button says *Sending…* until the comment is in, and meanwhile ✕ waits and the words cannot be changed; no
  answer in 15 seconds is a failure. After a finger's hold the field waits for a tap, with no ring, since an iPhone opens
  its keyboard only then; after a mouse's hold, wherever its button comes up, and **💬 Comment on screen** it is ready to type in.
- **Words typed are never lost**: ✕, Esc and leaving the mock ask *Discard what you wrote?* first, and
  closing the page asks in the browser's own words. If the
  sending fails the words stay in the sheet and a message says why; if the reviewer went on to another mock meanwhile, it
  names the mock where the words are kept, and the sheet opens with them again there, once it is free.
- **A control not designed yet** (its mock is not drawn, or it leads nowhere) says *Not designed yet. Hold it to say what
  you expected.* and opens nothing; the comment on it says so to the owner. A field in a form is no such control.
- **A sent comment is a numbered pin** on its part. A tap on it opens the same sheet: the part in its gold frame, *About
  Finding Your Voice*, the words in the field, **Save** and a small **Delete**, which asks *Delete this comment?*. A
  comment the owner resolved has no pin, says *Resolved*, and can be neither changed nor deleted.
- **Your 3 comments** lists them in the sheet, a row with a › each: the number, the words, the mock and the part
  (*Dashboard, about Overdue*, *Dashboard, whole screen*), and *Resolved*. A tap goes to that
  mock, scrolls to the part and opens the comment. A reviewer's numbers run over the whole project, 1, 2, 3 by
  time, and count only their own; the owner's count every reviewer's on one mock (below).
- **A number never changes**: a deleted comment's is not used again, so it is missing from the list. The server keeps the
  deleted comment's place, without its words, its part or the name.
  A reviewer sees only their own comments, which load with the page; nothing
  polls. Why: a potential customer who reads the others' comments first is no longer a fresh pair
  of eyes.
- **Letters in every field are 16 px on a touch screen**, in the app and the player, so an iPhone does not zoom in on
  them and stay so.
- **A part's words** are the texts inside it joined by spaces (*Desk 1 Desk 2*); a label shows at
  most about 40 characters, then *…*. A field is called by its label, else its hint, else *Dropdown*, *Checkbox*,
  *Option*, *Slider* or *Text field*, never by what is typed in it. A card is called by its heading, or by the bold words
  it starts with; a picture by its alt text; a part with no words is not held itself, but the nearest around it with words.
- **An anchor** is the part's words, its tag and its place among the parts with the same tag and
  words. To find it again, the mock looks for the same tag and words, then the same words under
  any tag. The model rewrites the markup on every Edit; the words are what survive. A field a comment named by its tag
  before XWZ096 is still found.
- **A pin sits after a line of words** (a heading, a paragraph, a list's row, a table's cell), level with them, when the
  line has room there. **Every other pin sits on its part's top edge**, a gold circle half above it (a quarter for a tall part, such as a list's row, so it is not between two rows), its right side at the part's (a line of words': where they end), so the part's words
  can be read and no neighbour beside it is covered; never outside the mock. A pin that would cover one already there
  steps left along the edge, then a row down. A comment on the whole screen, or on a part that is not in the mock any
  more (*in an earlier version*), has its pin in the mock's own top right corner, where it stays as the mock scrolls.
  The same in the player and on the canvas.
- **Pins follow their part**: a pin moves with its part as the mock scrolls and hides while the
  part is outside the frame, in the player and in the app.
- **Trips** (comment links): once there is a name, the player sends each visit's mocks, in order, and the controls
  not designed yet that were clicked, as they change (the first 50 of each).
- **What the owner sees**: **Feedback** (the menu) turns the left panel to *Feedback*: by mock,
  the newest first, each comment's words and under them, small, who said it and about what (*Ana, about Finding Your
  Voice*, *about the whole screen*, *about Settings, not designed yet*), with no date, muted and with *Resolved* once it
  is; then the trips, as *Ana: Home →
  Nights → Settings, 1 dead click (Pair watch)*. A comment there is a button: it closes the panel,
  makes its mock current and flips it to Info at that comment (a comment on a deleted mock stays a
  plain line). A project keeps its last 500 comments and 500 trips; a
  text is at most 1,000 characters. What reviewers sent before XWZ096 still shows: a mock's thumbs (*👍 2 · 👎 1*) and
  the answers to *Would you use this?*. Deleting the project, or Start over, deletes its links and
  feedback.
- **Pins on the canvas**: every drawn mock with open comments shows their gold pins on its parts,
  numbered by time, at the canvas's scale. A mock being drawn or changed shows
  none. A pin takes only its
  own tap: it makes its mock current and flips it to Info at its comment, which gets a gold ring
  for a moment. The comments load when a project opens and when Share, Feedback or Info opens.
- **A comment's number**, for the owner, is its place by time among all of its mock's comments, on a part or the
  whole screen, resolved, open or deleted by its reviewer, so nothing changes a number. It is not
  the number its reviewer sees, who counts only their own.
- **Comments in Info** lists the mock's comments from every reviewer: the open ones by number,
  then the resolved ones, muted. Each shows its number in a gold dot, the text, under it, small, the reviewer's name and
  the part (*Ana, about Finding Your Voice*, as in Feedback; *in an earlier version* when its part is not in
  the mock any more), and **Resolve** (or **Reopen**). From the keyboard, Resolve leaves the focus on
  its own comment, so a second Enter changes nothing. The reviewer sees *Resolved* on reload. An
  edit link shows no feedback, so it has no pins and no comments.
- **The owner** (`UXWOZ_OWNER`): when set, the app and its API answer only a browser that opened
  `/?owner=<secret>` once (it keeps a cookie); others see *This UXWoz is private.* Share links
  work for everyone. Unset, the app is as before.

## The public

With `UXWOZ_PUBLIC` set, anyone may open the app. A stranger lands in the tour with no marketing
page before it, so the app teaches itself. Shapes and limits: [public.md](public.md).

- **Examples**: the seven in New project. Picking one opens its project and replays a
  recording: the mock draws at the speed it was first made, and no model is called. In an example,
  Home, every mock Home links to and every mock those link to are recorded at all four sizes, two
  designs each, so two clicks deep every click and the first 🎲 are free. Each example's sentence
  names its app, so no model gives it a real product's name.
- **Live designs.** They draw with the model chosen in New project, one of three (see Choices,
  Model); a stronger model's design costs more, so it uses more of the free credit. A visitor's own sentence, Draw again, an Edit, and a
  click or 🎲 with no recording behind it call the models, and are paid from the visitor's free
  credit. A design that fails costs nothing when the provider refused it (see the red pill, A mock).
  The first time a mock's design is made by a model (it cost more than 0), a hint at the
  bottom of the canvas says *Your first own mock used some of your free credit. **Register** to share
  or export it.* Deep in an example, where the mock is not the visitor's own, it begins *This design was drawn fresh for you, so it
  used some of your free credit.* **Register** opens the account card. A registered user reads that sentence alone,
  with no Register. It stays until the next click, key, Edit, Undo, a press on it or a reload, and once the person has signed in from another tab it drops Register; Tab leaves it, so the
  keyboard reaches Register, and a screen reader hears the whole of it once. Examples opened before do
  not matter; a browser first seen with a project of the person's own never shows it, nor does an
  edit link, where the owner pays (and the owner's project there does not use it up). It is the only hint: the tour teaches the rest.
- **The account** is the first line in the menu, for the public only (not the owner, nor by an edit link). A visitor's reads
  *👤 $0.50 free · Register or sign in*: the balance in dollars, two decimals, rounded down to the cent
  (*$0.00 free* at none). No count of mocks left anywhere; Info on a mock keeps its exact cost.
  A registered user's shows the email, cut short at the panel's edge, *$1.00 free credit*, **Ask for
  more** (when the credit no longer pays for a mock with the model chosen). **Sign out**
  and **Delete my account…** are at the menu's end, after Sound: seldom needed, so not in the way. The count is read again after every live call ends, after a refusal, and when the tab gets focus, so a gift from the owner
  shows without a reload. **Delete my account…** opens the account card: *Delete your account? Its
  projects and its links go at once, for good. Type your email once more.*, the email field,
  **Delete** and **Cancel**; Delete removes the projects, the links and the account at once, and
  every `uxwoz:` key this browser kept but the one that counted its arrival. After Sign out or
  Delete the page starts again; after Delete it says briefly *Your account is deleted.*
- **The account card** opens over the dimmed canvas when a live design is refused for lack of free
  mocks, or from **Register**. Signing in to an account that exists says briefly *You are
  signed in. Your projects are in the menu.* After a sign-up the request that was refused is sent again: a
  first Home, a click into a new mock, Another, Draw again or an Edit. If the person closes the
  card instead of a refused first Home, New project opens with the sentence still in it. Esc or a
  press outside closes it, for good: what was typed stays, but a card closed while it waits for a
  code opens at the email next time (still filled in), not at the code. Enter sends; a
  refusal (*Sign-ups are full for today.*) shows in the card in the server's words.
  - A visitor, from **Register**: *Register, it is free* in bold, then what an account gives, a line each: *🔗 Share your mocks
    with a link and get comments*, *⇩ Export them for your coding agent*, *👤 $0.50 more free credit*. The amount is what a
    new account adds, as `/api/me` says (`more`); no such line when that is nothing. Opened for another reason, the card
    has that first: *You have used your free credit. Register for $0.50 more.* (*Register to share or export.*, and no lines, when a new account adds nothing); for the network's day: *This
    network has used today's free credit. Register to carry on.*; for the guests' day: *Today's
    free credit for guests is used up. Register to carry on.*; from Share or Export, see *What needs an account*. The lines
    leave out what the first one said: the credit, sharing or exporting. Then an email field, **Send the code**, and *No password: we
    email you a six-digit code. Have an account? The same email signs you in.* with a link to Privacy. Send the code with the field empty says
    *Type your email first.*, with an email that does not look right *That email does not look
    right.*, in the card, before anything is sent; an empty or short code says what a code is.
  - Opened for a visitor who meanwhile signed in from another tab: *You are signed in.*, nothing to fill in.
  - Then *We sent a code to ana@example.com.*, a field for it (spaces and dashes in it are
    dropped), **Verify** and *Send a new one*. A wrong code says *That code is not right.*
  - Verified, a new account: its credit is there at once, and the card says *Thanks. You now
    have $1.00.*, the balance it has; it leaves by itself after 3 s, or at a press outside. When
    the card opened from Share, Feedback or Export project, it closes at once, the thanks is a
    brief hint, and what was pressed goes on: the menu opens at Share, Feedback or Export project.
  - Verified, an account that exists: the card closes and the projects made as a visitor are in
    Recent.
  - A registered user with none left: *You have used your free credit.* A field *What are you
    building?*, **Ask for more**, then *Asked. The answer comes by email.* When
    the answer is there and the person comes back to the tab, an open card says *You now have $0.50.*, or shows
    the field again when it was no.
- **Paused.** When the owner switched the public to examples only, or the day's or the month's cap
  is reached, a live design answers with the red pill: *Live designs are paused for now. The
  examples still work.* A visitor refused because guests used 70% of the day's cap gets the
  account card (above), not the pill. A blocked account's says *This account is closed. Write to*
  and the address of the project's GitHub Issues.
- **What needs an account**: Share (View and Comment links) and Export project. A visitor who
  presses either (or Feedback) gets the account card with *Register to share a project* or
  *Register to export it*. Edit links are the owner's only: nobody else sees *Edit* in Share. Voice and Rules work for everyone.
- **The admin's page** (`/admin`, the owner): today's and the month's public spend beside their
  caps, and the switch *Live designs:* **Everybody / Examples only**; the caps and allowances, each editable; the steps
  by day for 30 days (arrived, tour finished, example opened, mock clicked, own prompt, hit the
  limit, registered); **Requests for more credit** (who, their note, what
  they spent, an amount, **Approve** and **Refuse**; the user gets the answer by email);
  **People** (email, or *visitor 3f9a2c* from the start of their id, since, last seen, spent of allowance, projects; **Give more**, and
  **Block** and **Delete** behind a ⋯); a long email wraps, and times read *2026-12-27 17:59* in the browser's time zone; money spent also says how many mocks were drawn with it, counted,
  and a cap or a gift about how many it would make; *Your IP
  address as the server sees it*; and whether the examples were recorded with today's prompt. Each button's answer,
  good or bad, shows beside it (*Saved.*, *Gave $0.50.*), or in the row's place when the row went; what is typed
  and not saved stays.
- **Privacy** (`/privacy`, everyone, on a local copy too): a short page about the public site: who runs
  it (a link to the owner's GitHub profile), what is stored (the email, prompts, projects and comments, a
  scrambled network address for one day, counts of steps, one cookie, counts of visits and features with a link to the public numbers), who else handles it (Railway the
  host, Resend the mail service, OpenRouter and the company whose model draws, the browser's maker for
  Hold to talk), how long (a visitor's projects 30 days after the last visit, an account's until it is
  deleted, a handout's link 7 days, backup copies 60 days, visit counts 2 years), and where to ask: GitHub Issues. No name and no email of the owner. It links to About.
- **About** (`/about`, everyone, on a local copy too): what UXWoz is, in text a person or a search engine reads
  with no script, in the privacy page's look but narrower. It says what a Wizard of Oz test is (with a link to
  Nielsen Norman Group's article), how a model plays the wizard, who it is for, what it costs to try (no
  amounts, since the owner can change them), and answers five questions. Three pictures show the Plant care
  example: the canvas, a mock on a phone and Rules. It links to the app, the tour, GitHub and Privacy.

### Search engines

A search engine lists three pages: the app, About and Privacy. The app's title is *UXWoz: UX Wizard of Oz,
clickable app mocks from one sentence*. The tour and every project's address are the app's page, and name
`https://app.uxwoz.com/` as the main one, so they are not listed apart. Share links are never listed: each
answer at `/s/…`, a dead link's too, says `noindex`. A chat still shows a share link's preview.

### Visit counts

The public site, app.uxwoz.com, counts its visits in our own Umami at stats.uxwoz.com. Nothing shows
on the page. A visit says which kind of page was open (the tour's mock, a project, Rules, a share link,
Privacy, About), the kind of device and browser, the country and city, and the site the person came from. It never
says which project, mock or link it was, nor anything a person typed or made. Walking from mock to mock in a
project is one view. The owner is never counted, nor is a browser that once opened app.uxwoz.com/?test (for our own tests), a local copy or anybody else's copy. When the
counting is blocked, slow or down, the person notices nothing.

It also counts what people do, once it worked: the tour finished, New project opened, a Home or a mock drawn or
failed, Another, an Edit (typed or spoken), Redraw old mocks, Undo and Redo, a rule changed, a link made,
the zip exported, the prompt for an agent copied, a reviewer's comment, the free credit used up, Ask for more, and sign-up. Each is a fixed
name with a word or two from a fixed list, for example `draw-home` with *example, plants, laptop* and the model.

What is sent: [public.md](public.md#what-the-counts-send).

## Colours

Black and white is the mock, and blue is a control in a mock that opens another mock, in both
themes. UXWoz itself sits on a night sky, its bar wood, its menus, panels and cards parchment, Rules
a light yellow paper with a dark amber pin. Ember is UXWoz's actions: Draw it, Make the
change, Draw again; it also marks what is *new*. Gold is Rules' count, the comment pins, and the ring
of the current mock or box. The sparkle of the logo is yellow. Ropes are tan with a dark twist.

## Look

UXWoz has one look. It does not follow the system's dark setting: the app, the player, the
admin's page, the privacy page and About look the same with it on or off.

**Too old a browser** (a 10-year-old iPad) cannot run the app at all. Rather than a broken page,
the app's page and the player show one plain line: *This browser is too old for UXWoz. Please open
it in a newer browser.* A small script at the top of each page tries what the app needs (`?.`,
`??`, `??=`, `Array.prototype.at`, `Object.hasOwn`) and, when one is missing, puts that line in
place of the page. Nothing else is done for such a browser.

Sounds are off by default; **Sound** in the menu turns them on, kept in this browser: a whoosh
when a mock is drawn and when a card flips. Turning them on plays it once. With the system's
reduced-motion setting nothing moves: the glide jumps, a flip swaps at once, and every animation
jumps to its end; sounds still follow the menu. `?design=still` in the address shows the same
look with no animation and no sound, for checks and screenshots.
