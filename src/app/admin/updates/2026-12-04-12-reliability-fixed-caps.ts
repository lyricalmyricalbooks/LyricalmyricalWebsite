import type { AppUpdate } from "../appUpdates";

export default {
  id: "reliability-fixed-caps",
  date: "2026-12-04",
  title: "No more lists that quietly stop at a fixed number",
  summary: "The Customers screen and its export now read every unsubscribe and every subscriber, so nobody who unsubscribed can show as OK to email once the list passes 10,000. The Overview's mailing-list and back-in-stock figures, and its all-time traffic, now count everything instead of stopping at a fixed number. Nothing looks different today: this keeps the numbers right as the shop grows.",
  links: [{ label: "Open Customers", tab: "customers" }, { label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
