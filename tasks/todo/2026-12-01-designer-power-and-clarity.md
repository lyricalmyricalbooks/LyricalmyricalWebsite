# Designer: more powerful, more user friendly (1 December 2026)

Goal: a part of the shop can be restyled in a few obvious clicks, and every setting reads in plain words.

Root causes found (screenshots of the fixture at 1440px):
- 240 setting labels carry a developer note in brackets ("Wordmark size (0 = automatic)"), shown at full weight.
- `shortLabel` kept only the text after the last " · ", so "Card title size · desktop (0 = automatic)" read "desktop (0 = automatic)".
- No way to see what was changed on a part, reset it, or reuse one part's look on another (sections had Copy style; parts had nothing).
- Small polish bugs: a box inside a box in the colour field, a picked swatch painted pale, "Use the larger screen's value" on desktop, the hover tag drawn over the selected tag in the preview, related links as a stack of outlined buttons.

## Plan
- [x] `fieldLabel.ts`: split a trailing note into a hint; part labels keep a trailing screen size (tests)
- [x] Show the hint under every setting name (shared field editor + essentials)
- [x] `partLook.ts`: copy/paste a region's own values at one screen size, count own settings (tests)
- [x] Part tools line: N changed + Reset part (one undo step, Undo toast), Copy look / Paste look
- [x] Related settings as a quiet link list
- [x] Colour field, swatch, desktop reset wording, preview tag overlap
- [x] Browser check in `studio-e2e.mjs`; vitest, typecheck, lint

## Review
Copy look works between parts with their own styling (most header/footer/newsletter parts); parts drawn by whole-site
settings get the changed count and Reset part only. Visibility is never copied. Verified in the fixture: copy, paste,
count, reset and Ctrl+Z.
