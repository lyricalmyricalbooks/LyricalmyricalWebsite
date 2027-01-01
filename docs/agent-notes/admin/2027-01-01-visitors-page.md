# The Visitors page (stage 2 of the analytics plan)

- **Three sub tabs:** Summary, Where from, Buying (`#overview/visitors`, `/sources`, `/buying`; older group links open the tab that answers them, `viewOf` in `overviewTabs.ts`). `visitorsPage.ts` works everything out (pure), `useVisitors.ts` joins it to what `useOverview` read, and two files draw it: `OverviewVisitorsPage.tsx` (computer) and `phone/VisitorsNumbers.tsx`. A new figure goes in the first file, then in both drawings.
- **Sources** are grouped by `groupOfSource`: big sites alone, small ones of a kind together. People come from Google when it is counting, else from the shop's own visits. Orders are always the shop's own paid ones, never bookshops.
- **The first visit** is kept beside the last one (`firstSource`, `firstPage`, `firstAt` in `lib/visitSource.ts` and `functions/acquisition.js`), only when a later site takes over. An order without them was found and sold by the same source. Orders before `FIRST_VISIT_SINCE` can't say and are left out.
- **Five steps:** for everyone, people on each kind of device are added up, because Google's own totals count every opening of a book. Without Google it is the shop's counters. "Most lost" needs ten people at the step before.
- **Delivery:** `funnelApi.trackDelivery` writes `deliveryTo` on the day (`<country>_seen`, `<country>_pay`, once a session each). The rules cap the map at 120 names and one change a write.
- **Checkout trouble:** money at stake is one line for each shopper who never came back to pay, and nothing under 30 minutes old.
- **Worth doing** shows three at most, each with a floor of people behind it. Nothing is emailed.
- **Google:** an eighth, optional batch. Its `lately` report (eight weeks of days) is what "Google stopped counting" is judged from, so a short period can't hide an outage.
