import type { AppUpdate } from "../appUpdates";

export default {
  id: "email-order-slip",
  date: "2026-12-01",
  title: "A second look for your emails: Order slip",
  summary: "Your emails can now match the checkout's order slip: a big headline, the books with their covers in a ruled slip, a bold total and a red status strip, with the delivery address underneath. It covers every email customers get and the alerts the website sends you (new orders, shipped orders and messages). Today's look stays as it is until you switch. To switch, go to Settings › Email sender › Email branding › Email look and pick Order slip. Light gives a white slip and Dark a black one. Each email also gets a Headline field so you can change its big title.",
  links: [
    { label: "Open Email sender", tab: "settings", settingsTab: "notifications" },
  ],
} satisfies AppUpdate;
