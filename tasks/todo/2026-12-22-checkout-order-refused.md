# Checkout refused some orders before payment

**Asked for:** "customer emailed me saying she could not use her discover card", "find faults, breaks, fix it".
**Done means:** an order carrying everything checkout can add is saved and reaches payment, and a failed checkout
reaches the owner.

## Plan

- [x] Trace the attempt: no Stripe payment, no order; 21 Dec counters show 3 checkouts reached Pay, 3 `failed`, 0 `declined`
- [x] Reproduce in the Firestore emulator: an order with a visit source and a note is refused (1000-expression limit)
- [x] Rework the guest order rule (`guestOrderOk`) so the fullest order passes with about a fifth of the budget spare
- [x] Emulator checks for each optional field, all together, and for spare room
- [x] Report a failed checkout to Shop errors, which already raises an admin alert
- [ ] CI green, merged, rules deployed, live check

## Review

The order note box is on in the live design, so a shopper who typed a note could not pay. The page then said "Failed to
create secure Stripe session", which reads like a card problem. What the 21 Dec shopper's order carried is not recorded;
the refusal fits every record there is, but it is an inference.
