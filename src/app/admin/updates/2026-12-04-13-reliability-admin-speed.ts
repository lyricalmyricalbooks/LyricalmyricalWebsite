import type { AppUpdate } from "../appUpdates";

export default {
  id: "reliability-admin-speed",
  date: "2026-12-04",
  title: "Orders stay quick as the years add up",
  summary: "The Orders page and the alert check now read the last six months, plus every older order that still needs you, instead of every order the shop has ever taken. Load older orders brings back the rest whenever you want them. Screens that need the whole history, like Customers and the Overview, still read it, once per visit and in one go, so they open faster too.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
