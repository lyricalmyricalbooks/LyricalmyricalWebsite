import type { AppUpdate } from "../appUpdates";

export default {
  id: "paypal-new-keys",
  date: "2026-12-29",
  title: "PayPal keys can be replaced from Settings",
  summary: "The PayPal boxes now show while PayPal is off, so you can save new keys and check them before shoppers see PayPal. There is also a box for the webhook ID, which belongs to the same PayPal app as the keys. PayPal itself stays off until you add working keys and switch it on. No live PayPal payment has been tried yet.",
  links: [{ label: "Open Payments", tab: "settings" }],
} satisfies AppUpdate;
