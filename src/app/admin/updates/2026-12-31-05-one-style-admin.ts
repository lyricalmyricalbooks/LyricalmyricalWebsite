import type { AppUpdate } from "../appUpdates";

export default {
  id: "one-style-admin",
  date: "2026-12-31",
  title: "The whole admin now has one look",
  summary: "Twenty-three layers of styling are now one. Warnings share one short line at the top of each page, every order shows its next step on a black button, tiles are white so apricot only means something is waiting for you, and headings and labels use plain words. The bar, titles, tiles and buttons follow the same rules as the inventory app. In Books, the filters now sit behind one button. Nothing was removed.",
  links: [{ label: "Open Orders", tab: "orders" }, { label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
