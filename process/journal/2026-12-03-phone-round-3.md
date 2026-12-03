# 2026-12-03, phone round 3

Zel checked phone round 2 on the iPhone: two fingers, the flick, the box tap, the box's Edit and Bill
all work. Three new points, all fixed here.

## What changed for a person

- **Bill in the Components box** was as wide as a whole mock. His picture said "as wide as what holds
  me", and the mocks held him in a 52 px column, but the box shows a component alone, a mock wide. Now
  the picture itself is 52 px (`tour/components/bill.html`), and the mocks' column takes his width.
- **No glow in the sky's corners.** The violet and green glows stayed put while the stars moved, so
  the canvas felt stuck. The app's sky is one plain gradient now; the player keeps its glows (its stars
  do not move either).
- **Box text on a phone, zoomed out, was enlarged.** iOS boosts small text it thinks is unreadable,
  and the canvas's zoom makes box text small. The page now opts out (`text-size-adjust: 100%`). The
  mocks were never touched: each is in its own frame.

## Open

- **🎙️ froze the Edit card once** on the iPhone, the first try only; a reload fixed it, the second
  try worked. Guess, not reproduced: the first hold opens the microphone question, the finger lets go
  while it is up, and the browser keeps listening, so every word heard rewrites the field and typing
  seems dead. Next time, look at whether the field fills with words by itself.
- From the first round's Hacker News critic, still Zel's call: a rule added by hand not followed by
  the next Another; jargon (*filed*, *Link ID*); → in the tour; Share needing an account.
