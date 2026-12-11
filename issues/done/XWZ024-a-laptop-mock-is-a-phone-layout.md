---
type: bug
status: done
priority: high
created: 2026-12-11
closed: 2026-12-11
---
# XWZ024 A Laptop mock is a phone layout stretched: fields 1,200 px wide

A Laptop mock often comes out as one stack of fields, each as wide as the window, with nothing beside them. No designer would draw that. It hits every Laptop mock, on a desktop too. Found while looking at XWZ012.

![A todo app drawn for Laptop](pics/XWZ024-a.png)
*A todo app drawn for Laptop (Haiku): one stack, every field the full 1280 px*

## Why

The model knows the size: its request says *a laptop browser window, 1280 × 560 px*. Our own rules lead it there:

1. **No CSS, no classes, plain Pico** (`spec/prompt-screen.md`): in Pico an input, a select and a button are as wide as their container.
2. **"The screen fills the device's width: set no width on the page."** `SCREEN_CSS` in `core/src/frame.ts` also stretches `main` to 100% and takes away Pico's centred column.
3. **"Keep the whole reply under about 2,500 characters."** A stack is the cheapest thing to write.

The prompt allows *grid columns* but never says what a wide screen should look like.

## Fix

- **Prompt (recommended):** one generic line on what a wide screen needs: parts side by side, a field no wider than what goes in it. Costs a re-record of the cassettes and the examples (about $2). Measure it with the design benchmark before and after.
- **Page style (cheaper, weaker):** on a wide mock a field outside a grid gets a maximum width. Mends old mocks too, but the right half stays empty.

![Fixed: a Laptop form in two columns, fields as wide as they need](pics/XWZ024-fixed.png)
*Fixed: a Laptop form in two columns, fields as wide as they need*

## Thread
- 2026-12-11 Claude: resolved. Wide screens get parts side by side and fields no wider than they need
- 2026-12-11 Claude: verified on the live site: *A todo app…* on Laptop (Terra) drew Home in two columns and Task details with the form on the left and List, Due date and Completed on the right, no field the full width; the Clinic and Daily word puzzle examples are side by side too.
- 2026-12-11 Claude: filed after Zel asked why the mock in XWZ012's picture looks like this.
