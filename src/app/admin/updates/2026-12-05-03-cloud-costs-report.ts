import type { AppUpdate } from "../appUpdates";

export default {
  id: "cloud-costs-report",
  date: "2026-12-05",
  title: "Your Google running costs, in the stockroom app",
  summary: "Each morning the website now reads what Google charged for each of your apps (the website, the stockroom, Colophon and its test shop) and sends a short summary to the stockroom app, where Settings › Cloud costs shows it. The numbers start once Google's cost export is switched on, and nothing new is added to your bill for it.",
  links: [
    { label: "Open settings", tab: "settings" },
  ],
} satisfies AppUpdate;
