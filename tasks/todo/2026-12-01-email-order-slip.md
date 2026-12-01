# Email look: Order slip (A2, white slip) — 1 December 2026

Julian picked concept A2 (https://claude.ai/artifact/7wDzU48vvq3K7T6X3CbWRP) in a **white** slip, as a second email
look he can switch to; today's look stays and stays the default. His own alert emails get the slip look too.

Layout said back: white page, masthead (wordmark left, order no. right), big Anton headline, short text, a black-ruled
"Order slip" box with a flare offset shadow (numbered lines with covers, ledger, big total, flare status strip), a flare
button, Ship to / Delivery side by side, footer with reply line and links. No progress bar (removed at his request).
Dark theme = the same slip on black with white rules (the original A2).

## Plan
- [x] `emailTheme.js` (+ admin mirror): `slipLayout`, `slipBox`, `slipFacts`, `slipButton`, `emailLayout` switch; dark-mode media query.
- [x] `brand.emailStyle` ("classic" default | "slip"); optional per-template `headline` (words editable).
- [x] `compileEmailTemplate`: slip mode renders headline + body + slip + button + facts + extra sections.
- [x] Order data → slip for confirmation, payment needed, shipped, delivery update, cancelled, refunded (covers from line photos).
- [x] Other reader emails (welcome, gift card, cart, contact reply, review request, newsletter, message reply) in the slip shell.
- [x] Owner alerts: new order and shipped get a real slip; contact message, digest, weekly summary get the slip shell.
- [x] Settings › Notifications: "Email look" switch, Headline field, live preview and test send in the slip look.
- [x] Tests: parity, classic output unchanged, slip escaping, every template renders in slip mode.
- [x] Screenshots of each email (light, dark, phone) and the settings screen; release note; PR; merge.

## Review
Built as planned. Classic stays the default and byte-for-byte the same (test pins it). Verified: all 4,369 tests,
typecheck and lint pass; every customer and owner order email rendered through the real triggers in white slip, black
slip and at phone width, plus the Settings screen and live preview in the running admin. Not provable locally: how
Gmail/Outlook draw it (box shadows are dropped in Outlook; the layout holds) and live sending.
