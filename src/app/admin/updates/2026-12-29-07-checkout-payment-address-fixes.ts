import type { AppUpdate } from "../appUpdates";

export default {
  id: "checkout-payment-address-fixes",
  date: "2026-12-29",
  title: "Checkout: safer retries and easier addresses",
  summary: "A shopper who corrects their email after a payment problem can no longer be charged twice, or be told that another shopper has the last copy they were buying themselves. If the connection drops while a card is being charged, checkout now asks whether the payment went through before offering another try. Details filled in by the browser are readable now (they were black on the black page), and a saved address fills in the country and the state or province too, and the suggestions list no longer opens over the form afterwards. Picking a suggestion moves the shopper to the next empty box. Adding a discount code or fixing the address keeps the delivery choice when its price is the same. Tested from bag to paid order on a local copy of the shop with a stand-in for Stripe; no real card was charged.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
