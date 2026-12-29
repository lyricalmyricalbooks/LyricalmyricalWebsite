import type { AppUpdate } from "../appUpdates";

export default {
  id: "phone-speed-guard",
  date: "2026-12-29",
  title: "Updates that slow the shop on phones are stopped",
  summary:
    "Every update to the shop now times the home page and a book page on a slow phone before it can go live. If either one takes about twice as long as normal, the update is held back. Nothing in your shop or admin changes.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
