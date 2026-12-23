import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-named-buttons",
  date: "2026-12-23",
  title: "The Assistant can prepare refunds, replies and publishing, each with its own button",
  summary: "Ask the Assistant to refund an order, answer a customer, mark an order as sent, publish or hide a book or page, make a gift card, buy postage, answer a return or delete something. It puts up a card with one button that says exactly what it does, such as Refund CA$24.00, and only your press does it. The shop is checked once more when you press, and nothing happens if something changed. These are never part of saying yes to everything, and they can't be undone. Tested on a made-up shop; no real refund, email or label was made while testing. The Assistant has to pass its practice again first; until then it only answers questions.",
  links: [
    { label: "Open the Assistant", tab: "assistant" },
  ],
} satisfies AppUpdate;
