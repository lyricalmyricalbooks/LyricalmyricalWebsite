import type { AppUpdate } from "../appUpdates";

export default {
  id: "no-surprise-ai-costs",
  date: "2026-12-24",
  title: "A check against surprise AI costs",
  summary: "Every change to this app is now checked for anything new that could spend money on AI by itself. If a test, a timer or a new part of the app tries to, the check turns red and says where. Nothing changes in how the Assistant works for you, and its monthly limit stays the same.",
  links: [
    { label: "Open the Assistant", tab: "assistant" },
  ],
} satisfies AppUpdate;
