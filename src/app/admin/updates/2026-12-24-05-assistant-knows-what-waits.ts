import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-knows-what-waits",
  date: "2026-12-24",
  title: "The Assistant knows what is waiting for your yes",
  summary: "If you asked the Assistant what was waiting for your yes, it could answer \"nothing\" while changes were sitting under Needs your yes. It now reads that list too, including changes asked for from the inventory app. It also checks again before it tells you it can't delete, refund or send something it has a button for. Nothing happens until you press the button, as before.",
  links: [
    { label: "Open the Assistant", tab: "assistant" },
  ],
} satisfies AppUpdate;
