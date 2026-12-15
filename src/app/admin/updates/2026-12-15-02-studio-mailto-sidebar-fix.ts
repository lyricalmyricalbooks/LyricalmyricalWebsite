import type { AppUpdate } from "../appUpdates";

export default {
  id: "studio-mailto-sidebar-fix",
  date: "2026-12-15",
  title: "Reliable email links and unclipped editor toolbars in Studio",
  summary: "Preserves highlighted text when clicking the Email link button, adds an Email link (mailto:) tool to section rich-text editors as well, pre-fills existing mailto subjects when editing, and keeps link tooltips and colour pickers inside narrow Studio sidebars.",
  links: [{ label: "Open the Design studio", tab: "settings", settingsTab: "designer" }],
} satisfies AppUpdate;
