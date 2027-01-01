import type { AppUpdate } from "../appUpdates";

export default {
  id: "monthly-clean-january",
  date: "2027-01-01",
  title: "January tidy-up behind the scenes",
  summary: "Two automatic checks used fixed pre-order dates and would have started failing in February, holding up every update to your website. They now keep working after those dates. An unused code library is gone and the working notes match the website again. Nothing changes in your shop, your orders or the admin.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
