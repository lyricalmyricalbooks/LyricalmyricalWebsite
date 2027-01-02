# Visitors › Links (stage 3 of the analytics plan)

- **A made link** is the shop page plus `utm_source`, `utm_medium` (from where it is put, `LINK_PLACES`) and `utm_campaign`. The campaign is fixed once made: renaming it would lose its past visits. The list is one admin-only document, `adminPrefs/visitorLinks` (`visitorLinksStore.ts`), read again before each save.
- **Came** is the larger of Google's sessions and the shop's own count (`links` on the day, `funnelApi.trackLink`, once per link and session, from the address the page load arrived on). Never recorded is "not counted yet", never 0. **Sold** is real paid orders whose `acquisition.campaign` matches; bookshops never count.
- The shop's own emails (`emailLink`) show as rows by their campaign name (`EMAILS` in `visitorLinks.ts`).
- **The week after:** the whole shop, up to seven finished days from the day against as many before it. Visits are on UTC days and orders on Toronto days, as everywhere on the Overview. Read only when opened.
- **Marks on the chart** (`useMarks`): the owner's notes, links marked by the owner, books' release days and discounts' first days.
- **Sites that link to you:** "New" needs 28 earlier counted days to compare with. The shop's count keeps a site without its full stops, so rows are matched on `analyticsKey` and named from Google or an order when either has the full address.
- **Names are never reused:** `takenNames` covers deleted links (the saved list keeps each one's visit name as `{ gone }`) and the shop's own emails, and a link's id is random, never built from its name.
- **Only whole counts:** a link says "not counted yet" when the shown days began before its count did; the week after leaves visits out when its earlier week began before the shop counted visits.
- `visitorLinks.ts` works it out, `useVisitorLinks.ts` reads and saves, `OverviewLinks.tsx` and `phone/VisitorsLinks.tsx` draw it.
