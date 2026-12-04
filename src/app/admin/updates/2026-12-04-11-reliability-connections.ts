import type { AppUpdate } from "../appUpdates";

export default {
  id: "reliability-connections",
  date: "2026-12-04",
  title: "The shop emails you when something quietly stops",
  summary: "Every hour the shop checks Stripe, PayPal, Shippo, email sending, the nightly backup, exchange rates and its own scheduled jobs. A problem that lasts an hour is emailed to you, and shows at the top of the admin. Settings › General › Upkeep › Connections lists each service, when it last worked, and a button to fix it. The first check runs within an hour of this update going live.",
  links: [{ label: "Open Connections", tab: "settings", settingsTab: "general" }],
} satisfies AppUpdate;
