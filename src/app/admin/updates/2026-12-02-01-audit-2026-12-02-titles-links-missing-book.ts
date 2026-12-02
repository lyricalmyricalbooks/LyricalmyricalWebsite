import type { AppUpdate } from "../appUpdates";

export default {
  id: "audit-2026-12-02-titles-links-missing-book",
  date: "2026-12-02",
  title: "Tidier page titles, no empty links, a missing book keeps the shop around it",
  summary: "This week's check of the live shop found three small things, now fixed. The Art Book Fairs page showed the shop name twice in its browser tab and search title, because its search title already ended with the name: a page title that already carries the shop name is now used as it is. The About page had an invisible empty link left over from editing, which screen readers read out as a link with no name: links with nothing inside are now left out when a custom page is shown (your saved text is unchanged). And an address for a book that doesn't exist now shows the shop header and footer around the not-found message, like every other missing page, using the same switch in Studio.",
  links: [{ label: "Open Design", tab: "design" }],
} satisfies AppUpdate;
