# UXWoz: product brief

UXWoz turns one sentence into a clickable mock of an app in seconds. This page says why it exists, who it
is for and what Zel, its owner, wants it to be. What the app does in detail is in [spec/behavior.md](../spec/behavior.md);
where the two disagree on a detail, the spec is right.

Live at [app.uxwoz.com](https://app.uxwoz.com). The name is short for *UX Wizard of Oz*, after the
[test method](https://en.wikipedia.org/wiki/Wizard_of_Oz_experiment) where a hidden person plays the
machine. Here a model plays it.

## Why

Coding agents build fast, and deciding what to build is now the slow part. Someone who asks an agent for an app gets a
real one, with a server and tests, and then learns that the menu is wrong. Every change to it costs
minutes of waiting. A mock changes in seconds, so the decisions belong there, before any code.

## Who it is for

1. **People who build with coding agents.** They come first when two groups want opposite things.
2. **The people they show a mock to**: a customer, a partner, a friend. They open a link and need no
   account.
3. **People who do not code** and have an idea for an app. They should manage. The app is not
   simplified for them at the first group's cost: model names and prices stay in view.

## How it works

1. Type or say one sentence, or open an example. The first screen, Home, is drawn while you watch.
2. Click anything in it that leads somewhere. The next screen is drawn, and kept.
3. Change what is wrong: draw another design, or say what to change. Undo takes it back.
4. Share a link. Others click through the mock and leave comments.
5. Export a zip with the mocks and the rules for a coding agent.

All mocks of a project lie on one canvas as a tree under Home. Beside Home is one box, **Rules**: short
sentences every mock follows. Home writes them, and the person edits them. A new mock is drawn from the
sentence, Rules, the list of screens, Home and the mock clicked from.

The examples, and the tour (five mocks that explain UXWoz to a first visitor), are saved designs, so
opening them costs nothing. Drawing any other mock is a live model call, paid from a small free credit.

## What Zel wants it to be

- **Generic, like Figma or a sheet of paper.** It works for a phone app, a dashboard, a map or a game.
  No code and no prompt line is made for one app, one screen size or one failure. (The list of rules Home picks
  from may name a kind of screen: it is a list to choose from.)
- **Simple.** Few ideas, all of them visible on the canvas in plain words. The test: would a junior designer with a large
  sheet of paper and no computer work this way?
- **Cheap to be wrong.** Models make mistakes. Drawing again, Edit and Undo cure them; code that guesses
  at a reply and repairs it does not belong here.
- **Fast.** A mock appears within seconds and shows while it is drawn. A slower model must earn its wait.
- **Sketches.** Two mocks may disagree on a number, and the hand-drawn look has almost no colour. Both are accepted.
- **Playful.** A starry canvas, hand-drawn mocks, and Bill, the stick figure in the tour. Zel judges the look by eye.
- **Phone first.** It must feel right under real fingers on a real phone; a larger window shows more of the same canvas.
- **Safe in proportion.** Real holes are closed with the smallest fix. Attacks that only annoy or flood
  the site are left alone: it is a small project.
- **Private.** Visits are counted on our own server, with no names and nothing people typed.

## What it is not

- A tool for finished visual design. The mock settles what screens there are and what is on them.
- An app builder. Buttons lead to screens, and nothing is saved behind them.
- A live editor for several people at once. Sharing is by link and comment.

## Where the idea came from

The first version kept every generated screen and reused it, a pattern written up in
[Cached Generative Exploration](cached-generative-exploration.md). It offered variants side by side to
pick from, and later four boxes: Rules, shared parts, example data and a tidying model's notes. The variants
and three of the boxes were dropped as too complicated.
[The architecture review](plans/2026-12-21-architecture-review.md) says why one box is enough.
