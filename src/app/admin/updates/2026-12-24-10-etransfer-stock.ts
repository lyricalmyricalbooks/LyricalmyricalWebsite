import type { AppUpdate } from "../appUpdates";

export default {
  id: "etransfer-stock",
  date: "2026-12-24",
  title: "Orders paid by e-Transfer always count against stock",
  summary: "When you marked an e-Transfer or cash order as paid while too few copies were left, or while another shopper was checking out with the last ones, the copies were never taken out of stock and nothing told you. The shop could then sell copies you didn't have. They are now always counted, and the order is flagged as oversold so you can restock or write to the customer. The copies are also no longer set aside for another half hour after you mark the order paid. Checked with made-up orders, not a real one.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
