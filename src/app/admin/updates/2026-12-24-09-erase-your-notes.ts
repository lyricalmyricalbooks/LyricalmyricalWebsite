import type { AppUpdate } from "../appUpdates";

export default {
  id: "erase-your-notes",
  date: "2026-12-24",
  title: "Erasing a customer now covers your notes about them",
  summary: "When a customer asks for their data or asks to be erased, your own note and tags about them are now included, along with the Assistant's record of that note. Before, they stayed behind. If their account can't be looked up at that moment, you are now told to try again instead of being told it is done. Checked with made-up customers; no real customer's data was used.",
  links: [
    { label: "Open Settings", tab: "settings" },
  ],
} satisfies AppUpdate;
