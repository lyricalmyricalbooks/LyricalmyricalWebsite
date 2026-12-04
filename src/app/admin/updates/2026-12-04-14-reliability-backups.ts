import type { AppUpdate } from "../appUpdates";

export default {
  id: "reliability-backups",
  date: "2026-12-04",
  title: "Backups go back a year and live in a second place",
  summary: "The nightly backup now keeps the last 14 days plus one backup a month for a year, so a mistake noticed weeks later still has a clean copy. Each night it also copies the backup, the book photos and the digital books to the inventory app's Google project, so they survive a problem with the shop's own project. Backups & export shows the outside copy and, until it's allowed in, the three clicks that allow it. A built-in rehearsal now proves a backup restores completely.",
  links: [{ label: "Open Backups & export", tab: "settings", settingsTab: "general" }],
} satisfies AppUpdate;
