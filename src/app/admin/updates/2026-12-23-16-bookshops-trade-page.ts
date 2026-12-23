import type { AppUpdate } from "../appUpdates";

export default {
  id: "bookshops-trade-page",
  date: "2026-12-23",
  title: "Bookshops can now order from you on your website",
  summary: "A Bookshops link in your footer opens a page where a shop signs in with Google or an emailed link and asks for access. You approve each one on the new Bookshops page, at 40% off unless you choose otherwise. Approved shops see their own prices and order everything at once. New shops pay by card; the ones you trust can choose an invoice due in 30 days. The copies come off your count, and the inventory app drafts the invoice for you to check and send. The whole path was tried in a real browser on made-up shops; no real card was charged and no real email was sent.",
  links: [
    { label: "Open Bookshops", tab: "bookshops" },
  ],
} satisfies AppUpdate;
