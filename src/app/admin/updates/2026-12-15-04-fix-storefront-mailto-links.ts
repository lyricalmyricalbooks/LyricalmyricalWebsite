import type { AppUpdate } from "../appUpdates";

export default {
  id: "fix-storefront-mailto-links",
  date: "2026-12-15",
  title: "Working email links across storefront menus, buttons, and pages",
  summary:
    "Fixes email (mailto:) links across header and footer menus, banner buttons, book links, descriptions, and saved pages so clicking an email link opens the visitor's mail app directly instead of opening a blank tab or broken page route.",
  links: [{ label: "Open the Design studio", tab: "settings", settingsTab: "designer" }],
} satisfies AppUpdate;
