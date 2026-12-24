import type { AppUpdate } from "../appUpdates";

export default {
  id: "bookshops-order-again",
  date: "2026-12-24",
  title: "Bookshops can order the same books again",
  summary: "Each past order on the bookshops' page now has an Order again button. It fills the shop's list with the same books at today's prices, and says so when some copies aren't available any more. Tried in a real browser with a made-up shop.",
  links: [
    { label: "Open Bookshops", tab: "bookshops" },
  ],
} satisfies AppUpdate;
