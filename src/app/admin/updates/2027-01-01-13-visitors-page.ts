import type { AppUpdate } from "../appUpdates";

export default {
  id: "visitors-page",
  date: "2027-01-01",
  title: "A new Visitors page",
  summary: "Visitors now has three tabs. Summary says how many came and bought, and lists up to three things worth doing. Where from shows what each site sent you, what it sold and the first page people saw. Buying shows where people give up, by device, country or site, with unfinished checkouts and delivery prices. Tap a number to see its orders. On your phone it is under Numbers, then Visitors.",
  links: [{ label: "Open Visitors", tab: "overview" }],
} satisfies AppUpdate;
