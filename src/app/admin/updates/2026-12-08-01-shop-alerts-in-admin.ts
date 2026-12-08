import type { AppUpdate } from "../appUpdates";

export default {
  id: "shop-alerts-in-admin",
  date: "2026-12-08",
  title: "Shop problems show in the admin, not your inbox",
  summary: "The hourly check no longer emails you when something stops working, like a PayPal sign-in or a scheduled job. Instead it leads Needs you on the Overview and shows as a red alert above every page, with a button to Connections. Hiding the alert lasts the rest of the day; it comes back tomorrow if the problem is still there. Order and customer emails are unchanged. The bag reminder emails, which had stopped on 4 December because a database index was missing, get that index with this update.",
  links: [
    { label: "Open Overview", tab: "overview" },
    { label: "Open Connections", tab: "settings", settingsTab: "general" },
  ],
} satisfies AppUpdate;
