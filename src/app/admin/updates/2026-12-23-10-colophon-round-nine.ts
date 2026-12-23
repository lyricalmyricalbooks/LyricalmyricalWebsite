import type { AppUpdate } from "../appUpdates";

export default {
  id: "colophon-round-nine",
  date: "2026-12-23",
  title: "Settings fit your window, whatever its size",
  summary:
    "On a wide window the coloured previews on General covered the boxes beside them. Every admin page now fits windows from small laptops to very large screens. Backups show each day as a calendar page with Download and Restore beside it. Privacy requests, stock holds, shop errors, local pickup and your own visits have been redrawn too, and pickup shows what shoppers see at checkout. Checked with sample orders at eight window sizes, not with your live data.",
  links: [
    { label: "Open General settings", tab: "settings", settingsTab: "general" },
    { label: "Open Shipping settings", tab: "settings", settingsTab: "shipping" },
  ],
} satisfies AppUpdate;
