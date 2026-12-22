import type { AppUpdate } from "../appUpdates";

export default {
  id: "vite-security-patch",
  date: "2026-12-22",
  title: "Security patch for the site's build tool",
  summary: "Updated the tool that builds the website to a patched version, closing a critical security advisory that affected its local development server. The live shop was not exposed; nothing changes for shoppers.",
  links: [{ label: "View books", tab: "catalog" }],
} satisfies AppUpdate;
