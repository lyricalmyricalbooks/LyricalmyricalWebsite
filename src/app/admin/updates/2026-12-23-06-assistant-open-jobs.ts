import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-open-jobs",
  date: "2026-12-23",
  title: "The Assistant keeps jobs open, looks ahead and spots trouble",
  summary: "Give it something bigger, such as \"Get me ready for the Montreal fair\", and it lays out the steps and keeps the job open until the last one is ticked. After a fair it counts what should have come back. Ask \"If I print 200 more, when do I get my money back?\" and both apps' own figures give the answer. The morning note now also points out things that look wrong, like a book priced below what it cost, and the small cross stops it mentioning one. Checked with automatic tests and on made-up shops; it answers these once its own practice passes, usually within half an hour of this update.",
  links: [{ label: "Open the Assistant", tab: "assistant" }],
} satisfies AppUpdate;
