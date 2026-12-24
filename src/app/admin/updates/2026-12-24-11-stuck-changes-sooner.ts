import type { AppUpdate } from "../appUpdates";

export default {
  id: "stuck-changes-sooner",
  date: "2026-12-24",
  title: "Stuck updates get noticed sooner",
  summary: "The check for updates that clash now runs right after each new update goes in, instead of only a few times a day. Nothing changes in the shop or this admin.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
