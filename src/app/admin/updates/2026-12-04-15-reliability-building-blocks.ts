import type { AppUpdate } from "../appUpdates";

export default {
  id: "reliability-building-blocks",
  date: "2026-12-04",
  title: "The shop's building blocks stay current",
  summary: "The shop's server code moves to Node.js 24, which Google supports until 2028 (Node.js 22 is retired in April 2027), and a check now fails four months before the next deadline so it's planned, not sudden. Routine updates arrive once a month in one checked batch, the sign-in and database code is on its newest version, and the Claude AI buttons find Anthropic's newest model by themselves if a model name is retired, the way the Gemini ones do. Nothing changes in how you use the admin.",
  links: [{ label: "AI writing assistant", tab: "settings", settingsTab: "general" }],
} satisfies AppUpdate;
