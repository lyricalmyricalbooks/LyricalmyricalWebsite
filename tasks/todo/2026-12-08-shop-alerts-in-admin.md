# Shop alerts in the admin, not by email (8 December 2026)

Julian: "I keep getting emails like this. Do not email me these, just make it as an alert/to do in the app"
(the hourly "Something in the shop needs you" email: PayPal sign-in refused, bag reminder job failing on a missing index).

- [x] Stop the health watch's alert email (`functions/healthWatch.js`, `healthWatchDeps`); order/customer emails untouched
- [x] Guard: `healthWatch.test.js` › wiring fails if the watch emails again
- [x] Admin alert: hiding lasts the rest of the day; a stopped hourly check shows a warning (`connectionsAlert`)
- [x] Overview › Needs you leads with the problem (chip + run sheet row), linking to Settings › General › Connections
- [x] Plain words for Firestore's "query requires an index" job error (`jobErrorWords`)
- [x] Missing index: `abandoned-carts` recovered ASC + updatedAt DESC (bag reminder sweep), test pins both
- [x] PayPal "Client Authentication failed": owner re-enters the PayPal client ID/secret (no code fix)
- [x] Verify: vitest, typecheck, lint, screenshots (desktop, phone, night), chip click opens Connections

## Review
The Monday summary still lists the week's problems (a summary he opted into, not an alert); offered as a follow-up.
