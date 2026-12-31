import type { AppUpdate } from "../appUpdates";

export default {
  id: "updates-keep-their-pins",
  date: "2026-12-31",
  title: "Monthly library updates go in without a repair",
  summary: "The shop's building blocks get a batch of updates each month. That batch could arrive in a form that failed its checks and had to be repaired by hand; it no longer should. Nothing looks or works differently.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
