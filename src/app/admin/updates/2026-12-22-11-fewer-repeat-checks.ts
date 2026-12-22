import type { AppUpdate } from "../appUpdates";

export default {
  id: "fewer-repeat-checks",
  date: "2026-12-22",
  title: "Updates to your site get checked faster",
  summary:
    "Before a change goes live, only the checks it could affect now run, instead of all of them every time. Anything touching your shop pages or checkout still gets the full set. Nothing in your shop or admin changes.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
