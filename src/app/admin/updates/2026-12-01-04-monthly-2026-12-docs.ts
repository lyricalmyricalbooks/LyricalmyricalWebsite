import type { AppUpdate } from "../appUpdates";

export default {
  id: "monthly-2026-12-docs",
  date: "2026-12-01",
  title: "Monthly check-up: security patch and notes brought up to date",
  summary: "Maintenance only: the monthly check-up installed a security fix for the part of the shop that moves between pages, and corrected the working notes Claude reads before changing the shop, so they no longer mention pages and tools that were removed. Nothing in the admin or the shop looks different.",
  links: [{ label: "Open the Overview", tab: "overview" }],
} satisfies AppUpdate;
