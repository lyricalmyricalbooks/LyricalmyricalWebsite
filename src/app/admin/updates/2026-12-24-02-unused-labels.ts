import type { AppUpdate } from "../appUpdates";

export default {
  id: "unused-labels",
  date: "2026-12-24",
  title: "You're reminded about labels you bought but never used",
  summary:
    "Shippo gives the postage back for an unused label, but only for 90 days. A reminder now appears at the top of the admin when an order was cancelled or refunded and its label never went out, or when a label has sat on a waiting order for 30 days. The order shows how many days are left and has the button to void the label. If you hide the reminder, it comes back for the last two weeks. Nothing is voided by itself and nothing is emailed. Checked with made-up orders; no real label was bought or voided.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
