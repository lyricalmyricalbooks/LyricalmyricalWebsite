import type { AppUpdate } from "../appUpdates";

export default {
  id: "reliability-year-ahead",
  date: "2026-12-04",
  title: "Checked a year ahead: dates keep working",
  summary: "The shop's automatic checks now also run with the clock moved a year ahead and to New Year's Eve, and gift cards, discount codes, sales, pre-orders and reports were tested across New Year, leap day and daylight saving. Email footers no longer show next year's date on New Year's Eve evening, and files you export are named after the Toronto date.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
