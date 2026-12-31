import type { AppUpdate } from "../appUpdates";

export default {
  id: "right-click-check-waits",
  date: "2026-12-31",
  title: "One Studio check no longer fails by chance",
  summary: "An automatic check of Studio's right-click menu pressed Escape before the menu had opened, and now and then held up a change that had nothing wrong with it. It now waits for the menu. Studio itself is unchanged.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
