import type { AppUpdate } from "../appUpdates";

export default {
  id: "changing-designer-asks",
  date: "2026-12-30",
  title: "Changing designer keeps the page you are writing",
  summary: "If you are writing a page and choose Use the old designer or Try the new designer, it now asks first, so an unsaved page is never dropped by accident. The note about the photo editor is also corrected: Save changes swaps the photo everywhere in your draft, and Save as a copy keeps the first one.",
  links: [{ label: "Open the Design studio", tab: "settings", settingsTab: "designer" }],
} satisfies AppUpdate;
