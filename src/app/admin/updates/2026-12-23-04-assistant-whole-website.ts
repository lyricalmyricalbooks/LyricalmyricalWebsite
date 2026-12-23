import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-whole-website",
  date: "2026-12-23",
  title: "Ask the Assistant for almost anything on the website",
  summary: "The Assistant can now also prepare collections, artist page words, review approvals and replies, notes on orders, changes to a discount code and drafts of page text. Try \"Approve the two new reviews and add Fog Zine to the Zines collection.\" Every change still waits for your yes and has an Undo, and a page draft stays hidden until you publish it. Checked with automatic tests and on made-up shops; it takes on the new jobs once its own practice passes, usually within half an hour of this update.",
  links: [{ label: "Open the Assistant", tab: "assistant" }],
} satisfies AppUpdate;
