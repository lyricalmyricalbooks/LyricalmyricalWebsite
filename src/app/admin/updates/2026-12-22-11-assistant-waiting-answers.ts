import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-waiting-answers",
  date: "2026-12-22",
  title: "The Assistant can tell you what is waiting again",
  summary:
    "Asking the Assistant what needs you today, or what still needs sending, could get a muddled reply about a change instead of the answer. It now answers properly, and writing a description no longer fills in the search words too. The practice starts again because its rules changed.",
  links: [{ label: "Open the Assistant", tab: "assistant" }],
} satisfies AppUpdate;
