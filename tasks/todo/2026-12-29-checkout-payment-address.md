# Checkout payments and address fill-in (29 December 2026)

- [x] Discover: supported for Canadian accounts, paid on this account before, nothing in the shop's code filters card brands
- [x] Rehearse bag to paid order: browser + real Functions code + `firestore.rules` on the Firestore emulator + stand-in Stripe
- [x] Double charge and "being bought by another shopper" after a corrected email (`previousOrderKey`)
- [x] A lost answer from Stripe on the first try is checked with the server at once
- [x] A picked delivery option survives a discount code or address fix at the same price
- [x] Chrome autofill: country and state filled, no suggestions list over the form
- [x] Autofilled text was black on the black page: use the page's own colours
- [x] Focus the next empty box after picking a suggestion
- [ ] A real order with a real card (owner)

## Review
The rehearsal covered: declined then paid, details changed after a decline, lost answer, late webhook, triple click, order not saved, payment not started, price moved, CAD/USD/EUR, no-postal-code country, pickup, 10% and 100% codes, longest note and address, last copy. Gift cards were not rehearsed (the shop shows no gift-card box); their existing tests pass.
