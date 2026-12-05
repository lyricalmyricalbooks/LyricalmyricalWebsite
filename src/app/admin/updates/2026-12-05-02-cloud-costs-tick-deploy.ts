import type { AppUpdate } from "../appUpdates";

export default {
  id: "cloud-costs-tick-deploy",
  date: "2026-12-05",
  title: "The one-wake-up change now goes live safely",
  summary: "The update that moves the shop's background jobs onto one five-minute wake-up stopped before going live, because Google would not remove the old timers on its own. It now starts the new wake-up first, then removes the old timers, so reminder and digest emails keep going the whole time. Nothing changes for shoppers.",
  links: [
    { label: "Open email settings", tab: "settings", settingsTab: "notifications" },
  ],
} satisfies AppUpdate;
