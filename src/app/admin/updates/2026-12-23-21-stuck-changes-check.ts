import type { AppUpdate } from "../appUpdates";

export default {
  id: "stuck-changes-check",
  date: "2026-12-23",
  title: "Stuck updates get noticed by themselves",
  summary: "Once an hour, a check looks for updates to this site that are waiting because they clash with a newer one or because their tests never ran, and flags them so they get fixed. Nothing changes in the shop or this admin. Tested with made-up examples and a trial look at the real list.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
