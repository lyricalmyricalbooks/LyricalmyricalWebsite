import type { AppUpdate } from "../appUpdates";

export default {
  id: "ci-audit-and-motion-e2e",
  date: "2026-12-02",
  title: "Upgrade websocket-driver override & update Studio Motion E2E check",
  summary: "Added a >=0.8.1 override for websocket-driver to clear the dependency-audit high/critical advisories, and updated the Studio Motion E2E check to expand the Motion accordion before picking a reveal animation.",
  links: [
    { label: "Open Design", tab: "design" },
  ],
} satisfies AppUpdate;
