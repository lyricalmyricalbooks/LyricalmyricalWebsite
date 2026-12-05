import type { AppUpdate } from "../appUpdates";

export default {
  id: "cloud-costs-one-tick",
  date: "2026-12-05",
  title: "Lower Google running costs: one wake-up for the background jobs",
  summary: "The shop's background jobs (abandoned-bag reminders, back-in-stock emails, the daily order digest, the weekly summary, stockroom sync, unpaid-payment checks and exchange rates) now share one wake-up every five minutes instead of seven separate timers. Each job still runs at its usual time. Google bills each timer, so this cuts that part of the bill by more than half once it is live. Old copies of saved secret settings are also cleared after each update, as Google charges for storing them. Nothing changes for shoppers or for search engines.",
  links: [
    { label: "Open email settings", tab: "settings", settingsTab: "notifications" },
  ],
} satisfies AppUpdate;
