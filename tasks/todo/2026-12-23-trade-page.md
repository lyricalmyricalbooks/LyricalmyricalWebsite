# Bookshops' trade page

**Asked for:** "do this step 1 to 5, they can also sign in via Google login, let's make it easier for them" and "ensure the AI helper can do this as well"; pages approved from pictures ("Yes, build it like this").
**Done means:** a bookshop can ask for access, sign in without a password, order at its own discount and pay by card or invoice; the owner approves each one, and the order and a draft invoice reach the inventory app.

## Before starting

- [x] Reviewed `AGENTS.md` and `tasks/lessons.md`
- [x] Read the area guides: functions, admin, studio, site, shared, .github

## Plan

- [x] 1. Server steps and rules (`functions/trade.js`, `tradeAccounts`)
- [x] 2. The shop's page (`features/site/trade/`), editable in Studio
- [x] 3. The owner's Bookshops page, order wording and emails
- [x] 4. Inventory app: accept invoiced orders and draft the invoice (lyrical-inventory #1657, live first)
- [ ] 5. The Assistant's side (its own thread, after this merges)

## Verification

- [x] Tests, typecheck and lint
- [x] Whole path in a real browser against the real server code with made-up data, phone and desktop
- [x] Admin page at 1024 to 2400 wide, phone, light and night
- [x] Studio: pick the page, change a heading, see it, save it
- [ ] Real card, real sign-in email and real Google sign-in: only on the live site

## Review

Prices, approval, stock and terms are decided on the server from an admin-only record. Left out on purpose (not approved yet): consignment, reorder, pre-orders, downloads, bigger-order rewards.
