import type { AppUpdate } from "../appUpdates";

export default {
  id: "quicker-admin",
  date: "2026-12-23",
  title: "The admin reacts faster",
  summary: "Some styling from the new look made the browser redraw the whole page for every small change. That is fixed, so lists, menus and typing should feel lighter, most of all on long settings pages. Measured on sample data; everything looks the same.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
