---
type: bug
status: done
priority: mid
created: 2026-12-23
closed: 2026-12-23
---
# XWZ067 Four small layout faults our own style causes in mocks

1. In a top bar the product's name sits 16 px higher than its links.
2. A heading sticks to the row of links, or to *← Back*, above it.
3. *← Back* is 3 px under the row of links: a finger hits the wrong one.
4. On Laptop a field shares its line with its label, so fields start at different places.

## Thread
- 2026-12-23 Claude: resolved. Fixed: bars, headings, links and fields stand where they should, measured on all 244 recorded designs.
- 2026-12-23 Claude: filed. Seen in the test round (XWZ062) and checked by the lead.
