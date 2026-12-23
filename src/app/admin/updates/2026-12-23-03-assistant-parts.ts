import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-parts",
  date: "2026-12-23",
  title: "Both apps keep the same score on a bigger job",
  summary: "When you ask for a bigger job in the inventory app, its card can now show what happened to the parts you answered here on the website: done, undone or turned down. Nothing on this page looks different. Checked with automatic tests; the inventory app's side arrives with its own next update.",
  links: [{ label: "Open the Assistant", tab: "assistant" }],
} satisfies AppUpdate;
