import type { AppUpdate } from "../appUpdates";

export default {
  id: "compare-catches-more",
  date: "2026-12-30",
  title: "The redesign check catches two more kinds of miss",
  summary: "When a redesign is checked screen by screen, a pop-up whose button is still there but no longer opens anything is now reported. Checking only some pages now also includes the pop-ups that are named for what they do. Nothing looks different.",
  links: [{ label: "Open Design", tab: "design" }],
} satisfies AppUpdate;
