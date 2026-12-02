import type { AppUpdate } from "../appUpdates";

export default {
  id: "bundle-consolidation-for-crawlers",
  date: "2026-12-02",
  title: "Consolidate storefront JS chunks and prioritize CSS for Googlebot",
  summary: "Shared storefront modules and vendor libraries are now grouped into a small set of chunks instead of dozens of tiny modulepreload files, and prerendered pages place local stylesheets ahead of modulepreload links so search crawlers reliably load styles and images within their resource budget.",
  links: [
    { label: "Check Google indexing in Books", tab: "catalog" },
  ],
} satisfies AppUpdate;
