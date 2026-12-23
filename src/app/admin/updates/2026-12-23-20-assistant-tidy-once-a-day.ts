import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-tidy-once-a-day",
  date: "2026-12-23",
  title: "The Assistant's clean-up runs once a day",
  summary: "The Assistant clears out look-ups older than a month. It used to do this every 15 minutes, and it re-read the same kept look-ups (the ones a correction needs) every time. It now does it once a day, which saves up to about 14,000 database reads a day. Nothing changes in what the Assistant knows or answers.",
  links: [
    { label: "Open the Assistant", tab: "assistant" },
  ],
} satisfies AppUpdate;
