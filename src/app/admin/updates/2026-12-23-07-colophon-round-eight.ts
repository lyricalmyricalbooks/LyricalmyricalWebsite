import type { AppUpdate } from "../appUpdates";

export default {
  id: "colophon-round-eight",
  date: "2026-12-23",
  title: "Calmer lists and messages on a phone",
  summary:
    "On a phone, each customer is now a short row with the amount, number of orders and last order date on the right. The stock list no longer starts lines with a stray dot, and Receive stock sits beside its two small tools. Page names on Design are shown in full, an open message has its own panel below the list, and shipping profiles have room for their text. Shipping settings now has one main button, Save changes. Checked with sample orders on a phone, by day and at night, not with your live data.",
  links: [
    { label: "Open Customers", tab: "customers" },
    { label: "Open Inventory", tab: "inventory" },
    { label: "Open Messages", tab: "messages" },
  ],
} satisfies AppUpdate;
