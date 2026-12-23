import type { AppUpdate } from "../appUpdates";

export default {
  id: "colophon-round-twelve",
  date: "2026-12-23",
  title: "Shipping labels, Notifications and the AI writer are redrawn",
  summary:
    "Buying a shipping label now shows your parcel drawn to its size, and each rate says how many days it takes and how much more or less it costs than the customer paid. Voiding or replacing a label shows what happens now and when the postage comes back. In Notifications you pick an email from tiles, see it as it would arrive in an inbox, and an email that failed says why in plain words. The AI writing assistant shows this month's spending as a bar. Boxes inside folded sections no longer disappear in night mode. Everything works as it did before; only the look changed. Checked with made-up orders; no label was bought and no email was sent.",
  links: [
    { label: "Open Orders", tab: "orders" },
    { label: "Open Notifications", tab: "settings", settingsTab: "notifications" },
  ],
} satisfies AppUpdate;
