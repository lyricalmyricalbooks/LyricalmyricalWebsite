import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-whole-days",
  date: "2026-12-23",
  title: "Ask the Assistant to get today's orders out, or to launch a book on a day",
  summary: "Get today's orders out: the Assistant lists what to take from the shelves, prints the slips, says which orders can't go and why, and after your yes to the packing puts up a button for the next step of each order, such as the postage or the email to the buyer. Launch a book: it says what the page still misses, sets the date, and keeps the launch open with a day for each step, named in the morning note when it is due. Month end now also drafts reminders to shops that owe you. Postage, emails and publishing still only happen on your own press. Tested on a made-up shop; no real order was sent. The Assistant has to pass its practice again first; until then it only answers questions.",
  links: [
    { label: "Open the Assistant", tab: "assistant" },
  ],
} satisfies AppUpdate;
