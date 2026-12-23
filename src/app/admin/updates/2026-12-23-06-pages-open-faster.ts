import type { AppUpdate } from "../appUpdates";

export default {
  id: "pages-open-faster",
  date: "2026-12-23",
  title: "Admin pages open in about half the time",
  summary: "Every page was quietly rebuilding this whole list of notes each time you clicked. It now waits until you open it. Orders and books also load with fewer waits, and Customers shows your last list straight away. On the website, a book's main photo now loads before its small ones, which helps most on phones. Measured on sample data and the live book pages; everything looks the same.",
  links: [{ label: "Open Overview", tab: "overview" }, { label: "Open Customers", tab: "customers" }],
} satisfies AppUpdate;
