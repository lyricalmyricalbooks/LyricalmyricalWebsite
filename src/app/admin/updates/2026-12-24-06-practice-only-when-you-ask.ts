import type { AppUpdate } from "../appUpdates";

export default {
  id: "practice-only-when-you-ask",
  date: "2026-12-24",
  title: "The Assistant only practises when you ask",
  summary: "The Assistant used to practise by itself after updates and every week, which used up its AI allowance. That is switched off. It stays on with the practice it last passed, and a new one starts only when you press Practise now in its settings, where the cost is now shown. Answers you mark wrong are still remembered, without a practice of their own.",
  links: [
    { label: "Open the Assistant", tab: "assistant" },
  ],
} satisfies AppUpdate;
