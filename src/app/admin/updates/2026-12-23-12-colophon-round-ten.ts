import type { AppUpdate } from "../appUpdates";

export default {
  id: "colophon-round-ten",
  date: "2026-12-23",
  title: "Your Overview widgets are redrawn",
  summary:
    "Every widget on the Overview has a new look: page and country names instead of web addresses and codes, book covers on lists, and bars behind the words. The Visitors tile draws your visitors day by day. The search box shows covers and icons, and the bar that appears when you tick books or orders is one tidy row. SEO audit, Google indexing, Help and Activity logs are redrawn too. While you edit a board, widget names no longer squeeze into one letter per line. Checked with sample orders and sample Google figures at several window sizes, not with your live data.",
  links: [
    { label: "Open Overview", tab: "overview" },
    { label: "Open Books", tab: "catalog" },
  ],
} satisfies AppUpdate;
