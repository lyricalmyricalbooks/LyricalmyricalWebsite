import type { AppUpdate } from "../appUpdates";

export default {
  id: "inventory-page-status",
  date: "2027-01-01",
  title: "The inventory app knows if a book's page is out",
  summary: "The website now tells your inventory app whether each matched book's page is published, set for later or still a draft. The inventory app uses it in its new book checklist, so a draft is never counted as on sale.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
