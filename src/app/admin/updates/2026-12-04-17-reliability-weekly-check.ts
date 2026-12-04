import type { AppUpdate } from "../appUpdates";

export default {
  id: "reliability-weekly-check",
  date: "2026-12-04",
  title: "A weekly check of the live shop, and problems in your Monday email",
  summary: "Every Monday morning the shop now checks itself, even when nothing was changed: the tests run and a test shopper walks from the home page to the checkout on the live site, without buying anything, so a change at Stripe, PayPal, Google or in browsers is caught before a customer meets it. Your Monday summary email now lists any problems from the past week in plain words, with a Fix link for each, and the first Monday of January brings a short yearly check-up (domain name, Google billing card, publishing key, email domain, AI key, backup restore).",
  links: [
    { label: "Open email settings", tab: "settings", settingsTab: "notifications" },
    { label: "Open Backups & export", tab: "settings", settingsTab: "general" },
  ],
} satisfies AppUpdate;
