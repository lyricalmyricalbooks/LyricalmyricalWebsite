import type { AppUpdate } from "../appUpdates";

export default {
  id: "fewer-merge-conflicts",
  date: "2026-12-30",
  title: "Fewer merge conflicts behind the scenes",
  summary: "Two changes made at the same time no longer trip over the same menu lists and notes, so new features get to you with fewer hold-ups. Nothing looks or works differently.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
