import type { AppUpdate } from "../appUpdates";

export default {
  id: "studio-mailto-links",
  date: "2026-12-15",
  title: "Email (mailto:) links work in the Design studio",
  summary: "Selecting an email address or typing an email in the canvas text toolbar, rich-text editor, page body editor, or link picker now creates a working mailto: link automatically, supports mailto: query parameters such as ?subject=..., and avoids opening a blank browser tab.",
  links: [{ label: "Open the Design studio", tab: "settings", settingsTab: "designer" }],
} satisfies AppUpdate;
