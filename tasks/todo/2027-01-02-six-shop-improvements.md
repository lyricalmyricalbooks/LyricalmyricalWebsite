# Six improvements to the shop in Riso Noir

**Asked for:** "Do the 6 improvements"
**Done means:** all six drawn ideas are live on his shop, each one can be switched off in Design, and nothing he saved is overwritten.

## Before starting

- [x] Reviewed `CLAUDE.md` and `tasks/lessons.md` (build all of a picked concept; compare with the pictures)
- [x] Read the area guides: `features/site`, `admin/studio`

## Plan

- [x] 1. In-stock suggestions with artist names
- [x] 2. Editions as buttons with prices, solid Add to bag
- [x] 3. Solid Checkout with the total, quiet extra suggestion
- [x] 4. Phone menu: the word Menu, big lined links, Artists, Track order, open call in green
- [x] 5. One row of photos on phones
- [x] 6. Books on a missing page, an empty bag and an empty wishlist
- [x] 7. What the look switches on by itself (`themeDefaults.ts`), shown in Studio

## Verification

- [x] Tests, typecheck and lint
- [x] Every control in the browser baseline; Studio switch checked on and off
- [x] Phone (390 and 320) and desktop pictures compared with the drawings; no sideways scroll

## Review

The switches stay off for every other look. On The Hound on a phone the description moved up from 2041 to about 1100 pixels.
Differences from the drawings: headings follow his capitals setting, and the price is on Add to bag on computers only
because the phone button shares its row with the heart and share buttons.
