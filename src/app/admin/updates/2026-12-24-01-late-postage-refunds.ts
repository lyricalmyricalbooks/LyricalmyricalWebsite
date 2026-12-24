import type { AppUpdate } from "../appUpdates";

export default {
  id: "late-postage-refunds",
  date: "2026-12-24",
  title: "You're reminded when a voided label's money is late",
  summary:
    "When you void a shipping label, Shippo normally gives the postage back within 14 working days. If it hasn't by then, a reminder now appears at the top of the admin saying how much is owed and for which order. Open the order and there is a message ready to copy and send to Shippo support. Before, a reminder only came after 30 days and never said how much. The amount is kept for labels bought from today; for older ones it shows only if Shippo tells us. Nothing is emailed, and the reminder goes away by itself when the money comes back. Checked with made-up orders; no real label was bought or voided.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
