import type { AppUpdate } from "../appUpdates";

export default {
  id: "book-page-opening-guard",
  date: "2027-01-01",
  title: "A check for pages that only sometimes fail to open",
  summary: "On January 1 some visits to a shop page ended in an error, depending on which part of the page arrived first. The fix went live that afternoon. Now every change to the shop is tested with each part arriving first, so this kind of fault is caught before it goes live.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
