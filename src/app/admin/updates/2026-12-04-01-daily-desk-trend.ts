import type { AppUpdate } from "../appUpdates";

export default {
  id: "daily-desk-trend",
  date: "2026-12-04",
  title: "A fuller Trend chart tops the Daily desk",
  summary: "The Trend card now opens the Daily desk. Switch between net revenue, orders, books sold, average order, visitors and conversion; see per day, your best day and the period before; point at (or arrow through) the chart for any day's figure against the same day before; and tap the dashed line's name to hide or show the comparison. Your choice is remembered. Also fixed: with Google Analytics connected, the visitors line lay flat at zero although the total showed real visitors.",
  links: [
    { label: "Open Daily desk", tab: "overview" },
  ],
} satisfies AppUpdate;
