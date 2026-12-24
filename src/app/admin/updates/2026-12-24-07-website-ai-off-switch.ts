import type { AppUpdate } from "../appUpdates";

export default {
  id: "website-ai-off-switch",
  date: "2026-12-24",
  title: "One switch turns off all the website's AI",
  summary: "The switch in the Assistant's settings now stops everything on the website that uses paid AI: the Assistant, its practice, its link with the inventory app and the Write with AI buttons. While it is off, nothing is asked and nothing is spent. Orders, stock and payments carry on as usual. It is still on, as you left it. Checked with made-up data, without using any real AI.",
  links: [
    { label: "Open the Assistant", tab: "assistant" },
  ],
} satisfies AppUpdate;
