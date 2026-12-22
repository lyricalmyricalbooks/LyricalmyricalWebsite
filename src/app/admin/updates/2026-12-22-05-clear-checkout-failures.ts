import type { AppUpdate } from "../appUpdates";

export default {
  id: "clear-checkout-failures",
  date: "2026-12-22",
  title: "Checkout says what went wrong",
  summary: "If an order can't be saved, shoppers now read that their card wasn't charged and what to do next, instead of a message about Stripe. On a lost connection, Pay stops within 20 seconds rather than spinning forever. Address boxes stop at the longest length an order can hold. You can reword the message in Studio, under Text & labels.",
  links: [{ label: "Open Design", tab: "design" }],
} satisfies AppUpdate;
