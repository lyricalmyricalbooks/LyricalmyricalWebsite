# Studio step 3: essentials first

Step 3 of the plan https://claude.ai/artifact/JVjSmSMa5FJ3iR47Z1rLmt, as drawn in concept A (https://claude.ai/artifact/V36CE43xHqcnc7ZisoJQf3).

## Items
- [x] `essentials.ts` `splitEssentials`: up to two colours (background, then text, border last), text size, four padding sides, alignment; every field returned exactly once (test over every style group)
- [x] Colours keep the full picker and get the shop's colours as swatches
- [x] Text size: slider + number
- [x] One spacing box with a link toggle; own values in the boxes, inherited ones greyed; one undo step; reset under it
- [x] Left / Centre / Right buttons, only for selects whose every option they can write
- [x] "All settings · N more" holds the rest; opens itself when Find anything jumps inside
- [x] Used for built-in parts (Style and Layout tabs) and the part card; Theme settings categories unchanged (control audit untouched)
- [x] Labels drop the part's name inside its own inspector

## Verification
- [x] typecheck, lint, essentials tests
- [x] Fixture screenshots (docs/screenshots/studio-essentials/)
- [x] Fresh-context review: footer logo alignment (start) kept as its select; spacing box link state per part; inherited values and reset on the box; Words hint back
- [ ] Studio e2e, CI

## Review
Essentials only reorder and re-draw; `splitEssentials` never drops a field, and the alignment buttons are used only where they can write every option.
