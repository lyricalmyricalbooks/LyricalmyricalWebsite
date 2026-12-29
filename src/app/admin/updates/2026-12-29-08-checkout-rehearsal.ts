import type { AppUpdate } from "../appUpdates";

export default {
  id: "checkout-rehearsal",
  date: "2026-12-29",
  title: "Every update now has to pass a checkout rehearsal",
  summary: "Before an update that can affect checkout goes live, 31 made-up purchases now run in a private copy of the shop: declined cards, lost connections, US dollars and euros, discount codes, pickup, saved addresses and gift cards. Each must end with one paid order, one charge and the right stock, or the update stops. Its first run found two faults, both fixed: after a declined card and a corrected email, a shopper's own gift card counted as in use, so they were asked for the full price; and when a price changed while someone was paying, the message gave the new total but the Pay button still showed the old one. Stripe is a stand-in in the rehearsal, so it doesn't replace a real order. PayPal and Safari are not covered.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
