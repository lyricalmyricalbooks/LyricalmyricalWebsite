import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-practice-fixes",
  date: "2026-12-22",
  title: "The Assistant sticks to the app you named",
  summary: "Its first practice got 61 of 64 right. When you ask for a new book it now prepares it for the website only, unless you say both apps, and \"we only have 1 left\" goes straight to a card for your yes. It needs one more practice before it can be switched on.",
  links: [{ label: "Open the Assistant", tab: "assistant" }],
} satisfies AppUpdate;
