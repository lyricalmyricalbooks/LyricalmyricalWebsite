# Reliability round 3: keep the admin fast as orders pile up

**Asked for:** "make a similar reliability plan for this app please" … "okay do all 7 rounds" (round 3 of
`shop-reliability-plan-2026-12-04.md`).
**Done means:** the Orders desk and the 5-minute alert check read a recent window plus every older order that still
needs the owner, older orders load on demand, and exports and all-time figures stay complete.

## Before starting

- [x] Reviewed `tasks/lessons.md` (calm v4 / Riso components, short copy, no explanatory paragraphs)
- [x] Read the area guide: `src/app/admin/CLAUDE.md` (Orders, Analytics: figures only from real orders, api.ts import loop)

## Plan

- [x] 1. `ordersWindow.ts`: the window (180 days) and the "may still need you" queries as data, with a pure check
      that reads a clause the way Firestore does.
- [x] 2. `api.ts › getRecentWindowOrders`: recent query + 2-day `updatedAt` query + each action query, merged; orders
      that left the window since the copy on hand are re-read by id; any failure falls back to the full read.
- [x] 3. `ordersCache.ts`: two scopes, `recent` (default) and `all`; a whole-history copy is read once and then kept
      fresh with window reads.
- [x] 4. Screens that need the whole history ask for `scope: "all"` (Overview, Customers, Discounts, Reviews,
      Inventory, search, tax report). Orders desk and alerts use the window.
- [x] 5. Orders desk / Orders list: "Load older orders" at the end of the list (not on Open, which is all action),
      and "last 6 months" in the foot hint until everything is loaded.
- [x] 6. `getAllOrders` is one query instead of a 200-at-a-time loop; `getFulfillmentOrders` reads both collections at
      once.
- [x] 7. Composite index `orders (paymentStatus, fulfillmentStatus)` for the "paid, not sent" query.
- [ ] 8. ~~Prune delivered `inventoryPushes` after 90 days~~: skipped on purpose (see Review).

## Verification

- [x] Tests: `ordersWindow.test.ts` (10,000 generated old orders: none a queue, the Open tab or an alert asks about is
      left out; a five-year shop's window is under 20% of orders and the work takes under 2 s), `ordersCache.test.ts`,
      `r2Reports.test.ts`, `OrdersDesk.test.tsx`; whole admin folder.
- [x] Typecheck and lint: 0 errors, 0 problems.
- [x] Screenshots: `/mnt/project-files/reliability/round-3/` (desktop, phone, night; sample data via
      `/admin?debug=true&sample=overview#orders` › All orders, paged to the end). Clicking "Load older orders" drops
      the "last 6 months" note and the button.
- [x] Fresh-context review of the window rule against every queue and alert (the 10,000-order property test).

## Progress notes

- Window, cache scopes, desk button, index, tests done. Debug mode alone can't read orders ("Orders didn't load"), so
  the shots use the sample data.

## Review

- **Changed:** everyday Orders reads are the last 6 months plus older open work; whole history on demand and for
  screens that need it, read once per visit and then topped up.
- **Left out on purpose:**
  - *Pruning `inventoryPushes`:* they are the stock ledger. Stock is `base − Σ net` over every push, so deleting old
    ones would change counts. A safe version needs a rolled-up "carried forward" total first.
  - *Monthly totals for the Overview:* the rule says figures come only from real orders, and returning-customer counts
    need the whole history. A server-written summary is the follow-up.
- **Known gap:** "gift card not issued" on an order that also had books and has since been sent falls outside the
  window after 6 months (Firestore can't query a missing field). It has shown on every admin page for those 6 months.
- **Relies on:** every paid order carrying `fulfillmentStatus` (settlePayment sets it). Very old orders from before
  that could miss the "paid, not sent" query.
- **Deploy:** the new index must be live before the frontend; until then the window read falls back to the full read.
- **Unrelated:** `StudioEditor.test.tsx` times out when the whole admin folder runs together; it passes alone (36/36).

## Fresh-context review fixes
- [x] A window read that crossed a whole-history read no longer shrinks the list back to the window while it is still marked complete (`refreshOrdersCache` folds it in; `ordersRefreshRace.test.ts` fails without the fix).
- [x] Orders › Export CSV with nothing ticked loads the older orders first, so "Any date" exports every order.
- [x] Parcels sent in the last 60 days stay in the window, so a long pre-order that just shipped still shows In transit and its overdue flag.
- Left as is: digital-only and cancelled manual orders ride along in the small queries; they grow slowly with sales.
