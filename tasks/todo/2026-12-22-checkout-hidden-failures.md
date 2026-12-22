# Other faults like the refused orders

**Asked for:** "find and fix other faults like this".
**Done means:** nothing a shopper sends is refused or lost without the shopper being told the truth about it.

## Plan

- [x] List every write from a shopper's browser (orders, saved bags, stock alerts, reviews, contact, account, counters)
- [x] Send each one, filled to its limits, through the real rules in the emulator: all accepted
- [x] Check the shop-error report path end to end (emulator write, live endpoint answers)
- [x] Reproduce: with the connection cut, Pay spun for 25 s with no message (the full SDK queues the write forever)
- [x] Save orders and account addresses through Firestore Lite, with a 20 s limit on the order
- [x] Say "order not saved, card not charged" instead of "Failed to create secure Stripe session"
- [x] Show "too many tries" and other refusals in their own words
- [x] Stop each customer box at the length the rules accept; a test keeps the two in step
- [ ] CI green, merged, live check

## Review

Checked in a real browser with every order write intercepted, so nothing reached the live shop: refused, cut off and
never answered, desktop and phone. Back-in-stock signup still treats a refusal as "already signed up": its fields always
pass the rules, so that reading is right.
