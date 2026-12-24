# Late postage refunds

Owner's yes: "Keep going with everything" (24 December 2026), to the first next move of round twelve.

- [x] Late after 14 working days instead of 30 days, one count shared by the alert and the order page
- [x] Keep what a label cost when it is bought and move it to the refund row when it is voided
- [x] Alert says how much and which order; the order page has a message to copy for Shippo support
- [x] Pictures: desktop, phone, night; tests, typecheck, lint

## Review
The follow-up itself (every 15 minutes, `checkLabelRefunds`) already existed and is unchanged. The cost is shown only: it never moves money.
Not tried against the real Shippo account. Labels voided before today have no amount, so their reminder leaves it out.
