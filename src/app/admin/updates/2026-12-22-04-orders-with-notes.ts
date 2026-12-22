import type { AppUpdate } from "../appUpdates";

export default {
  id: "orders-with-notes",
  date: "2026-12-22",
  title: "Checkout no longer refuses orders with a note",
  summary: "A safety check on new orders was turning away shoppers who typed a note for you, before their card was ever tried. Those orders now go through to payment. If a checkout fails because of the shop itself, you also get an alert here, with the reason under Shop errors.",
  links: [{ label: "Shop errors", tab: "settings", settingsTab: "general" }],
} satisfies AppUpdate;
