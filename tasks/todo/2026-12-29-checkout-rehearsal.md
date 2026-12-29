# Checkout rehearsal on every update

- [x] Turn the private test shop into `scripts/checkout-rehearsal/` with its own small catalogue
- [x] Gift cards: part, all, declined + corrected email, wrong code, two shoppers with one card, buying one
- [x] Fix what it found: gift card held by the shopper's own attempt; old total left on Pay
- [x] Put the faults of PR #1075 back: the seven matching cases fail
- [x] CI job `checkout-rehearsal`, turned on by checkout, Functions and rules changes

## Review

All 30 cases pass locally; with the old checkout code, all 7 cases aimed at its faults fail. Stripe and the email service are
stand-ins, so a real card, wallets, PayPal and Safari stay unproven.
