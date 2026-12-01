import type { AppUpdate } from "../appUpdates";

export default {
  id: "use-run-skill",
  date: "2026-12-01",
  title: "Every change gets checked in the real shop first",
  summary: "Maintenance only: Claude now opens the shop and takes pictures of every page it changes, on phone and desktop, before a change goes live. It also opens the shop first to see a reported problem for itself before fixing it. Nothing in the admin or the shop looks different.",
  links: [{ label: "Open the Overview", tab: "overview" }],
} satisfies AppUpdate;
