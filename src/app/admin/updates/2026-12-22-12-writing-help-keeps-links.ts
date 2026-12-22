import type { AppUpdate } from "../appUpdates";

export default {
  id: "writing-help-keeps-links",
  date: "2026-12-22",
  title: "Improve with AI keeps the links in a description",
  summary:
    "Trying the AI writing help on a real book showed three slips. It dropped a press link from the description, wrote an Italian search description for a book described in English because its title is Italian, and cut a photo description off mid-phrase. Links now stay or nothing changes, it writes in the language of your description, and a long line ends at a natural stop. The Assistant follows the same rules, so its practice starts again.",
  links: [{ label: "Open Books", tab: "catalog" }],
} satisfies AppUpdate;
