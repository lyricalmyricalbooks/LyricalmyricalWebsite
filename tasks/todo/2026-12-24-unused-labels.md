# Labels bought but never used

Owner's yes: "Keep going with everything" (24 December 2026), read as covering this next move too.

- [x] Find forgotten labels: closed order at once, waiting order after 30 days, nothing after Shippo's 90 days
- [x] Alert on every admin page; a card on the order with the days left and the void button
- [x] Pictures: desktop, phone, night; tests, typecheck, lint

## Review
Admin only: the server, buying and voiding are unchanged, and nothing is voided by itself. Known gap: a closed order placed over 180 days
ago is not in the everyday order read, so its label is named only while the order counts as changed lately (`ordersWindow.ts`).
