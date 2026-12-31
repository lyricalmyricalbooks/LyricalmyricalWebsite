import type { AppUpdate } from "../appUpdates";

export default {
  id: "updates-raise-their-pin",
  date: "2026-12-31",
  title: "Library updates can raise the build tool too",
  summary: "The tool that builds the shop is kept at one exact version, and that version was written in two places. The monthly updates changed only one of them and failed their checks. The second now follows the first. Nothing looks or works differently.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
